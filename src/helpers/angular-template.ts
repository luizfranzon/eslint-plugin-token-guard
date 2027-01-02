/*
 * Angular templates have a syntax tree of their own. It is rewritten as the JSX one, and the
 * listeners of each rule are called with it: `[style.color]="tone"` becomes `style={{ color: tone }}`.
 */
import type { Rule } from 'eslint';
import {
  AngularType,
  BindingKind,
  BLOCK_FIELDS,
  DATA_INPUT,
  HTML_COLOR_ELEMENT,
  LIST_INPUT,
  LIST_ITEM,
  ORIGINAL_TYPE,
  TWO_WAY_EVENT,
} from '../constants/angular.js';
import { ColorAttribute, ElementName, NodeType, StyleName, VariableKind } from '../constants/enums.js';
import type { AngularNode } from '../types/angular.js';
import type { AstNode } from '../types/ast.js';
import { getIdentifierName, getPropertyName, isNodeType } from '../utils/nodes.js';
import {
  convertExpression,
  createLiteral,
  createNode,
  createStyleEntry,
  getAngularType,
  toRange,
} from './angular-expressions.js';

interface TemplateProgram {
  templateNodes?: AngularNode[];
}

/** In the order a reader meets them, as ESLint does. */
const CHILD_FIELDS = [
  'openingElement',
  'attributes',
  'declarations',
  'id',
  'init',
  'key',
  'tag',
  'quasi',
  'test',
  'callee',
  'object',
  'property',
  'left',
  'right',
  'argument',
  'expression',
  'consequent',
  'alternate',
  'quasis',
  'expressions',
  'arguments',
  'elements',
  'properties',
  'value',
  'body',
  'children',
] as const;

const SVG_PREFIX = ':svg:';

/** `:svg:path` and `:xlink:href` carry the namespace the compiler found. */
function toPlainName(name: string): string {
  return name.replace(/^:(?:svg:|math:)?/, '');
}

function isSvg(element: AngularNode): boolean {
  return element.name?.startsWith(SVG_PREFIX) ?? false;
}

/** `<button mat-button color="primary">`: outside SVG, few elements take a colour themselves. */
function isDirectiveInput(element: AngularNode, name: string): boolean {
  if (isSvg(element) || name === ColorAttribute.BgColor) return false;
  return !HTML_COLOR_ELEMENT.test(element.name ?? '');
}

function wrap(expression: AstNode): AstNode {
  return createNode(NodeType.JSXExpressionContainer, expression.range ?? [0, 0], { expression });
}

function createAttribute(element: AngularNode, name: string, source: AngularNode, value?: AstNode): AstNode {
  const range = toRange(source.sourceSpan);
  return createNode(NodeType.JSXAttribute, range, {
    name: createNode(NodeType.JSXIdentifier, range, { name }),
    isDirectiveInput: isDirectiveInput(element, name),
    ...(value && { value }),
  });
}

function convertTextAttribute(element: AngularNode, attribute: AngularNode): AstNode {
  const { name = '', value, valueSpan } = attribute;
  const literal = valueSpan ? createLiteral(value, toRange(valueSpan)) : undefined;
  // HTML takes `STYLE` for `style`, while the names of SVG keep their case
  const isShouted = !isSvg(element) && name === name.toUpperCase();
  const written = isShouted ? name.toLowerCase() : toPlainName(name);
  return createAttribute(element, written, attribute, literal);
}

function createObject(source: AngularNode, properties: AstNode[]): AstNode {
  return createNode(NodeType.ObjectExpression, toRange(source.sourceSpan), { properties });
}

/** `{ 'width.px': 13 }` names the unit in the key. */
function splitUnits(styles: AstNode): AstNode {
  if (!isNodeType(styles, NodeType.ObjectExpression)) return styles;
  const properties = (styles.properties ?? []).map((property) => {
    const name = getPropertyName(property);
    const value = property.value as AstNode | undefined;
    return name && value ? createStyleEntry(name, value, property.range ?? [0, 0]) : property;
  });
  return { ...styles, properties };
}

const STYLE_BINDINGS: ReadonlySet<string> = new Set([StyleName.Style, StyleName.NgStyle]);

