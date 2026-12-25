import type { Rule, Scope } from 'eslint';
import { GlobalName, JoinMethod, NodeType, Operator, VariableKind } from '../constants/enums.js';
import type { AstNode } from '../types/ast.js';
import { getIdentifierName, getMemberName, isNodeType } from '../utils/nodes.js';
import { decodeBase64 } from '../utils/text.js';

export interface Folded {
  value: string | number;
  /** Every string written in the source that went into the value. */
  parts: string[];
}

interface FoldState {
  context: Rule.RuleContext;
  depth: number;
}

type Folder = (node: AstNode, state: FoldState) => Folded | undefined;

/** Stops `const a = b + a` and the like from recursing forever. */
const MAX_DEPTH = 12;
const DEFAULT_SEPARATOR = ',';

function literal(value: unknown): Folded | undefined {
  if (typeof value === 'number') return { value, parts: [] };
  if (typeof value === 'string') return { value, parts: [value] };
  return undefined;
}

function combine(values: Folded[], value: string | number): Folded {
  const parts = values.flatMap((folded) => folded.parts);
  return { value, parts };
}

function foldAll(nodes: AstNode[], state: FoldState): Folded[] | undefined {
  const folded = nodes.map((node) => fold(node, state));
  const known = folded.filter((item) => item !== undefined);
  return known.length === nodes.length ? known : undefined;
}

function findVariable(identifier: AstNode, state: FoldState): Scope.Variable | undefined {
  const name = getIdentifierName(identifier) ?? '';
  const target = identifier as unknown as Rule.Node;
  let scope: Scope.Scope | null = state.context.sourceCode.getScope(target);

  while (scope) {
    const variable = scope.set.get(name);
    if (variable) return variable;
    scope = scope.upper;
  }
  return undefined;
}

/** The initial value of a `const`: the only binding that cannot change afterwards. */
function findConstantInit(identifier: AstNode, state: FoldState): AstNode | undefined {
  const variable = findVariable(identifier, state);
  const [definition] = variable?.defs ?? [];
  if (definition?.type !== 'Variable' || definition.parent?.kind !== VariableKind.Const) return undefined;

  const declarator = definition.node as unknown as AstNode;
  const isPlain = isNodeType(declarator.id, NodeType.Identifier);
  return isPlain ? declarator.init : undefined;
}

const foldLiteral: Folder = (node) => literal(node.value);

const foldIdentifier: Folder = (node, state) => {
  const init = findConstantInit(node, state);
  return init ? fold(init, state) : undefined;
};

/** `x as const`, `x!` and `x satisfies T` change the type, never the value. */
const foldTypeWrapper: Folder = (node, state) => {
  return node.expression ? fold(node.expression, state) : undefined;
};

const foldTemplate: Folder = (node, state) => {
  const expressions = foldAll(node.expressions ?? [], state);
  if (!expressions) return undefined;

  const quasis = node.quasis ?? [];
  const texts = quasis.map((quasi) => (quasi.value as { cooked?: string }).cooked ?? '');
  const pieces = texts.map((text, index) => `${text}${expressions[index]?.value ?? ''}`);
  const written = texts.map((text) => ({ value: text, parts: [text] }));
  return combine([...written, ...expressions], pieces.join(''));
};

const foldSum: Folder = (node, state) => {
  if (node.operator !== Operator.Plus || !node.left || !node.right) return undefined;
  const sides = foldAll([node.left, node.right], state);
  const [left, right] = sides ?? [];
  if (!sides || !left || !right) return undefined;

  const isNumeric = typeof left.value === 'number' && typeof right.value === 'number';
  const sum = isNumeric ? Number(left.value) + Number(right.value) : `${left.value}${right.value}`;
  return combine(sides, sum);
};

