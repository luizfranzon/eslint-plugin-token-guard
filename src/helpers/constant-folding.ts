import type { Rule, Scope, SourceCode } from 'eslint';
import {
  ArrayMethod,
  DecodeFunction,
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
import { isEnumValue } from '../utils/enum.js';
import { getIdentifierName, getMemberName, getPropertyName, isNodeType } from '../utils/nodes.js';
import { decodeBase64, decodeUri } from '../utils/text.js';

export interface Folded {
  value: string | number;
  /** Every string written in the source that went into the value. */
  parts: string[];
  /** One of several values reached through a lookup or a function, such as `tones[tone]`. */
  indirect?: boolean;
}

/** The outcome followed at each choice, such as `a ? b : c`; none leaves a choice unknown. */
interface Choices {
  path: number[];
  sizes: number[];
  indirect: boolean;
}

type Bindings = ReadonlyMap<Scope.Variable, Folded>;

interface FoldState {
  context: Rule.RuleContext;
  depth: number;
  choices?: Choices;
  /** What the parameters of the function being worked out hold. */
  bound?: Bindings;
  work: Work;
}

/** Shared by everything one expression leads to. */
interface Work {
  /** How many nodes may still be worked out. */
  left: number;
  /** How many choices were met, which make a value depend on the path taken. */
  choices: number;
}

type Folder = (node: AstNode, state: FoldState) => Folded | undefined;

/** Stops `const a = b + a` and the like from recursing forever. */
const MAX_DEPTH = 12;
const DEFAULT_SEPARATOR = ',';

/** Far more than any value written by hand takes; loops inside loops could go on for minutes. */
const MAX_WORK = 20_000;

const createWork = (): Work => ({ left: MAX_WORK, choices: 0 });

function literal(value: unknown): Folded | undefined {
  if (typeof value === 'number') return { value, parts: [] };
  if (typeof value === 'string') return { value, parts: [value] };
  return undefined;
}

function combine(values: Folded[], value: string | number): Folded {
  const parts = values.flatMap((folded) => folded.parts);
  return { value, parts };
}

const TYPE_WRAPPERS: string[] = [
  NodeType.TSAsExpression,
  NodeType.TSNonNullExpression,
  NodeType.TSSatisfiesExpression,
];

/** The expression under `x as T`, `x!` and `x satisfies T`, or behind a name of an Angular template. */
export function unwrapType(node: AstNode | undefined): AstNode | undefined {
  if (node?.constant) return unwrapType(node.constant);
  return node && TYPE_WRAPPERS.includes(node.type) ? unwrapType(node.expression) : node;
}

/** ESLint's nodes and the structural type used here describe the same objects. */
export function isSame(node: unknown, other: AstNode): boolean {
  return node === other;
}

/** Stops at the first unknown one, which leaves the whole unknown. */
function foldAll(nodes: AstNode[], state: FoldState): Folded[] | undefined {
  const known: Folded[] = [];
  for (const node of nodes) {
    const folded = fold(node, state);
    if (!folded) return undefined;
    known.push(folded);
  }
  return known;
}

/** Remembers what was worked out for a node or a variable, for as long as its file is linted. */
function remember<Key extends object, Result>(find: (key: Key) => Result): (key: Key) => Result {
  const results = new WeakMap<Key, { result: Result }>();
  return (key) => {
    const known = results.get(key) ?? { result: find(key) };
    results.set(key, known);
    return known.result;
  };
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
  if (assignment?.left !== identifier) return undefined;
  if (assignment.operator === Operator.Append) return assignment.right;

  // `c = c + 'ff'` is `c += 'ff'` written out
  const sum = assignment.operator === Operator.Assign ? assignment.right : undefined;
  const isSelf = getIdentifierName(sum?.left) === getIdentifierName(identifier);
  return isSelf && sum?.operator === Operator.Plus ? sum.right : undefined;
}

const isNeverRewritten = remember((variable: Scope.Variable) =>
  variable.references.every((reference) => reference.init || !reference.isWrite()),
);

/** A `const`, or a variable that is never written again. */
function isConstant({ kind, variable }: Binding): boolean {
  return kind === VariableKind.Const || isNeverRewritten(variable);
}

/** What is appended to a variable, unless it is also written in another way. */
const listAppended = remember((variable: Scope.Variable): AstNode[] | undefined => {
  const writes = variable.references.filter((reference) => reference.isWrite() && !reference.init);
  const appended = writes.map((reference) => findAppended(reference.identifier as unknown as AstNode));
  const known = appended.filter((node) => node !== undefined);
  return known.length === 0 || known.length !== writes.length ? undefined : known;
});

/** A `let` only ever appended to with constants. */
function foldAppended(binding: Binding, state: FoldState): Folded | undefined {
  const appended = listAppended(binding.variable);
  if (!appended) return undefined;
  const pieces = foldAll([binding.init, ...appended], state);
  if (!pieces) return undefined;
  const texts = pieces.map((piece) => piece.value);
  return combine(pieces, texts.join(''));
}

const isPlainArray = remember((array: AstNode) => {
  const elements = array.elements ?? [];
  return elements.every((element) => element && !isNodeType(element, NodeType.SpreadElement));
});

/** The values of an object by name; of two with the same name, the last one counts. */
const indexEntries = remember((object: AstNode) => {
  const named = (object.properties ?? []).map((property) => [getPropertyName(property), property.value]);
  return new Map(named as Array<[string | undefined, AstNode | undefined]>);
});

/** The value of `name` in an object written in the source. */
function findEntry(object: AstNode | undefined, name: string): AstNode | undefined {
  if (!object) return undefined;
  if (isNodeType(object, NodeType.ArrayExpression)) {
    return isPlainArray(object) ? (object.elements?.[Number(name)] ?? undefined) : undefined;
  }
  return isNodeType(object, NodeType.ObjectExpression) ? indexEntries(object).get(name) : undefined;
}

/** The object or array behind a name or a path, such as `theme.card`, when nothing changes it. */
function resolveStructure(node: AstNode | undefined, state: FoldState): AstNode | undefined {
  if (state.depth > MAX_DEPTH) return undefined;
  const deeper = { ...state, depth: state.depth + 1 };
  const written = unwrapType(node);

  if (isNodeType(written, NodeType.Identifier) && written) {
    const binding = findBinding(written, state);
    if (!binding || !isConstant(binding) || !findPushed(binding.variable)) return undefined;
    return resolveStructure(binding.init, deeper);
  }
  if (isNodeType(written, NodeType.MemberExpression) && written) return findMember(written, deeper);
  return written;
}

/** Every value `tones[tone]` may stand for. */
const listEntries = remember((owner: AstNode): AstNode[] => {
  if (isNodeType(owner, NodeType.ArrayExpression)) {
    return (owner.elements ?? []).filter((element) => element !== null);
  }
  if (!isNodeType(owner, NodeType.ObjectExpression)) return [];
  const values = (owner.properties ?? []).map((property) => property.value as AstNode | undefined);
  return values.filter((value) => value !== undefined);
});

function findMember(member: AstNode, state: FoldState): AstNode | undefined {
  const key =
    member.computed && member.property ? fold(member.property, state)?.value : getMemberName(member);
  const owner = resolveStructure(member.object, state);
  if (key === undefined) return unwrapType(chooseIndirect(owner ? listEntries(owner) : [], state));
  return unwrapType(findEntry(owner, String(key)));
}

const foldMember: Folder = (node, state) => {
  const value = findMember(node, state);
  return value ? fold(value, state) : undefined;
};

/** `const { brand } = { brand: 'ff0000' }`. */
function foldDestructured(identifier: AstNode, state: FoldState): Folded | undefined {
  const [definition] = findVariable(identifier, state)?.defs ?? [];
  const declarator = definition?.node as unknown as AstNode | undefined;
  if (definition?.type !== 'Variable' || definition.parent?.kind !== VariableKind.Const) return undefined;
  if (!isNodeType(declarator?.id, NodeType.ObjectPattern)) return undefined;

  const name = getIdentifierName(identifier);
  const property = declarator?.id?.properties?.find(
    (candidate) => getIdentifierName(candidate.value as AstNode | undefined) === name,
  );
  const key = property ? getPropertyName(property) : undefined;
  if (key === undefined) return undefined;
  const value = findEntry(resolveStructure(declarator?.init, state), key);
  return value ? fold(value, state) : undefined;
}

/** One of several nodes, taking each in turn over the runs of `foldVariants`. */
function choose(options: Array<AstNode | undefined>, state: FoldState): AstNode | undefined {
  const { choices, work } = state;
  work.choices++;
  if (!choices || options.length === 0) return undefined;
  const position = choices.sizes.length;
  choices.sizes.push(options.length);
  return options[choices.path[position] ?? 0];
}

function chooseIndirect(options: AstNode[], state: FoldState): AstNode | undefined {
  if (state.choices) state.choices.indirect = true;
  return choose(options, state);
}

const foldConditional: Folder = (node, state) => {
  const branch = choose([node.consequent, node.alternate], state);
  return branch ? fold(branch, state) : undefined;
};

const foldLogical: Folder = (node, state) => {
  const branch = choose([node.left, node.right], state);
  return branch ? fold(branch, state) : undefined;
};

const FUNCTION_TYPES: string[] = [
  NodeType.ArrowFunctionExpression,
  NodeType.FunctionDeclaration,
  NodeType.FunctionExpression,
];

/** The function written in place or behind a name. */
function resolveFunction(context: Rule.RuleContext, node: AstNode | undefined): AstNode | undefined {
  if (!node) return undefined;
  if (FUNCTION_TYPES.includes(node.type)) return node;
  if (!isNodeType(node, NodeType.Identifier)) return undefined;
  const state = { context, depth: 0, work: createWork() };
  const [definition] = findVariable(node, state)?.defs ?? [];
  if (definition?.type === 'FunctionName') return definition.node as unknown as AstNode;
  const binding = findBinding(node, state);
  const init = binding && isConstant(binding) ? binding.init : undefined;
  return init && FUNCTION_TYPES.includes(init.type) ? init : undefined;
}

function collectReturns(node: AstNode, keys: SourceCode.VisitorKeys): AstNode[] {
  if (FUNCTION_TYPES.includes(node.type)) return [];
  if (isNodeType(node, NodeType.ReturnStatement)) return node.argument ? [node.argument] : [];
  const fields = node as unknown as Record<string, AstNode | Array<AstNode | null> | null | undefined>;
  const children = (keys[node.type] ?? []).flatMap((key) => fields[key]);
  return children.flatMap((child) => (child ? collectReturns(child, keys) : []));
}

/** A function may be called in many places, and its body only has to be read once. */
const RETURNS = new WeakMap<AstNode, AstNode[]>();

/** Every expression a function may give back. */
function findReturns(written: AstNode, state: FoldState): AstNode[] {
  const body = written.body as AstNode | undefined;
  if (!body || written.async || written.generator) return [];
  if (body.type !== 'BlockStatement') return [body];

  const known = RETURNS.get(written) ?? collectReturns(body, state.context.sourceCode.visitorKeys);
  RETURNS.set(written, known);
  return known;
}

/** The parameters of a function with the values it is given. One that is written to stays unknown. */
function bindParameters(written: AstNode, given: Array<Folded | undefined>, state: FoldState): Bindings {
  const declared = state.context.sourceCode.getDeclaredVariables(written as unknown as Rule.Node);
  const bound = new Map(state.bound);
  for (const [index, parameter] of (written.params ?? []).entries()) {
    const variable = declared.find(({ identifiers }) => identifiers.some((name) => isSame(name, parameter)));
    const value = given[index];
    const isWritten = variable?.references.some((reference) => reference.isWrite());
    if (variable && value && !isWritten) bound.set(variable, value);
  }
  return bound;
}

/** What a function written in this file gives back for the arguments it receives. */
function foldFunction(
  callee: AstNode | undefined,
  given: Array<Folded | undefined>,
  state: FoldState,
): Folded | undefined {
  const written = resolveFunction(state.context, callee);
  if (!written || state.depth > MAX_DEPTH) return undefined;

  const returned = findReturns(written, state);
  const result = returned.length === 1 ? returned[0] : chooseIndirect(returned, state);
  const bound = bindParameters(written, given, state);
  return result && fold(result, { ...state, depth: state.depth + 1, bound });
}

/** `hex('ff0000')`, for a function of this file. */
function foldNamedCall(node: AstNode, state: FoldState): Folded | undefined {
  // most calls are to imported functions, whose arguments then say nothing
  if (!resolveFunction(state.context, node.callee)) return undefined;
  if (state.choices) state.choices.indirect = true;
  // a remembered value would lose the mark above
  state.work.choices++;
  const given = (node.arguments ?? []).map((argument) => fold(argument, state));
  return foldFunction(node.callee, given, state);
}

const MAX_ITEMS = 64;

/** `['ff', '00'].reduce((a, b) => a + b, '#')`. */
function foldReduce(node: AstNode, state: FoldState): Folded | undefined {
  const object = node.callee?.object;
  const [callback, initial] = node.arguments ?? [];
  const items = object && foldArray(object, state);
  if (!items || items.length > MAX_ITEMS) return undefined;
  let total = initial ? fold(initial, state) : items[0];
  for (const item of initial ? items : items.slice(1)) {
    if (!total) return undefined;
    total = foldFunction(callback, [total, item], state);
  }
  return total;
}

function foldMapped(node: AstNode, state: FoldState): Folded[] | undefined {
  const object = node.callee?.object;
  const [callback] = node.arguments ?? [];
  const items = object && foldArray(object, state);
  if (!items || items.length > MAX_ITEMS) return undefined;
  const mapped = items.map((item, index) =>
    foldFunction(callback, [item, { value: index, parts: [] }], state),
  );
  const known = mapped.filter((item) => item !== undefined);
  return known.length === items.length ? known : undefined;
}

const foldSequence: Folder = (node, state) => {
  const last = node.expressions?.at(-1);
  return last ? fold(last, state) : undefined;
};

const foldLiteral: Folder = (node) => literal(node.value);

const foldIdentifier: Folder = (node, state) => {
  if (node.constant) return fold(node.constant, state);
  const variable = state.bound && findVariable(node, state);
  const given = variable && state.bound?.get(variable);
  if (given) return given;
  const binding = findBinding(node, state);
  if (!binding) return foldDestructured(node, state);
  if (isConstant(binding)) return fold(binding.init, state);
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
  const sign = node.operator === Operator.Minus ? -1 : 1;
  if ((sign === 1 && node.operator !== Operator.Plus) || !node.argument) return undefined;
  const target = fold(node.argument, state);
  const amount = Number(target?.value);
  return target && Number.isFinite(amount) ? combine([target], sign * amount) : undefined;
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
const findPushed = remember((variable: Scope.Variable): AstNode[] | undefined => {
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
});

function foldNamedArray(node: AstNode, state: FoldState): Folded[] | undefined {
  const binding = findBinding(node, state);
  if (!binding || !isConstant(binding)) return undefined;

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

/** The characters of a text, or the items of an array. */
function foldItems(node: AstNode, state: FoldState): Folded[] | undefined {
  const items = foldArray(node, state);
  if (items) return items;
  const text = fold(node, state);
  if (typeof text?.value !== 'string') return undefined;
  return Array.from(text.value, (value) => ({ value, parts: text.parts }));
}

/** A list of nodes where `...x` stands for several values. */
function foldElements(nodes: Array<AstNode | null>, state: FoldState): Folded[] | undefined {
  const items = nodes.map((node) => {
    if (!node) return undefined;
    if (isNodeType(node, NodeType.SpreadElement)) return node.argument && foldItems(node.argument, state);
    const folded = fold(node, state);
    return folded && [folded];
  });
  const known = items.filter((item) => item !== undefined);
  return known.length === nodes.length ? known.flat() : undefined;
}

/** `['#'].concat('ff')`. */
function foldArrayConcat(node: AstNode, state: FoldState): Folded[] | undefined {
  const object = node.callee?.object;
  const start = object && foldArray(object, state);
  const added = (node.arguments ?? []).map((item) => {
    const folded = fold(item, state);
    return folded ? [folded] : foldArray(item, state);
  });
  const known = added.filter((item) => item !== undefined);
  return start && known.length === added.length ? [...start, ...known.flat()] : undefined;
}

function foldObjectValues(node: AstNode | undefined, state: FoldState): Folded[] | undefined {
  const object = resolveStructure(node, state);
  if (!isNodeType(object, NodeType.ObjectExpression)) return undefined;
  const values = (object?.properties ?? []).map((property) => property.value as AstNode | undefined);
  return foldElements(
    values.map((value) => value ?? null),
    state,
  );
}

/** The items of an array whose content is known from the source. */
function foldArray(node: AstNode, state: FoldState): Folded[] | undefined {
  if (state.depth > MAX_DEPTH) return undefined;
  const deeper = { ...state, depth: state.depth + 1 };

  if (isNodeType(node, NodeType.ArrayExpression)) return foldElements(node.elements ?? [], deeper);
  if (isNodeType(node, NodeType.Identifier)) return foldNamedArray(node, deeper);
  if (!isNodeType(node, NodeType.CallExpression)) return undefined;

  const method = getMemberName(node.callee);
  const object = node.callee?.object;
  const owner = getIdentifierName(object);
  const [first] = node.arguments ?? [];
  if (owner === GlobalName.Array && method === ArrayMethod.From) return first && foldItems(first, deeper);
  if (owner === GlobalName.Object && method === ArrayMethod.Values) return foldObjectValues(first, deeper);
  if (method === ArrayMethod.Split) return foldSplit(node, deeper);
  if (method === ArrayMethod.Concat) return foldArrayConcat(node, deeper);
  if (method === ArrayMethod.Map) return foldMapped(node, deeper);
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

/** `Buffer.from('I2Zm', 'base64').toString()`. */
function foldBuffer(node: AstNode | undefined, state: FoldState): Folded | undefined {
  const isBuffer = getIdentifierName(node?.callee?.object) === GlobalName.Buffer;
  if (!node || !isBuffer || getMemberName(node.callee) !== ArrayMethod.From) return undefined;
  const encoding = node.arguments?.[1];
  return encoding && fold(encoding, state)?.value === 'base64' ? foldBase64(node, state) : undefined;
}

/** `(0xff6600).toString(16)`. */
function foldToString(node: AstNode, state: FoldState): Folded | undefined {
  const object = node.callee?.object;
  const [radixNode] = node.arguments ?? [];
  const decoded = foldBuffer(object, state);
  if (!object || decoded) return decoded;

  const target = fold(object, state);
  const radix = radixNode ? fold(radixNode, state)?.value : 10;
  if (!target || typeof radix !== 'number' || radix < 2 || radix > 36) return undefined;
  const text = typeof target.value === 'number' ? target.value.toString(radix) : target.value;
  return combine([target], text);
}

/** `(13.4).toFixed(0)`. */
function foldToFixed(node: AstNode, state: FoldState): Folded | undefined {
  const object = node.callee?.object;
  const target = object && fold(object, state);
  const digits = foldAll(node.arguments ?? [], state)?.[0]?.value ?? 0;
  if (typeof target?.value !== 'number' || typeof digits !== 'number' || digits < 0 || digits > 20) {
    return undefined;
  }
  return combine([target], target.value.toFixed(digits));
}

const MAX_CODE_POINT = 0x10ffff;

function foldCharCodes(node: AstNode, state: FoldState): Folded | undefined {
  const owner = getIdentifierName(node.callee?.object);
  const codes = foldElements(node.arguments ?? [], state);
  if (owner !== GlobalName.String || !codes) return undefined;

  const numbers = codes.map((code) => Number(code.value));
  const isValid = numbers.every((code) => Number.isInteger(code) && code >= 0 && code <= MAX_CODE_POINT);
  return isValid ? combine(codes, String.fromCodePoint(...numbers)) : undefined;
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

/** Keeps one repetition inside another from doing the same. */
const MAX_RESULT = 100_000;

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
  [StringMethod.Substr]: (text, start, length) => text.slice(Number(start)).slice(0, optional(length)),
  [StringMethod.CharAt]: (text, index) => text.charAt(Number(index ?? 0)),
  [StringMethod.At]: (text, index) => text.at(Number(index ?? 0)) ?? '',
  [StringMethod.Trim]: (text) => text.trim(),
  [StringMethod.TrimStart]: (text) => text.trimStart(),
  [StringMethod.TrimEnd]: (text) => text.trimEnd(),
  [StringMethod.ToUpperCase]: (text) => text.toUpperCase(),
  [StringMethod.ToLowerCase]: (text) => text.toLowerCase(),
};

/** The longest text a method can give back, for the ones that multiply their input. */
function measureResult(
  method: StringMethod,
  text: string,
  first: Folded['value'] | undefined,
  second: Folded['value'] | undefined,
): number {
  if (method === StringMethod.Repeat) return text.length * bounded(first ?? 0);
  if (method === StringMethod.ReplaceAll) return (text.length + 1) * String(second).length;
  return 0;
}

/** `'gg0000'.replace(/g/g, 'f')`. */
function foldPatternReplace(node: AstNode, state: FoldState): Folded | undefined {
  const [search, replacement] = node.arguments ?? [];
  const object = node.callee?.object;
  const pattern = search?.value as RegExp;
  if (!replacement || !object) return undefined;

  const sides = foldAll([object, replacement], state);
  const [target, inserted] = sides ?? [];
  if (!sides || typeof target?.value !== 'string' || target.value.length > MAX_LENGTH) return undefined;
  return combine(sides, target.value.replace(pattern, String(inserted?.value)));
}

/** `'#'.concat('ff0000')` and the other methods that build a new string. */
function foldTextMethod(node: AstNode, state: FoldState): Folded | undefined {
  const method = getMemberName(node.callee) as StringMethod;
  const object = node.callee?.object;
  if (!Object.hasOwn(TEXT_OPERATIONS, method) || !object) return undefined;

  if (node.arguments?.[0]?.value instanceof RegExp) return foldPatternReplace(node, state);
  const target = fold(object, state);
  if (typeof target?.value !== 'string') return undefined;
  const given = foldElements(node.arguments ?? [], state);
  if (!given) return undefined;

  // `concat` takes any number of pieces
  if (method === StringMethod.Concat) {
    const pieces = [target, ...given].map((piece) => piece.value);
    return combine([target, ...given], pieces.join(''));
  }
  const [first, second] = given.map((argument) => argument.value);
  if (measureResult(method, target.value, first, second) > MAX_RESULT) return undefined;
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
  if (!Object.hasOwn(MATH_FUNCTIONS, method)) return undefined;
  const given = foldAll(node.arguments ?? [], state);
  if (!given?.length) return undefined;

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
  [JoinMethod.FromCodePoint]: foldCharCodes,
  [JoinMethod.ToFixed]: foldToFixed,
  [JoinMethod.Reduce]: foldReduce,
};

/** `decodeURIComponent('%23ff0000')`; as with base64, the encoded text does not show the value. */
function foldDecoded(node: AstNode, state: FoldState): Folded | undefined {
  const [argument] = node.arguments ?? [];
  const encoded = argument ? fold(argument, state)?.value : undefined;
  return typeof encoded === 'string' ? { value: decodeUri(encoded), parts: [] } : undefined;
}

/** `String(13)`. */
function foldStringCall(node: AstNode, state: FoldState): Folded | undefined {
  const [argument] = node.arguments ?? [];
  const target = argument ? fold(argument, state) : undefined;
  return target && combine([target], String(target.value));
}

const GLOBAL_OBJECT = /^(?:window|globalThis|self)$/;

/** The function a call names: `atob` and `window.atob` are the same. */
function getFunctionName(callee: AstNode | undefined): string | undefined {
  const isGlobal = GLOBAL_OBJECT.test(getIdentifierName(callee?.object) ?? '');
  return isGlobal ? getMemberName(callee) : getIdentifierName(callee);
}

const foldCall: Folder = (node, state) => {
  const name = getFunctionName(node.callee);
  if (name === GlobalName.String) return foldStringCall(node, state);
  if (isEnumValue(DecodeFunction, name)) return foldDecoded(node, state);
  if (name === GlobalName.Atob) return foldBase64(node, state);
  if (name === GlobalName.Eval) return foldEval(node, state);
  if (name && Object.hasOwn(NUMBER_FUNCTIONS, name))
    return foldNumberCall(node, state, name as NumberFunction);
  if (getIdentifierName(node.callee?.object) === GlobalName.Math) return foldMathCall(node, state);

  if (isNodeType(node.callee, NodeType.Identifier)) return foldNamedCall(node, state);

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
  [NodeType.MemberExpression]: foldMember,
  [NodeType.ConditionalExpression]: foldConditional,
  [NodeType.LogicalExpression]: foldLogical,
  [NodeType.SequenceExpression]: foldSequence,
  [NodeType.TSAsExpression]: foldTypeWrapper,
  [NodeType.TSNonNullExpression]: foldTypeWrapper,
  [NodeType.TSSatisfiesExpression]: foldTypeWrapper,
};

/** A value that no choice took part in, and how deep in an expression it was worked out. */
interface Settled {
  folded: Folded | undefined;
  depth: number;
}

const SETTLED = new WeakMap<AstNode, Settled>();

/** A known value holds anywhere nearer the top; an unknown one, anywhere deeper. */
function isStillValid({ folded, depth }: Settled, state: FoldState): boolean {
  return folded ? state.depth <= depth : state.depth >= depth;
}

function fold(node: AstNode, state: FoldState): Folded | undefined {
  const folder = FOLDERS[node.type as NodeType];
  if (!folder || state.depth > MAX_DEPTH || state.work.left-- <= 0) return undefined;
  const deeper = { ...state, depth: state.depth + 1 };
  // inside a function the value depends on what its parameters hold
  if (state.bound) return folder(node, deeper);

  const settled = SETTLED.get(node);
  if (settled && isStillValid(settled, state)) return settled.folded;
  const { choices } = state.work;
  const folded = folder(node, deeper);
  const isSettled = state.work.choices === choices && state.work.left > 0;
  if (isSettled) SETTLED.set(node, { folded, depth: state.depth });
  return folded;
}

/** What an expression evaluates to, when that can be known from the source alone. */
export function foldConstant(context: Rule.RuleContext, node: AstNode | undefined): Folded | undefined {
  if (!node) return undefined;
  return fold(node, { context, depth: 0, work: createWork() });
}

/** Every choice doubles the outcomes, so a long chain of them is only followed so far. */
const MAX_VARIANTS = 16;

/** The next combination of choices, counting up from the last one made. */
function nextPath({ path, sizes }: Choices): number[] | undefined {
  const taken = sizes.map((_, index) => path[index] ?? 0);
  const last = taken.findLastIndex((choice, index) => choice + 1 < (sizes[index] ?? 0));
  return last < 0 ? undefined : [...taken.slice(0, last), (taken[last] ?? 0) + 1];
}

const VARIANTS = new WeakMap<AstNode, Folded[]>();

/** Every known outcome: one for a constant, two for a choice such as `dark ? '#000' : '#fff'`. */
export function foldVariants(context: Rule.RuleContext, node: AstNode | undefined): readonly Folded[] {
  if (!node || !FOLDERS[node.type as NodeType]) return [];
  // the rules and the pieces of a larger expression all ask about the same nodes
  const variants = VARIANTS.get(node) ?? listVariants(context, node);
  VARIANTS.set(node, variants);
  return variants;
}

function listVariants(context: Rule.RuleContext, node: AstNode): Folded[] {
  const work = createWork();
  const known = new Map<Folded['value'], Folded>();
  let path: number[] | undefined = [];
  for (let run = 0; path && run < MAX_VARIANTS; run++) {
    const choices: Choices = { path, sizes: [], indirect: false };
    const folded = fold(node, { context, depth: 0, choices, work });
    const { indirect } = choices;
    if (folded && !known.has(folded.value)) known.set(folded.value, { indirect, ...folded });
    path = nextPath(choices);
  }
  return Array.from(known.values());
}

/** An inner piece of a larger expression is judged together with the whole of it. */
export function isInnerPiece(context: Rule.RuleContext, node: AstNode): boolean {
  const { parent } = node;
  if (isNodeType(parent, NodeType.ConditionalExpression) && parent) return isInnerPiece(context, parent);
  const isSum = isNodeType(parent, NodeType.BinaryExpression) && parent?.operator === Operator.Plus;
  const isTemplate = isNodeType(parent, NodeType.TemplateLiteral);
  return (isSum || isTemplate) && foldVariants(context, parent).length > 0;
}

/** The object, array or other expression a name or a path stands for. */
export function resolveValue(context: Rule.RuleContext, node: AstNode | undefined): AstNode | undefined {
  return resolveStructure(node, { context, depth: 0, work: createWork() });
}

/** Where the variable behind an identifier is used. */
export function findReferences(context: Rule.RuleContext, identifier: AstNode): Scope.Reference[] {
  return findVariable(identifier, { context, depth: 0, work: createWork() })?.references ?? [];
}

/** An object written in place, or in a `const` that is only ever handed to an attribute. */
export function resolveObject(context: Rule.RuleContext, node: AstNode | undefined): AstNode | undefined {
  const written = unwrapType(node);
  if (!written || !isNodeType(written, NodeType.Identifier)) return written;

  const binding = findBinding(written, { context, depth: 0, work: createWork() });
  if (binding?.kind !== VariableKind.Const) return undefined;
  const uses = binding.variable.references.filter((reference) => !reference.init);
  const parents = uses.map((use) => (use.identifier as unknown as AstNode).parent);
  const isUntouched = parents.every((parent) => isNodeType(parent, NodeType.JSXExpressionContainer));
  return isUntouched ? unwrapType(binding.init) : undefined;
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