function convertInput(element: AngularNode, input: AngularNode): AstNode {
  const kind = input[ORIGINAL_TYPE] ?? input.type;
  const name = toPlainName(input.name ?? '');
  const value = convertExpression(input.value as AngularNode | undefined);
  const range = toRange(input.sourceSpan);

  if (kind === BindingKind.Style) {
    const styles = createObject(input, [createStyleEntry(name, value, range, input.unit)]);
    return createAttribute(element, StyleName.Style, input, wrap(styles));
  }
  if (kind === BindingKind.Class) {
    const entry = createNode(NodeType.Property, range, { key: createLiteral(name, range), value });
    return createAttribute(element, 'class', input, wrap(createObject(input, [entry])));
  }
  if (STYLE_BINDINGS.has(name)) {
    return createAttribute(element, StyleName.Style, input, wrap(splitUnits(value)));
  }
  return createAttribute(element, name, input, name === DATA_INPUT ? undefined : wrap(value));
}

/** The parentheses keep `(color)` from being taken for the attribute. */
function convertOutput(element: AngularNode, output: AngularNode): AstNode {
  return createAttribute(element, `(${output.name})`, output, wrap(convertExpression(output.handler)));
}

function createOpening(element: AngularNode, name: string): AstNode {
  const outputs = (element.outputs ?? []).filter(
    (output) => (output[ORIGINAL_TYPE] ?? output.type) !== TWO_WAY_EVENT,
  );
  const range = toRange(element.sourceSpan);
  return createNode(NodeType.JSXOpeningElement, range, {
    name: createNode(NodeType.JSXIdentifier, range, { name }),
    attributes: [
      ...(element.attributes ?? []).map((attribute) => convertTextAttribute(element, attribute)),
      ...(element.inputs ?? []).map((input) => convertInput(element, input)),
      ...outputs.map((output) => convertOutput(element, output)),
    ],
  });
}

/** Any item of a list: `list[i]`, which stands for each of its values. */
function createItem(list: AngularNode | undefined): AstNode {
  const range = toRange(list?.sourceSpan);
  const property = createNode(AngularType.ImplicitReceiver, range);
  return createNode(NodeType.MemberExpression, range, {
    object: convertExpression(list),
    property,
    computed: true,
  });
}

/** `let-row` hides any other `row`; with `*ngFor`, `let c of list` is an item of the list. */
function nameVariables({ variables = [], templateAttrs = [] }: AngularNode): AstNode['names'] & object {
  const list = templateAttrs.find(({ name }) => name === LIST_INPUT)?.value as AngularNode | undefined;
  const entries = variables.map(({ name = '', value }) => {
    return [name, list && value === LIST_ITEM ? createItem(list) : undefined] as const;
  });
  return new Map(entries);
}

function convertElement(element: AngularNode, name: string): AstNode {
  return createNode(NodeType.JSXElement, toRange(element.sourceSpan), {
    names: nameVariables(element),
    openingElement: createOpening(element, name),
    children: convertNodes(element.children),
  });
}

/** `<br *ngIf="long">` is a template around the element, whose inputs the compiler lists twice. */
function convertTemplate(template: AngularNode): AstNode {
  const { templateAttrs = [], sourceSpan, children } = template;
  if (templateAttrs.length === 0) return convertElement(template, ElementName.NgTemplate);

  const bound = templateAttrs.filter(({ value }) => typeof value === 'object');
  const { attributes = [] } = createOpening({ ...template, attributes: [], inputs: bound, outputs: [] }, '');
  return createNode(NodeType.JSXFragment, toRange(sourceSpan), {
    attributes,
    names: nameVariables(template),
    children: convertNodes(children),
  });
}

/** `@let brand = '#ff0000';` declares a constant. */
function convertLet({ name = '', value, sourceSpan }: AngularNode): AstNode {
  const range = toRange(sourceSpan);
  const declarator = createNode(NodeType.VariableDeclarator, range, {
    id: createNode(NodeType.Identifier, range, { name }),
    init: convertExpression(value as AngularNode | undefined),
  });
  return createNode(NodeType.VariableDeclaration, range, {
    kind: VariableKind.Const,
    declarations: [declarator],
  });
}

/** The fields of a block hold template nodes or expressions; only the latter have a source of their own. */
function convertPart(holder: string, part: AngularNode): AstNode {
  if (getAngularType(part) !== AngularType.ASTWithSource) return convertNode(part);
  const expression = convertExpression(part);
  // `@case` compares, like the one of a script
  if (holder !== AngularType.SwitchBlockCase) return expression;
  return createNode(NodeType.SwitchCase, expression.range ?? [0, 0], { test: expression });
}

/** `@if`, `@for`, `@switch`, `@defer` and whatever comes next: a holder of other nodes. */
function convertBlock(block: AngularNode, type: string): AstNode {
  const fields = block as unknown as Record<string, AngularNode | AngularNode[] | null | undefined>;
  const parts = BLOCK_FIELDS.flatMap((field) => fields[field] ?? []);
  const names = new Map(block.item ? [[block.item.name ?? '', createItem(block.expression)]] : []);
  const children = parts.map((part) => convertPart(type, part));
  return createNode(type as AngularType, toRange(block.sourceSpan), { children, names });
}

