import { ElementName, NodeType } from '../constants/enums.js';
import type { AstNode } from '../types/ast.js';
import { getIdentifierName, isNodeType } from '../utils/nodes.js';

function isLineBreak(node: AstNode | undefined): boolean {
  if (!isNodeType(node, NodeType.JSXElement)) return false;
  const name = node?.openingElement?.name as AstNode | undefined;
  return getIdentifierName(name) === ElementName.Br;
}

/** Whitespace and comments sit between two tags without separating them on screen. */
function isInvisible(node: AstNode): boolean {
  if (isNodeType(node, NodeType.JSXText)) return String(node.value).trim() === '';
  if (isNodeType(node, NodeType.AstroHTMLComment)) return true;
  return isNodeType(node.expression, NodeType.JSXEmptyExpression);
}

/** True for the first `<br>` of two or more in a row, so each run is reported once. */
export function startsBreakRun(element: AstNode): boolean {
  if (!isLineBreak(element)) return false;

  const siblings = element.parent?.children ?? [];
  const visible = siblings.filter((sibling) => !isInvisible(sibling));
  const position = visible.indexOf(element);
  if (position < 0) return false;
  return isLineBreak(visible[position + 1]) && !isLineBreak(visible[position - 1]);
}
