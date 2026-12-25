import { NodeType } from '../constants/enums.js';
import type { AstNode } from '../types/ast.js';

function getChildren(node: AstNode): Array<AstNode | undefined> {
  switch (node.type) {
    case NodeType.JSXExpressionContainer:
      return [node.expression];
    case NodeType.ConditionalExpression:
      return [node.consequent, node.alternate];
    case NodeType.LogicalExpression:
      return [node.left, node.right];
    case NodeType.UnaryExpression:
      return [node.argument];
    case NodeType.TemplateLiteral:
      return [...(node.quasis ?? []), ...(node.expressions ?? [])];
    default:
      return [];
  }
}

function isStaticValue(node: AstNode): boolean {
  return node.type === NodeType.Literal || node.type === NodeType.TemplateElement;
}

/** Every value written in the source that `node` can evaluate to: `{dark ? 'red' : 'blue'}` has two. */
export function collectStaticValues(node: AstNode | undefined): AstNode[] {
  if (!node) return [];
  if (isStaticValue(node)) return [node];

  const children = getChildren(node);
  return children.flatMap(collectStaticValues);
}

export function getStaticText(node: AstNode): string {
  if (node.type !== NodeType.TemplateElement) return String(node.value);
  const template = node.value as { raw: string };
  return template.raw;
}
