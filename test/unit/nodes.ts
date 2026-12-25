import { NodeType } from '../../src/constants/enums.js';
import type { AstNode } from '../../src/types/ast.js';

/* Small builders for the AST shapes the helpers read. `withParent` links a child like ESLint does. */

export const literal = (value: unknown): AstNode => ({ type: NodeType.Literal, value });

export const identifier = (name: string): AstNode => ({ type: 'Identifier', name });

export const jsxIdentifier = (name: string): AstNode => ({ type: NodeType.JSXIdentifier, name });

export const template = (raw: string): AstNode => ({ type: NodeType.TemplateElement, value: { raw } });

export const member = (object: AstNode, property: AstNode, computed = false): AstNode => {
  const node: AstNode = { type: NodeType.MemberExpression, object, property, computed };
  object.parent = node;
  property.parent = node;
  return node;
};

export const call = (callee: AstNode, ...args: AstNode[]): AstNode => {
  const node: AstNode = { type: NodeType.CallExpression, callee, arguments: args };
  for (const child of [callee, ...args]) child.parent = node;
  return node;
};

export const attribute = (name: string, value?: AstNode): AstNode => {
  const node: AstNode = { type: NodeType.JSXAttribute, name: jsxIdentifier(name), value };
  if (value) value.parent = node;
  return node;
};

export const withParent = (child: AstNode, parent: AstNode): AstNode => {
  child.parent = parent;
  return child;
};
