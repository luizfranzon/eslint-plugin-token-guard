import { CSS_VARIABLE_PREFIX } from '../constants/defaults.js';
import { NodeType, StyleWriteMethod } from '../constants/enums.js';
import type { AstNode } from '../types/ast.js';
import { getLiteralString, getMemberName, getPropertyName, isNodeType } from '../utils/nodes.js';

function isVariableName(name: string | undefined): boolean {
  return name?.trim().startsWith(CSS_VARIABLE_PREFIX) ?? false;
}

function isVariableProperty(property: AstNode): boolean {
  if (!isNodeType(property, NodeType.Property)) return false;
  const name = getPropertyName(property);
  return isVariableName(name);
}

function isVariableText(text: string): boolean {
  const declarations = text.split(';');
  const filled = declarations.filter((declaration) => declaration.trim() !== '');
  return filled.length > 0 && filled.every(isVariableName);
}

/** `style="--x: 1"` and `style={{ '--x': value }}`. */
export function isCssVariableAttribute(attribute: AstNode): boolean {
  const value = attribute.value as AstNode | undefined;
  const text = getLiteralString(value);
  if (text !== undefined) return isVariableText(text);

  const object = value?.expression;
  if (!isNodeType(object, NodeType.ObjectExpression)) return false;
  const properties = object?.properties ?? [];
  return properties.length > 0 && properties.every(isVariableProperty);
}

/** `el.style.setProperty('--x', value)` and `el.style.removeProperty('--x')`. */
export function isCssVariableWrite(styleMember: AstNode): boolean {
  const method = styleMember.parent;
  const name = getMemberName(method);
  const isWriter = name === StyleWriteMethod.SetProperty || name === StyleWriteMethod.RemoveProperty;
  if (!isWriter) return false;

  const [first] = method?.parent?.arguments ?? [];
  const property = getLiteralString(first);
  return isVariableName(property);
}
