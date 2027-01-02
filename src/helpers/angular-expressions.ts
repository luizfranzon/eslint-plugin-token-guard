/*
 * Turns the expressions of an Angular template into the ESTree nodes the rules already read, so
 * `[fill]="on ? 'red' : tone"` is judged by the same code as `fill={on ? 'red' : tone}`.
 */
import { AngularType, TEXT_PIPES } from '../constants/angular.js';
import { NodeType, Operator } from '../constants/enums.js';
import type { AngularKey, AngularNode, AngularSpan } from '../types/angular.js';
import type { AstNode } from '../types/ast.js';

type Range = [number, number];

const LOGICAL_OPERATORS: ReadonlySet<string | undefined> = new Set(['&&', '||', '??']);
const ASSIGNMENT = /^(?:[+\-*/%]|\*\*|&&|\|\||\?\?)?=$/;

/** Older compilers number their own classes: `Element$1`. */
export function getAngularType(node: AngularNode): string {
  const name = typeof node.type === 'string' ? node.type : node.constructor.name;
  return name.replace(/\$\d+$/, '');
}

function toOffset(point: AngularSpan['start']): number {
  return typeof point === 'number' ? point : point.offset;
}

export function toRange(span: AngularSpan | undefined): Range {
  return span ? [toOffset(span.start), toOffset(span.end)] : [0, 0];
}

export function createNode(
  type: NodeType | AngularType,
  range: Range,
  fields: Partial<AstNode> = {},
): AstNode {
  return { type, range, ...fields };
}

export function createLiteral(value: unknown, range: Range): AstNode {
  return createNode(NodeType.Literal, range, { value });
}

function createQuasi(text: string, range: Range): AstNode {
  return createNode(NodeType.TemplateElement, range, { value: { raw: text, cooked: text } });
}

/** `13` with the unit of `[style.width.px]` is the text `13px`. */
function addUnit(value: AstNode, unit: string | null | undefined): AstNode {
  if (!unit) return value;
  const { range = [0, 0] } = value;
  const quasis = [createQuasi('', range), createQuasi(unit, range)];
  return createNode(NodeType.TemplateLiteral, range, { quasis, expressions: [value] });
}

/** `width.px` in `[style.width.px]` or in a key of `[ngStyle]`. */
export function createStyleEntry(name: string, value: AstNode, range: Range, unit?: string | null): AstNode {
  const [property = '', ownUnit] = name.split('.');
  return createNode(NodeType.Property, range, {
    key: createLiteral(property, range),
    value: addUnit(value, unit ?? ownUnit),
  });
}

/** `a{{ b }}c` is the template literal `` `a${b}c` ``; `{{ b }}` alone is `b`. */
function convertInterpolation({ strings = [], expressions = [] }: AngularNode, range: Range): AstNode {
  const [only] = expressions;
  if (only && expressions.length === 1 && strings.every((text) => text === '')) {
    return convertExpression(only);
  }
  return createNode(NodeType.TemplateLiteral, range, {
    quasis: strings.map((text) => createQuasi(text, range)),
    expressions: expressions.map(convertExpression),
  });
}

function convertOperation({ operation, left, right }: AngularNode, range: Range): AstNode {
  const operator = operation ?? '';
  const type = LOGICAL_OPERATORS.has(operator) ? NodeType.LogicalExpression : NodeType.BinaryExpression;
  return createNode(ASSIGNMENT.test(operator) ? NodeType.AssignmentExpression : type, range, {
    operator,
    left: convertExpression(left),
    right: convertExpression(right),
  });
}

/** `name` reads the component, `a.name` a member. */
function convertRead({ receiver, name = '' }: AngularNode, range: Range): AstNode {
  const property = createNode(NodeType.Identifier, range, { name });
  if (!receiver || getAngularType(receiver) === AngularType.ImplicitReceiver) return property;
  return createNode(NodeType.MemberExpression, range, { object: convertExpression(receiver), property });
}

/** `tone | lowercase` is `tone.toLowerCase()`; any other pipe is a function of its own. */
function convertPipe({ name = '', exp, args = [] }: AngularNode, range: Range): AstNode {
  const method = TEXT_PIPES.get(name);
  const called = createNode(NodeType.Identifier, range, { name: method ?? name });
  const given = [exp, ...args].map(convertExpression);
  const [object] = given;
  if (!method || !object)
    return createNode(NodeType.CallExpression, range, { callee: called, arguments: given });
  const callee = createNode(NodeType.MemberExpression, range, { object, property: called });
  return createNode(NodeType.CallExpression, range, { callee, arguments: [] });
}

