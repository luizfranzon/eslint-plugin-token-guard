import type { Rule, Scope } from 'eslint';
import {
  ArrayMethod,
  GlobalName,
  JoinMethod,
  MathMethod,
  NodeType,
  NumberFunction,
  Operator,
  StringMethod,
  VariableKind,
} from '../constants/enums.js';
import { LITERAL_CONCATENATION, QUOTED_PIECE } from '../constants/patterns.js';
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

interface Binding {
  variable: Scope.Variable;
  kind: string;
  init: AstNode;
}

/** A `const` or `let` declared with a plain name and an initial value. */
function findBinding(identifier: AstNode, state: FoldState): Binding | undefined {
  const variable = findVariable(identifier, state);
  const [definition] = variable?.defs ?? [];
  if (!variable || definition?.type !== 'Variable') return undefined;

  const declarator = definition.node as unknown as AstNode;
  const { init } = declarator;
  const kind = definition.parent?.kind;
  if (!kind || !init || !isNodeType(declarator.id, NodeType.Identifier)) return undefined;
  return { variable, kind, init };
}

/** The right side of `name += …`, or nothing when the write is of another sort. */
function findAppended(identifier: AstNode): AstNode | undefined {
  const assignment = identifier.parent;
  if (!isNodeType(assignment, NodeType.AssignmentExpression)) return undefined;
  const isAppend = assignment?.operator === Operator.Append && assignment.left === identifier;
  return isAppend ? assignment?.right : undefined;
}

/** A `let` only ever appended to with constants. */
function foldAppended(binding: Binding, state: FoldState): Folded | undefined {
  const writes = binding.variable.references.filter((reference) => reference.isWrite() && !reference.init);
  const appended = writes.map((reference) => findAppended(reference.identifier as unknown as AstNode));
  const known = appended.filter((node) => node !== undefined);
  if (known.length === 0 || known.length !== writes.length) return undefined;

  const pieces = foldAll([binding.init, ...known], state);
  if (!pieces) return undefined;
  const texts = pieces.map((piece) => piece.value);
  return combine(pieces, texts.join(''));
}

const foldLiteral: Folder = (node) => literal(node.value);

