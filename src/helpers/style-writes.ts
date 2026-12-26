import type { Rule } from 'eslint';
import {
  GlobalName,
  NodeType,
  SetAttributeMethod,
  StyleMapMethod,
  StyleName,
  StylesheetMethod,
  StyleWriteMethod,
} from '../constants/enums.js';
import type { AstNode } from '../types/ast.js';
import { isEnumValue } from '../utils/enum.js';
import { getIdentifierName, getMemberName, getPropertyName, isNodeType } from '../utils/nodes.js';
import { foldString, resolveMemberName } from './constant-folding.js';

function isAssignmentTarget(node: AstNode): boolean {
  const parent = node.parent;
  if (isNodeType(parent, NodeType.UpdateExpression)) return true;
  return isNodeType(parent, NodeType.AssignmentExpression) && parent?.left === node;
}

function isObjectAssignTarget(node: AstNode): boolean {
  const call = node.parent;
  if (!isNodeType(call, NodeType.CallExpression) || call?.arguments?.[0] !== node) return false;

  const owner = getIdentifierName(call.callee?.object);
  const method = getMemberName(call.callee);
  return owner === GlobalName.Object && method === GlobalName.Assign;
}

function isStyleWriteCall(member: AstNode): boolean {
  const isCalled = isNodeType(member.parent, NodeType.CallExpression) && member.parent?.callee === member;
  const method = getMemberName(member);
  return isCalled && isEnumValue(StyleWriteMethod, method);
}

/** Walks up `el.style.a.b` to see whether the chain is written to, not merely read. */
function isWritten(node: AstNode): boolean {
  if (isAssignmentTarget(node) || isObjectAssignTarget(node)) return true;

  const parent = node.parent;
  if (!parent || !isNodeType(parent, NodeType.MemberExpression) || parent.object !== node) return false;
  return isStyleWriteCall(parent) || isWritten(parent);
}

export function isStyleMemberWrite(context: Rule.RuleContext, member: AstNode): boolean {
  const name = resolveMemberName(context, member);
  return name === StyleName.Style && isWritten(member);
}

/** True when `const s = el.style` or `const { style } = el` creates an alias of a style object. */
function aliasesStyle(context: Rule.RuleContext, declarator: AstNode): boolean {
  const { id, init } = declarator;
  if (isNodeType(id, NodeType.Identifier)) return resolveMemberName(context, init) === StyleName.Style;
  if (!isNodeType(id, NodeType.ObjectPattern)) return false;

  const properties = id?.properties ?? [];
  return properties.some((property) => getPropertyName(property) === StyleName.Style);
}

/** Uses of a style alias that write through it. */
export function findAliasWrites(context: Rule.RuleContext, declarator: AstNode): AstNode[] {
  if (!aliasesStyle(context, declarator)) return [];

  const target = declarator as unknown as Rule.Node;
  const declared = context.sourceCode.getDeclaredVariables(target);
  const isPlain = isNodeType(declarator.id, NodeType.Identifier);
  const aliases = isPlain ? declared : declared.filter((variable) => variable.name === StyleName.Style);

  const references = aliases.flatMap((variable) => variable.references);
  const uses = references.map((reference) => reference.identifier as unknown as AstNode);
  return uses.filter((use) => use.parent !== declarator && isWritten(use));
}

/** The name and value of `setAttribute(name, value)` or `setAttributeNS(namespace, name, value)`. */
export function getSetAttributeArguments(call: AstNode): [AstNode?, AstNode?] {
  const method = getMemberName(call.callee);
  if (!isEnumValue(SetAttributeMethod, method)) return [];

  const position = method === SetAttributeMethod.SetAttributeNS ? 1 : 0;
  const given = call.arguments ?? [];
  return [given[position], given[position + 1]];
}

function isStyleAttributeCall(context: Rule.RuleContext, call: AstNode): boolean {
  const [name] = getSetAttributeArguments(call);
  return foldString(context, name) === StyleName.Style;
}

/** `insertRule` and `replaceSync` put CSS into a stylesheet from a script. */
function isStylesheetCall(call: AstNode): boolean {
  const method = getMemberName(call.callee);
  return isEnumValue(StylesheetMethod, method);
}

/** `el.attributeStyleMap.set(…)`, the typed object model. */
function isStyleMapCall(call: AstNode): boolean {
  const method = getMemberName(call.callee);
  const owner = getMemberName(call.callee?.object);
  return owner === StyleName.AttributeStyleMap && isEnumValue(StyleMapMethod, method);
}

/** `el.animate({ … })` or `el.animate([…])`, the web animations API. */
function isAnimationCall(call: AstNode): boolean {
  const method = getMemberName(call.callee);
  if (method !== StyleName.Animate) return false;

  const [keyframes] = call.arguments ?? [];
  const isObject = isNodeType(keyframes, NodeType.ObjectExpression);
  return isObject || isNodeType(keyframes, NodeType.ArrayExpression);
}

function isStyleElementCreation(context: Rule.RuleContext, call: AstNode): boolean {
  const method = getMemberName(call.callee);
  if (method !== StyleName.CreateElement) return false;

  const [tag] = call.arguments ?? [];
  return foldString(context, tag) === StyleName.Style;
}

export function isStyleCall(context: Rule.RuleContext, call: AstNode): boolean {
  if (isStyleAttributeCall(context, call) || isStyleElementCreation(context, call)) return true;
  return isStylesheetCall(call) || isStyleMapCall(call) || isAnimationCall(call);
}

/** `<div {...{ style: '…' }}>` sets the attribute without writing it. */
export function spreadsStyle(context: Rule.RuleContext, spread: AstNode): boolean {
  const properties = spread.argument?.properties ?? [];
  return properties.some((property) => {
    const written = property.computed ? undefined : getPropertyName(property);
    const name = written ?? foldString(context, property.key);
    return name === StyleName.Style;
  });
}
