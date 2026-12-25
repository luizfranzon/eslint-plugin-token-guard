import { NodeType } from '../constants/enums.js';
import type { AstNode } from '../types/ast.js';

export function isNodeType(node: AstNode | undefined, type: NodeType): boolean {
  return node?.type === type;
}

export function getIdentifierName(node: AstNode | undefined): string | undefined {
  const name = node?.name;
  return typeof name === 'string' ? name : undefined;
}

export function getLiteralString(node: AstNode | undefined): string | undefined {
  const value = node?.value;
  return typeof value === 'string' ? value : undefined;
}

export function getAttributeName(attribute: AstNode): string | undefined {
  const name = attribute.name;
  if (typeof name !== 'object') return undefined;
  if (!isNodeType(name, NodeType.JSXNamespacedName)) return getIdentifierName(name);

  const namespace = getIdentifierName(name.namespace);
  const local = getIdentifierName(name.name as AstNode);
  return `${namespace}:${local}`;
}

/** `a.style` and `{ fontSize }` have a name; `a[style]` depends on a variable, so it has none. */
function getKeyName(key: AstNode | undefined, computed: boolean | undefined): string | undefined {
  const literal = getLiteralString(key);
  if (computed) return literal;
  const identifier = getIdentifierName(key);
  return identifier ?? literal;
}

export function getMemberName(member: AstNode | undefined): string | undefined {
  if (!isNodeType(member, NodeType.MemberExpression)) return undefined;
  return getKeyName(member?.property, member?.computed);
}

export function getPropertyName(property: AstNode): string | undefined {
  return getKeyName(property.key, property.computed);
}