const isBlank = (text: unknown) => typeof text === 'string' && text.trim() === '';

/** `{{ '' }}` shows nothing. */
function isBlankText({ value }: AngularNode): boolean {
  const { ast } = value as AngularNode;
  const expressions = ast?.expressions ?? [];
  return (ast?.strings ?? []).every(isBlank) && expressions.every((expression) => isBlank(expression.value));
}

function convertNode(node: AngularNode): AstNode {
  const type = getAngularType(node);
  switch (type) {
    case AngularType.Text:
      return createNode(NodeType.JSXText, toRange(node.sourceSpan), { value: node.value });
    // `{{ … }}` is text for people, like the words around it
    case AngularType.BoundText:
      return isBlankText(node)
        ? createNode(NodeType.JSXText, toRange(node.sourceSpan), { value: '' })
        : createNode(AngularType.BoundText, toRange(node.sourceSpan));
    case AngularType.Template:
      return convertTemplate(node);
    case AngularType.LetDeclaration:
      return convertLet(node);
    default:
      return node.attributes ? convertElement(node, toPlainName(node.name ?? '')) : convertBlock(node, type);
  }
}

function convertNodes(nodes: AngularNode[] = []): AstNode[] {
  return nodes.map(convertNode);
}

function isNode(value: unknown): value is AstNode {
  return typeof value === 'object' && value !== null && 'type' in value;
}

/** Every node from the root down, each one knowing its parent. */
function collect(node: AstNode, found: AstNode[] = []): AstNode[] {
  found.push(node);
  for (const field of CHILD_FIELDS) {
    const children = [node[field as keyof AstNode]].flat().filter(isNode);
    for (const child of children) {
      child.parent = node;
      collect(child, found);
    }
  }
  return found;
}

/** The names given to the children of a node, by itself or by a `@let` among them. */
function listNames({ names, children = [] }: AstNode): Map<string, AstNode | undefined> {
  const declarators = children.flatMap(({ declarations = [] }) => declarations);
  const constants = declarators.map(({ id, init }) => [getIdentifierName(id) ?? '', init] as const);
  return new Map([...(names ?? []), ...constants]);
}

/** A name that is read, and not one that is declared or follows a dot. */
function isRead(node: AstNode): boolean {
  const { type, parent } = node;
  if (type !== NodeType.Identifier || parent?.id === node) return false;
  return parent?.property !== node || parent.computed === true;
}

/** Ties each name to what it stands for, from the nearest place that declares it. */
function resolveNames(nodes: AstNode[]): void {
  const known = new Map<AstNode, Map<string, AstNode | undefined>>();
  for (const node of nodes.filter(isRead)) {
    const name = getIdentifierName(node) ?? '';
    for (let holder = node.parent; holder; holder = holder.parent) {
      const names = known.get(holder) ?? listNames(holder);
      known.set(holder, names);
      if (!names.has(name)) continue;
      const value = names.get(name);
      // `@let` only reaches what comes after it, so a name never leads back to itself
      if (value && (value.range?.[0] ?? 0) < (node.range?.[0] ?? 0)) node.constant = value;
      break;
    }
  }
}

/** All the rules read the same template, one after the other. */
const TEMPLATES = new WeakMap<object, AstNode[]>();

function readTemplate(program: TemplateProgram): AstNode[] {
  const known = TEMPLATES.get(program);
  if (known) return known;
  const children = convertNodes(program.templateNodes);
  const nodes = collect(createNode(NodeType.JSXFragment, [0, 0], { children }));
  resolveNames(nodes);
  TEMPLATES.set(program, nodes);
  return nodes;
}

export function isAngularTemplate(context: Rule.RuleContext): boolean {
  const program = context.sourceCode.ast as TemplateProgram;
  return Array.isArray(program.templateNodes);
}

type Listeners = Partial<Record<NodeType, (node: AstNode) => void>>;

/** Gives the listeners of a rule the nodes of an Angular template; any other file is left to ESLint. */
export function listen(context: Rule.RuleContext, listeners: Listeners): Rule.RuleListener {
  if (!isAngularTemplate(context)) return listeners as unknown as Rule.RuleListener;
  return {
    Program() {
      const nodes = readTemplate(context.sourceCode.ast as TemplateProgram);
      for (const node of nodes) listeners[node.type as NodeType]?.(node);
    },
  };
}
