import type { Rule } from 'eslint';
import { CSS_VARIABLE_PREFIX } from '../constants/defaults.js';
import { NodeType, Operator, StyleWriteMethod } from '../constants/enums.js';
import { PLAIN_AMOUNT, TOKEN_REFERENCE } from '../constants/patterns.js';
import type { AstNode } from '../types/ast.js';
import { getLiteralString, getMemberName, getPropertyName, isNodeType } from '../utils/nodes.js';
import { foldString } from './constant-folding.js';

function isVariableName(name: string | undefined): boolean {
  return name?.trim().startsWith(CSS_VARIABLE_PREFIX) ?? false;
}

function isHarmlessText(text: string): boolean {
  return TOKEN_REFERENCE.test(text) || PLAIN_AMOUNT.test(text);
}

/** A runtime value, a token or a plain amount; every branch of a choice must be one. */
function isHarmlessValue(context: Rule.RuleContext, value: AstNode | undefined): boolean {
  if (value && isNodeType(value, NodeType.ConditionalExpression)) {
    return [value.consequent, value.alternate].every((branch) => isHarmlessValue(context, branch));
  }
  if (value && isNodeType(value, NodeType.LogicalExpression)) {
    return [value.left, value.right].every((branch) => isHarmlessValue(context, branch));
  }
  const text = foldString(context, value);
  return text === undefined || isHarmlessText(text);
}

function isVariableProperty(context: Rule.RuleContext, property: AstNode): boolean {
  if (!isNodeType(property, NodeType.Property)) return false;
  const name = getPropertyName(property);
  return isVariableName(name) && isHarmlessValue(context, property.value as AstNode);
}

function isVariableDeclaration(declaration: string): boolean {
  const [name, ...rest] = declaration.split(':');
  return isVariableName(name) && isHarmlessText(rest.join(':'));
}

function isVariableText(text: string): boolean {
  const declarations = text.split(';');
  const filled = declarations.filter((declaration) => declaration.trim() !== '');
  return filled.length > 0 && filled.every(isVariableDeclaration);
}

/** `style="--x: 1"` and `style={{ '--x': value }}`. */
export function isCssVariableAttribute(context: Rule.RuleContext, attribute: AstNode): boolean {
  const value = attribute.value as AstNode | undefined;
  const text = getLiteralString(value);
  if (text !== undefined) return isVariableText(text);

  const object = value?.expression;
  if (!isNodeType(object, NodeType.ObjectExpression)) return false;
  const properties = object?.properties ?? [];
  return properties.length > 0 && properties.every((property) => isVariableProperty(context, property));
}

/** `'var(--x)'`, or a choice between two of them. */
function isTokenReference(context: Rule.RuleContext, value: AstNode | undefined): boolean {
  if (value && isNodeType(value, NodeType.ConditionalExpression)) {
    const branches = [value.consequent, value.alternate];
    return branches.every((branch) => isTokenReference(context, branch));
  }
  const text = foldString(context, value);
  return text !== undefined && TOKEN_REFERENCE.test(text);
}

/** `el.style.color = 'var(--x)'`. */
function isTokenAssignment(context: Rule.RuleContext, member: AstNode): boolean {
  const assignment = member.parent;
  if (!isNodeType(assignment, NodeType.AssignmentExpression) || assignment?.left !== member) return false;
  return assignment.operator === Operator.Assign && isTokenReference(context, assignment.right);
}

/** `setProperty` of a custom property or of a token, and `removeProperty` of a custom property. */
function isAcceptedCall(context: Rule.RuleContext, method: AstNode): boolean {
  const name = getMemberName(method);
  const [first, second] = method.parent?.arguments ?? [];
  const isVariable = isVariableName(getLiteralString(first));

  if (name === StyleWriteMethod.RemoveProperty) return isVariable;
  if (name !== StyleWriteMethod.SetProperty) return false;
  return isVariable ? isHarmlessValue(context, second) : isTokenReference(context, second);
}

/** Script writes that only move values between CSS and JavaScript without deciding one. */
export function isCssVariableWrite(context: Rule.RuleContext, styleMember: AstNode): boolean {
  const written = styleMember.parent;
  if (!written || !isNodeType(written, NodeType.MemberExpression)) return false;
  return isTokenAssignment(context, written) || isAcceptedCall(context, written);
}