function convertKeyedRead({ receiver, key }: AngularNode, range: Range): AstNode {
  return createNode(NodeType.MemberExpression, range, {
    object: convertExpression(receiver),
    property: convertExpression(key),
    computed: true,
  });
}

function createAssignment(left: AstNode, value: unknown, range: Range): AstNode {
  const right = convertExpression(value as AngularNode);
  return createNode(NodeType.AssignmentExpression, range, { operator: Operator.Assign, left, right });
}

function convertEntry({ kind, key = '', sourceSpan }: AngularKey, value: AngularNode | undefined): AstNode {
  const range = toRange(sourceSpan);
  const converted = convertExpression(value);
  if (kind === 'spread') return createNode(NodeType.SpreadElement, range, { argument: converted });
  return createNode(NodeType.Property, range, { key: createLiteral(key, range), value: converted });
}

function createUnary(operator: string, argument: AngularNode | undefined, range: Range): AstNode {
  return createNode(NodeType.UnaryExpression, range, { operator, argument: convertExpression(argument) });
}

/** A node the rules have nothing to say about keeps its name, which none of them knows. */
export function convertExpression(node: AngularNode | undefined): AstNode {
  if (!node) return createNode(AngularType.ImplicitReceiver, [0, 0]);
  const range = toRange(node.sourceSpan);
  const type = getAngularType(node) as AngularType;

  switch (type) {
    case AngularType.ASTWithSource:
      return convertExpression(node.ast);
    case AngularType.ParenthesizedExpression:
      return convertExpression(node.expression);
    case AngularType.LiteralPrimitive:
      return createLiteral(node.value, range);
    case AngularType.Interpolation:
      return convertInterpolation(node, range);
    case AngularType.TemplateLiteral:
      return createNode(NodeType.TemplateLiteral, range, {
        quasis: (node.elements ?? []).map(({ text = '', sourceSpan }) =>
          createQuasi(text, toRange(sourceSpan)),
        ),
        expressions: (node.expressions ?? []).map(convertExpression),
      });
    case AngularType.TaggedTemplateLiteral:
      return createNode(NodeType.TaggedTemplateExpression, range, {
        tag: convertExpression(node.tag),
        quasi: convertExpression(node.template),
      });
    case AngularType.Conditional:
      return createNode(NodeType.ConditionalExpression, range, {
        test: convertExpression(node.condition),
        consequent: convertExpression(node.trueExp),
        alternate: convertExpression(node.falseExp),
      });
    case AngularType.Binary:
      return convertOperation(node, range);
    case AngularType.Unary:
      return createUnary(node.operation ?? Operator.Minus, node.expr, range);
    case AngularType.PrefixNot:
      return createUnary('!', node.expression, range);
    case AngularType.TypeofExpression:
      return createUnary('typeof', node.expression, range);
    case AngularType.VoidExpression:
      return createUnary('void', node.expression, range);
    case AngularType.NonNullAssert:
      return createNode(NodeType.TSNonNullExpression, range, {
        expression: convertExpression(node.expression),
      });
    case AngularType.PropertyRead:
    case AngularType.SafePropertyRead:
      return convertRead(node, range);
    case AngularType.KeyedRead:
    case AngularType.SafeKeyedRead:
      return convertKeyedRead(node, range);
    // until Angular 20 an assignment had nodes of its own
    case AngularType.PropertyWrite:
      return createAssignment(convertRead(node, range), node.value, range);
    case AngularType.KeyedWrite:
      return createAssignment(convertKeyedRead(node, range), node.value, range);
    case AngularType.Call:
    case AngularType.SafeCall:
      return createNode(NodeType.CallExpression, range, {
        callee: convertExpression(node.receiver),
        arguments: (node.args ?? []).map(convertExpression),
      });
    case AngularType.BindingPipe:
      return convertPipe(node, range);
    case AngularType.LiteralArray:
      return createNode(NodeType.ArrayExpression, range, {
        elements: (node.expressions ?? []).map(convertExpression),
      });
    case AngularType.LiteralMap:
      return createNode(NodeType.ObjectExpression, range, {
        properties: (node.keys ?? []).map((key, index) => convertEntry(key, node.values?.[index])),
      });
    case AngularType.SpreadElement:
      return createNode(NodeType.SpreadElement, range, { argument: convertExpression(node.expression) });
    case AngularType.Chain:
      return createNode(NodeType.SequenceExpression, range, {
        expressions: (node.expressions ?? []).map(convertExpression),
      });
    case AngularType.ArrowFunction:
      return createNode(NodeType.ArrowFunctionExpression, range, {
        params: [],
        body: convertExpression(node.body),
      });
    default:
      return createNode(type, range);
  }
}