const foldIdentifier: Folder = (node, state) => {
  const binding = findBinding(node, state);
  if (!binding) return undefined;
  if (binding.kind === VariableKind.Const) return fold(binding.init, state);
  return foldAppended(binding, state);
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

const ARITHMETIC: Partial<Record<Operator, (left: number, right: number) => number>> = {
  [Operator.Minus]: (left, right) => left - right,
  [Operator.Times]: (left, right) => left * right,
  [Operator.Divide]: (left, right) => left / right,
  [Operator.Remainder]: (left, right) => left % right,
  [Operator.Power]: (left, right) => left ** right,
};

const foldArithmetic: Folder = (node, state) => {
  const apply = ARITHMETIC[node.operator as Operator];
  if (!apply || !node.left || !node.right) return undefined;

  const sides = foldAll([node.left, node.right], state);
  const [left, right] = sides ?? [];
  if (!sides || typeof left?.value !== 'number' || typeof right?.value !== 'number') return undefined;
  return combine(sides, apply(left.value, right.value));
};

const foldNegation: Folder = (node, state) => {
  if (node.operator !== Operator.Minus || !node.argument) return undefined;
  const target = fold(node.argument as AstNode, state);
  return typeof target?.value === 'number' ? combine([target], -target.value) : undefined;
};

const foldSum: Folder = (node, state) => {
  if (node.operator !== Operator.Plus) return foldArithmetic(node, state);
  if (!node.left || !node.right) return undefined;
  const sides = foldAll([node.left, node.right], state);
  const [left, right] = sides ?? [];
  if (!sides || !left || !right) return undefined;

  const isNumeric = typeof left.value === 'number' && typeof right.value === 'number';
  const sum = isNumeric ? Number(left.value) + Number(right.value) : `${left.value}${right.value}`;
  return combine(sides, sum);
};

const MUTATORS: string[] = [
  ArrayMethod.Pop,
  ArrayMethod.Shift,
  ArrayMethod.Unshift,
  ArrayMethod.Splice,
  ArrayMethod.Sort,
  ArrayMethod.Reverse,
  ArrayMethod.Fill,
];

/** The values pushed into a constant array, unless it is changed in any other way. */
function findPushed(variable: Scope.Variable): AstNode[] | undefined {
  const pushed: AstNode[] = [];
  for (const reference of variable.references) {
    const identifier = reference.identifier as unknown as AstNode;
    const member = identifier.parent;
    if (!member || !isNodeType(member, NodeType.MemberExpression) || member.object !== identifier) continue;

    const method = getMemberName(member) ?? '';
    const parent = member.parent;
    const isElementWrite = isNodeType(parent, NodeType.AssignmentExpression) && parent?.left === member;
    if (isElementWrite || MUTATORS.includes(method)) return undefined;
    if (method === ArrayMethod.Push) pushed.push(...(parent?.arguments ?? []));
  }
  return pushed;
}

function foldNamedArray(node: AstNode, state: FoldState): Folded[] | undefined {
  const binding = findBinding(node, state);
  if (binding?.kind !== VariableKind.Const) return undefined;

  const initial = foldArray(binding.init, state);
  const pushed = findPushed(binding.variable);
  const added = pushed ? foldAll(pushed, state) : undefined;
  return initial && added ? [...initial, ...added] : undefined;
}

function foldSplit(node: AstNode, state: FoldState): Folded[] | undefined {
  const object = node.callee?.object;
  const [separatorNode] = node.arguments ?? [];
  const target = object ? fold(object, state) : undefined;
  const separator = separatorNode ? fold(separatorNode, state)?.value : undefined;
  if (typeof target?.value !== 'string' || typeof separator !== 'string') return undefined;

  return target.value.split(separator).map((value) => ({ value, parts: target.parts }));
}

/** The items of an array whose content is known from the source. */
function foldArray(node: AstNode, state: FoldState): Folded[] | undefined {
  if (state.depth > MAX_DEPTH) return undefined;
  const deeper = { ...state, depth: state.depth + 1 };

  if (isNodeType(node, NodeType.ArrayExpression)) return foldAll((node.elements ?? []) as AstNode[], deeper);
  if (isNodeType(node, NodeType.Identifier)) return foldNamedArray(node, deeper);
  if (!isNodeType(node, NodeType.CallExpression)) return undefined;

  const method = getMemberName(node.callee);
  if (method === ArrayMethod.Split) return foldSplit(node, deeper);
  const object = node.callee?.object;
  if (method !== ArrayMethod.Reverse || !object) return undefined;
  return foldArray(object, deeper)?.toReversed();
}

/** `['#', 'ff6600'].join('')`. */
function foldJoin(node: AstNode, state: FoldState): Folded | undefined {
  const array = node.callee?.object;
  if (!array) return undefined;

  const [separatorNode] = node.arguments ?? [];
  const separator = separatorNode ? fold(separatorNode, state)?.value : DEFAULT_SEPARATOR;
  const items = foldArray(array, state);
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

type TextOperation = (text: string, first: Folded['value'], second: Folded['value']) => string;

/** Keeps `'x'.repeat(1e9)` from exhausting memory while linting. */
const MAX_LENGTH = 200;

const bounded = (length: Folded['value']) => Math.min(Number(length), MAX_LENGTH);
const optional = (value: Folded['value'] | undefined) => (value === undefined ? undefined : Number(value));

const TEXT_OPERATIONS: Record<StringMethod, TextOperation> = {
  [StringMethod.PadStart]: (text, length, filler) => text.padStart(bounded(length), String(filler ?? ' ')),
  [StringMethod.PadEnd]: (text, length, filler) => text.padEnd(bounded(length), String(filler ?? ' ')),
  [StringMethod.Concat]: (text, first, second) => text.concat(String(first ?? ''), String(second ?? '')),
  [StringMethod.Slice]: (text, start, end) => text.slice(optional(start), optional(end)),
  [StringMethod.Substring]: (text, start, end) => text.substring(Number(start), optional(end)),
  [StringMethod.Replace]: (text, search, value) => text.replace(String(search), String(value)),
  [StringMethod.ReplaceAll]: (text, search, value) => text.replaceAll(String(search), String(value)),
  [StringMethod.Repeat]: (text, count) => text.repeat(Math.max(0, bounded(count))),
  [StringMethod.ToUpperCase]: (text) => text.toUpperCase(),
  [StringMethod.ToLowerCase]: (text) => text.toLowerCase(),
};

/** `'#'.concat('ff0000')` and the other methods that build a new string. */
function foldTextMethod(node: AstNode, state: FoldState): Folded | undefined {
  const method = getMemberName(node.callee) as StringMethod;
  const object = node.callee?.object;
  if (!Object.hasOwn(TEXT_OPERATIONS, method) || !object) return undefined;

  const target = fold(object, state);
  const given = foldAll(node.arguments ?? [], state);
  if (typeof target?.value !== 'string' || !given) return undefined;

  // `concat` takes any number of pieces
  if (method === StringMethod.Concat) {
    const pieces = [target, ...given].map((piece) => piece.value);
    return combine([target, ...given], pieces.join(''));
  }
  const [first, second] = given.map((argument) => argument.value);
  const result = TEXT_OPERATIONS[method](target.value, first as Folded['value'], second as Folded['value']);
  return combine([target, ...given], result);
}

const NUMBER_FUNCTIONS: Record<NumberFunction, (text: string) => number> = {
  [NumberFunction.Number]: Number,
  [NumberFunction.ParseInt]: (text) => Number.parseInt(text, 10),
  [NumberFunction.ParseFloat]: Number.parseFloat,
};

const MATH_FUNCTIONS: Record<MathMethod, (...values: number[]) => number> = {
  [MathMethod.Round]: Math.round,
  [MathMethod.Floor]: Math.floor,
  [MathMethod.Ceil]: Math.ceil,
  [MathMethod.Trunc]: Math.trunc,
  [MathMethod.Abs]: Math.abs,
  [MathMethod.Max]: Math.max,
  [MathMethod.Min]: Math.min,
};

/** `Number('13')`. */
function foldNumberCall(node: AstNode, state: FoldState, name: NumberFunction): Folded | undefined {
  const [argument] = node.arguments ?? [];
  const target = argument ? fold(argument, state) : undefined;
  if (!target) return undefined;

  const result = NUMBER_FUNCTIONS[name](String(target.value));
  return Number.isFinite(result) ? { value: result, parts: target.parts } : undefined;
}

/** `Math.round(12.6)`. */
function foldMathCall(node: AstNode, state: FoldState): Folded | undefined {
  const method = getMemberName(node.callee) as MathMethod;
  const given = foldAll(node.arguments ?? [], state);
  if (!Object.hasOwn(MATH_FUNCTIONS, method) || !given?.length) return undefined;

  const numbers = given.map((argument) => Number(argument.value));
  return combine(given, MATH_FUNCTIONS[method](...numbers));
}

/** `eval("'#' + 'ff0000'")`: only a concatenation of literals is worked out, nothing is run. */
function foldEval(node: AstNode, state: FoldState): Folded | undefined {
  const [argument] = node.arguments ?? [];
  const code = argument ? fold(argument, state)?.value : undefined;
  if (typeof code !== 'string' || !LITERAL_CONCATENATION.test(code)) return undefined;

  const pieces = Array.from(code.matchAll(QUOTED_PIECE), (match) => match[2] ?? '');
  return { value: pieces.join(''), parts: pieces };
}

const METHOD_FOLDERS: Record<JoinMethod, Folder> = {
  [JoinMethod.Join]: foldJoin,
  [JoinMethod.ToString]: foldToString,
  [JoinMethod.FromCharCode]: foldCharCodes,
};

const foldCall: Folder = (node, state) => {
  const name = getIdentifierName(node.callee);
  if (name === GlobalName.Atob) return foldBase64(node, state);
  if (name === GlobalName.Eval) return foldEval(node, state);
  if (name && Object.hasOwn(NUMBER_FUNCTIONS, name))
    return foldNumberCall(node, state, name as NumberFunction);
  if (getIdentifierName(node.callee?.object) === GlobalName.Math) return foldMathCall(node, state);

  const method = getMemberName(node.callee) as JoinMethod;
  const folder = Object.hasOwn(METHOD_FOLDERS, method) ? METHOD_FOLDERS[method] : undefined;
  return folder ? folder(node, state) : foldTextMethod(node, state);
};

const FOLDERS: Partial<Record<NodeType, Folder>> = {
  [NodeType.Literal]: foldLiteral,
  [NodeType.Identifier]: foldIdentifier,
  [NodeType.TemplateLiteral]: foldTemplate,
  [NodeType.BinaryExpression]: foldSum,
  [NodeType.UnaryExpression]: foldNegation,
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
