import { GlobalName, IgnoredName, NodeType, SelectorMethod } from '../constants/enums.js';
import type { AstNode } from '../types/ast.js';
import { isEnumValue } from '../utils/enum.js';
import { getAttributeName, getMemberName, getPropertyName, isNodeType } from '../utils/nodes.js';

/** Wrappers that pass a value through: the exemption belongs to whatever holds them. */
const WRAPPERS: string[] = [
  NodeType.JSXExpressionContainer,
  NodeType.ConditionalExpression,
  NodeType.LogicalExpression,
  NodeType.TemplateLiteral,
];

const DEFAULT_IGNORED: ReadonlySet<string> = new Set(Object.values(IgnoredName));

function findHolder(node: AstNode): AstNode | undefined {
  const parent = node.parent;
  if (!parent || !WRAPPERS.includes(parent.type)) return parent;
  return findHolder(parent);
}

function isHashComparison(node: AstNode): boolean {
  const leftName = getMemberName(node.left);
  const rightName = getMemberName(node.right);
  return leftName === GlobalName.Hash || rightName === GlobalName.Hash;
}

/** True for strings that are addresses or selectors rather than design values. */
export function isExempt(node: AstNode, ignored = DEFAULT_IGNORED): boolean {
  const holder = findHolder(node);
  if (!holder) return false;

  if (isNodeType(holder, NodeType.JSXAttribute)) {
    const attribute = getAttributeName(holder) ?? '';
    return ignored.has(attribute);
  }
  if (isNodeType(holder, NodeType.Property)) {
    const key = getPropertyName(holder) ?? '';
    return ignored.has(key);
  }
  if (isNodeType(holder, NodeType.CallExpression)) {
    const method = getMemberName(holder.callee);
    return isEnumValue(SelectorMethod, method);
  }
  if (isNodeType(holder, NodeType.BinaryExpression)) return isHashComparison(holder);
  return false;
}
