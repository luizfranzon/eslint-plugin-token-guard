import type { Rule } from 'eslint';
import { ElementName, GlobalName, NodeType } from '../constants/enums.js';
import { REPEATED_BREAK, TEXT_WRAPPER } from '../constants/patterns.js';
import type { AstNode } from '../types/ast.js';
import { getIdentifierName, isNodeType } from '../utils/nodes.js';
import { isComponentSource } from './angular-component.js';
import { getStaticText } from './static-values.js';

function isLineBreak(node: AstNode | undefined): boolean {
  if (!isNodeType(node, NodeType.JSXElement)) return false;
  const name = node?.openingElement?.name as AstNode | undefined;
  return getIdentifierName(name) === ElementName.Br;
}

const INVISIBLE_CONTENT: ReadonlySet<unknown> = new Set([null, true, false]);

/** `{' '}`, `{null}` and `{/* … *\/}` draw nothing. */
function isInvisibleExpression(expression: AstNode | undefined): boolean {
  if (isNodeType(expression, NodeType.JSXEmptyExpression)) return true;
  if (getIdentifierName(expression) === GlobalName.Undefined) return true;
  if (!isNodeType(expression, NodeType.Literal)) return false;
  const value = expression?.value;
  return INVISIBLE_CONTENT.has(value) || (typeof value === 'string' && value.trim() === '');
}

/** `<span />` with nothing in it and nothing that could style it. */
function isEmptyElement(node: AstNode): boolean {
  if (!isNodeType(node, NodeType.JSXElement)) return false;
  const name = getIdentifierName(node.openingElement?.name as AstNode | undefined) ?? '';
  const isPlain = (node.openingElement?.attributes ?? []).length === 0;
  return TEXT_WRAPPER.test(name) && isPlain && (node.children ?? []).every(isInvisible);
}

/** Whitespace, comments and empty tags sit between two others without separating them on screen. */
function isInvisible(node: AstNode): boolean {
  if (isNodeType(node, NodeType.JSXText)) return String(node.value).trim() === '';
  if (isNodeType(node, NodeType.AstroHTMLComment) || isEmptyElement(node)) return true;
  return isNodeType(node, NodeType.JSXExpressionContainer) && isInvisibleExpression(node.expression);
}

/** The children as the page shows them: a fragment is only its content. */
function flatten(children: AstNode[]): AstNode[] {
  return children.flatMap((child) =>
    isNodeType(child, NodeType.JSXFragment) ? flatten(child.children ?? []) : [child],
  );
}

/** The visible children of a parent, and the place of each. */
interface Siblings {
  visible: AstNode[];
  positions: Map<AstNode, number>;
}

const SIBLINGS = new WeakMap<AstNode, Siblings>();

function findSiblings(element: AstNode): Siblings | undefined {
  let holder = element.parent;
  while (isNodeType(holder, NodeType.JSXFragment) && holder?.parent?.children) holder = holder.parent;
  if (!holder) return undefined;

  const known = SIBLINGS.get(holder);
  if (known) return known;
  const visible = flatten(holder.children ?? []).filter((child) => !isInvisible(child));
  const siblings = { visible, positions: new Map(visible.map((child, index) => [child, index])) };
  SIBLINGS.set(holder, siblings);
  return siblings;
}

/** `'a<br><br>b'`, handed to `innerHTML`. */
export function holdsBreakRun(context: Rule.RuleContext, node: AstNode): boolean {
  const isText = typeof node.value === 'string' || isNodeType(node, NodeType.TemplateElement);
  if (!isText || isNodeType(node, NodeType.JSXText) || !REPEATED_BREAK.test(getStaticText(node)))
    return false;
  return !isComponentSource(context, node);
}

/** True for the first `<br>` of two or more in a row, so each run is reported once. */
export function startsBreakRun(_context: Rule.RuleContext, element: AstNode): boolean {
  if (!isLineBreak(element)) return false;

  const { visible, positions } = findSiblings(element) ?? {};
  const position = positions?.get(element);
  if (!visible || position === undefined) return false;
  return isLineBreak(visible[position + 1]) && !isLineBreak(visible[position - 1]);
}
