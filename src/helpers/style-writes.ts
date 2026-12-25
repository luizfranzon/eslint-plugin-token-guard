import { GlobalName, NodeType, SetAttributeMethod, StyleName, StyleWriteMethod } from '../constants/enums.js';
import type { AstNode } from '../types/ast.js';
import { isEnumValue } from '../utils/enum.js';
import { getIdentifierName, getLiteralString, getMemberName, isNodeType } from '../utils/nodes.js';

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

export function isStyleMemberWrite(member: AstNode): boolean {
  const name = getMemberName(member);
  return name === StyleName.Style && isWritten(member);
}

/** `setAttribute('style', …)` and `setAttributeNS(namespace, 'style', …)`. */
export function isStyleAttributeCall(call: AstNode): boolean {
  const method = getMemberName(call.callee);
  if (!isEnumValue(SetAttributeMethod, method)) return false;

  const position = method === SetAttributeMethod.SetAttributeNS ? 1 : 0;
  const argument = call.arguments?.[position];
  const attribute = getLiteralString(argument);
  return attribute === StyleName.Style;
}
