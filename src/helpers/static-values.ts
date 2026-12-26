import { NodeType } from '../constants/enums.js';
import type { AstNode } from '../types/ast.js';
import { isNodeType } from '../utils/nodes.js';

/** Undefined for a node that is a value by itself. */
function getChildren(node: AstNode): Array<AstNode | undefined> | undefined {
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
    case NodeType.TSAsExpression:
    case NodeType.TSNonNullExpression:
    case NodeType.TSSatisfiesExpression:
      return [node.expression];
    case NodeType.SequenceExpression:
      return [node.expressions?.at(-1)];
    default:
      return undefined;
  }
}

export function isStaticValue(node: AstNode): boolean {
  return node.type === NodeType.Literal || node.type === NodeType.TemplateElement;
}

/** Every value `node` can evaluate to, whether written there or not: `{dark ? 'red' : tone}` has two. */
export function collectValues(node: AstNode | undefined): AstNode[] {
  if (!node) return [];
  const children = isStaticValue(node) ? undefined : getChildren(node);
  if (!children) return [node];

  const values = children.flatMap(collectValues);
  // the pieces of a template are parts of one value, judged as a whole elsewhere
  return isNodeType(node, NodeType.TemplateLiteral) ? values.filter(isStaticValue) : values;
}

/** The values among them that are written in the source. */
export function collectStaticValues(node: AstNode | undefined): AstNode[] {
  return collectValues(node).filter(isStaticValue);
}

export function getStaticText(node: AstNode): string {
  if (node.type !== NodeType.TemplateElement) return String(node.value);
  const template = node.value as { raw: string; cooked?: string | null };
  return template.cooked ?? template.raw;
}