/** `['#', 'ff6600'].join('')`. */
function foldJoin(node: AstNode, state: FoldState): Folded | undefined {
  const array = node.callee?.object;
  if (!array || !isNodeType(array, NodeType.ArrayExpression)) return undefined;

  const [separatorNode] = node.arguments ?? [];
  const separator = separatorNode ? fold(separatorNode, state)?.value : DEFAULT_SEPARATOR;
  const items = foldAll((array.elements ?? []) as AstNode[], state);
  if (!items || separator === undefined) return undefined;

  const values = items.map((item) => item.value);
  return combine(items, values.join(String(separator)));
}

/** `(0xff6600).toString(16)`. */
function foldToString(node: AstNode, state: FoldState): Folded | undefined {
  const object = node.callee?.object;
  const [radixNode] = node.arguments ?? [];
  if (!object || !radixNode) return undefined;

  const target = fold(object, state);
  const radix = fold(radixNode, state)?.value;
  if (typeof target?.value !== 'number' || typeof radix !== 'number') return undefined;
  if (radix < 2 || radix > 36) return undefined;
  return combine([target], target.value.toString(radix));
}

function foldCharCodes(node: AstNode, state: FoldState): Folded | undefined {
  const owner = getIdentifierName(node.callee?.object);
  const codes = foldAll(node.arguments ?? [], state);
  if (owner !== GlobalName.String || !codes) return undefined;

  const numbers = codes.map((code) => Number(code.value));
  return combine(codes, String.fromCharCode(...numbers));
}

/** The decoded text is the point, so the encoded argument does not count as a written part. */
function foldBase64(node: AstNode, state: FoldState): Folded | undefined {
  const [argument] = node.arguments ?? [];
  const encoded = argument ? fold(argument, state)?.value : undefined;
  if (typeof encoded !== 'string') return undefined;

  const decoded = decodeBase64(encoded);
  return decoded === undefined ? undefined : { value: decoded, parts: [] };
}

const METHOD_FOLDERS: Record<JoinMethod, Folder> = {
  [JoinMethod.Join]: foldJoin,
  [JoinMethod.ToString]: foldToString,
  [JoinMethod.FromCharCode]: foldCharCodes,
};

const foldCall: Folder = (node, state) => {
  const name = getIdentifierName(node.callee);
  if (name === GlobalName.Atob) return foldBase64(node, state);

  const method = getMemberName(node.callee) as JoinMethod;
  const folder = Object.hasOwn(METHOD_FOLDERS, method) ? METHOD_FOLDERS[method] : undefined;
  return folder?.(node, state);
};

const FOLDERS: Partial<Record<NodeType, Folder>> = {
  [NodeType.Literal]: foldLiteral,
  [NodeType.Identifier]: foldIdentifier,
  [NodeType.TemplateLiteral]: foldTemplate,
  [NodeType.BinaryExpression]: foldSum,
  [NodeType.CallExpression]: foldCall,
  [NodeType.TSAsExpression]: foldTypeWrapper,
  [NodeType.TSNonNullExpression]: foldTypeWrapper,
  [NodeType.TSSatisfiesExpression]: foldTypeWrapper,
};

function fold(node: AstNode, state: FoldState): Folded | undefined {
  if (state.depth > MAX_DEPTH) return undefined;
  const folder = FOLDERS[node.type as NodeType];
  const deeper = { ...state, depth: state.depth + 1 };
  return folder?.(node, deeper);
}

/** What an expression evaluates to, when that can be known from the source alone. */
export function foldConstant(context: Rule.RuleContext, node: AstNode | undefined): Folded | undefined {
  if (!node) return undefined;
  return fold(node, { context, depth: 0 });
}

export function foldString(context: Rule.RuleContext, node: AstNode | undefined): string | undefined {
  const folded = foldConstant(context, node);
  return typeof folded?.value === 'string' ? folded.value : undefined;
}

/** `el.style`, `el['style']` and `el['sty' + 'le']` are the same member. */
export function resolveMemberName(
  context: Rule.RuleContext,
  member: AstNode | undefined,
): string | undefined {
  const written = getMemberName(member);
  if (written !== undefined || !isNodeType(member, NodeType.MemberExpression)) return written;
  return member?.computed ? foldString(context, member.property) : undefined;
}
