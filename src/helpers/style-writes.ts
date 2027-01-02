import type { Rule } from 'eslint';
import {
  ElementFactory,
  GlobalName,
  NodeType,
  SetAttributeMethod,
  StyleMapMethod,
  StyleName,
  StyleSetter,
  StylesheetMethod,
  StyleWriteMethod,
} from '../constants/enums.js';
import { JQUERY_NAME } from '../constants/patterns.js';
import type { AstNode } from '../types/ast.js';
import { isEnumValue } from '../utils/enum.js';
import { getIdentifierName, getMemberName, getPropertyName, isNodeType } from '../utils/nodes.js';
import {
  findReferences,
  foldString,
  isSame,
  resolveMemberName,
  resolveValue,
  unwrapType,
} from './constant-folding.js';
import { isCssVariableObject } from './css-variables.js';

function isAssignmentTarget(node: AstNode): boolean {
  const { parent } = node;
  if (isNodeType(parent, NodeType.UpdateExpression) || isNodeType(parent, NodeType.ArrayPattern)) return true;
  if (isNodeType(parent, NodeType.Property) && isNodeType(parent?.parent, NodeType.ObjectPattern))
    return true;
  return isNodeType(parent, NodeType.AssignmentExpression) && parent?.left === node;
}

/** The first argument of `Object.assign` or `Reflect.set`. */
function isWrittenArgument(node: AstNode): boolean {
  const call = node.parent;
  if (!isNodeType(call, NodeType.CallExpression) || call?.arguments?.[0] !== node) return false;

  const owner = getIdentifierName(call.callee?.object);
  const method = getMemberName(call.callee);
  if (owner === GlobalName.Reflect) return method === StyleMapMethod.Set;
  const isWriter = method === GlobalName.Assign || method === GlobalName.DefineProperty;
  return owner === GlobalName.Object && isWriter;
}

const INDIRECT_CALLS: ReadonlySet<string | undefined> = new Set(['call', 'apply']);

function isStyleWriteCall(context: Rule.RuleContext, member: AstNode): boolean {
  const method = resolveMemberName(context, member);
  if (!isEnumValue(StyleWriteMethod, method)) return false;

  // `style.setProperty.call(style, …)`
  const { parent } = member;
  const isIndirect = INDIRECT_CALLS.has(getMemberName(parent)) && parent?.object === member;
  const called = isIndirect ? parent : member;
  return isNodeType(called?.parent, NodeType.CallExpression) && called?.parent?.callee === called;
}

/** Walks up `el.style.a.b` to see whether the chain is written to, not merely read. */
function isWritten(context: Rule.RuleContext, node: AstNode): boolean {
  if (isAssignmentTarget(node) || isWrittenArgument(node)) return true;

  const { parent } = node;
  if (!parent) return false;
  if (unwrapType(parent) !== parent) return isWritten(context, parent);
  if (!isNodeType(parent, NodeType.MemberExpression) || parent.object !== node) return false;
  return isStyleWriteCall(context, parent) || isWritten(context, parent);
}

/** `this.style = 'modern'`: a class may have a property with that name, unless it is given CSS. */
function isOwnProperty(context: Rule.RuleContext, member: AstNode): boolean {
  const { object, parent } = member;
  if (object?.type !== 'ThisExpression' || parent?.left !== member) return false;
  return !(foldString(context, parent.right)?.includes(':') ?? false);
}

export function isStyleMemberWrite(context: Rule.RuleContext, member: AstNode): boolean {
  const name = resolveMemberName(context, member);
  return name === StyleName.Style && isWritten(context, member) && !isOwnProperty(context, member);
}

/** The names `{ style }` and `{ nativeElement: { style: s } }` give to a style object. */
function findStyleNames(pattern: AstNode): AstNode[] {
  return (pattern.properties ?? []).flatMap((property) => {
    const name = property.value as AstNode | undefined;
    if (!name) return [];
    if (isNodeType(name, NodeType.ObjectPattern)) return findStyleNames(name);
    return getPropertyName(property) === StyleName.Style && isNodeType(name, NodeType.Identifier)
      ? [name]
      : [];
  });
}

/** The names `const s = el.style` or `const { style: s } = el` give to a style object. */
function findAliases(context: Rule.RuleContext, declarator: AstNode): AstNode[] {
  const { id, init } = declarator;
  if (isNodeType(id, NodeType.Identifier) && id) return isStyleObject(context, init) ? [id] : [];
  return id && isNodeType(id, NodeType.ObjectPattern) ? findStyleNames(id) : [];
}

function isStyleObject(context: Rule.RuleContext, node: AstNode | undefined): boolean {
  return resolveMemberName(context, unwrapType(node)) === StyleName.Style;
}

function findWrites(context: Rule.RuleContext, alias: AstNode): AstNode[] {
  const references = findReferences(context, alias);
  const uses = references.map((reference) => reference.identifier as unknown as AstNode);
  // giving the name a value is not a write to the style
  return uses.filter((use) => !isAssignmentTarget(use) && isWritten(context, use));
}

/** Uses of a style alias that write through it. */
export function findAliasWrites(context: Rule.RuleContext, declarator: AstNode): AstNode[] {
  const aliases = findAliases(context, declarator);
  return aliases.flatMap((alias) => findWrites(context, alias));
}

/** The same for `let s; s = el.style;`. */
export function findAssignedAliasWrites(context: Rule.RuleContext, assignment: AstNode): AstNode[] {
  const { left, right } = assignment;
  if (!left || !isNodeType(left, NodeType.Identifier) || !isStyleObject(context, right)) return [];
  return findWrites(context, left);
}

function isStyleType(parameter: AstNode): boolean {
  const type = parameter.typeAnnotation?.typeAnnotation;
  return getIdentifierName(type?.typeName) === GlobalName.StyleDeclaration;
}

/** The arguments of every call to a function by its name. */
function findCallArguments(context: Rule.RuleContext, written: AstNode): AstNode[][] {
  const name = written.id ?? (written.parent?.init === written ? written.parent?.id : undefined);
  if (!name || !isNodeType(name, NodeType.Identifier)) return [];
  const uses = findReferences(context, name).map((use) => use.identifier as unknown as AstNode);
  const calls = uses.filter((use) => use.parent?.callee === use);
  return calls.map((use) => use.parent?.arguments ?? []);
}

/** Writes through a parameter typed as the style of an element, or given one: `paint(el.style)`. */
export function findParameterWrites(context: Rule.RuleContext, written: AstNode): AstNode[] {
  const parameters = written.params ?? [];
  if (parameters.length === 0) return [];

  const calls = findCallArguments(context, written);
  const styles = parameters.flatMap((parameter, index) => {
    if (isNodeType(parameter, NodeType.ObjectPattern)) return findStyleNames(parameter);
    if (!isNodeType(parameter, NodeType.Identifier)) return [];
    const isStyle = isStyleType(parameter) || calls.some((given) => isStyleObject(context, given[index]));
    return isStyle ? [parameter] : [];
  });
  if (styles.length === 0) return [];

  const variables = context.sourceCode.getDeclaredVariables(written as unknown as Rule.Node);
  const held = variables.filter(({ identifiers }) =>
    identifiers.some((name) => styles.some((parameter) => isSame(name, parameter))),
  );
  const uses = held
    .flatMap(({ references }) => references)
    .map((use) => use.identifier as unknown as AstNode);
  return uses.filter((use) => !isAssignmentTarget(use) && isWritten(context, use));
}

/**
 * The name and value of `setAttribute(name, value)`, `setAttributeNS(namespace, name, value)` or
 * Angular's `renderer.setAttribute(el, name, value)`.
 */
export function getSetAttributeArguments(context: Rule.RuleContext, call: AstNode): [AstNode?, AstNode?] {
  const method = resolveMemberName(context, call.callee);
  if (!isEnumValue(SetAttributeMethod, method)) return [];

  const given = call.arguments ?? [];
  const position = method === SetAttributeMethod.SetAttributeNS || given.length > 2 ? 1 : 0;
  return [given[position], given[position + 1]];
}

function isStyleAttributeCall(context: Rule.RuleContext, call: AstNode): boolean {
  const [name] = getSetAttributeArguments(context, call);
  return foldString(context, name)?.toLowerCase() === StyleName.Style;
}

/** `insertRule` and `replaceSync` put CSS into a stylesheet from a script, and Angular has to trust a style first. */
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

function isStructure(context: Rule.RuleContext, node: AstNode | undefined): boolean {
  const value = resolveValue(context, node);
  return isNodeType(value, NodeType.ObjectExpression) || isNodeType(value, NodeType.ArrayExpression);
}

/** `el.animate({ … })` or `el.animate([…])`, the web animations API. */
function isAnimationCall(context: Rule.RuleContext, call: AstNode): boolean {
  const [keyframes] = call.arguments ?? [];
  return getMemberName(call.callee) === StyleName.Animate && isStructure(context, keyframes);
}

/** `new KeyframeEffect(el, [{ … }], 200)`. */
export function isKeyframeEffect(context: Rule.RuleContext, creation: AstNode): boolean {
  const [, keyframes] = creation.arguments ?? [];
  return getIdentifierName(creation.callee) === StyleName.KeyframeEffect && isStructure(context, keyframes);
}

function isJQueryObject(node: AstNode | undefined): boolean {
  if (isNodeType(node, NodeType.CallExpression)) return isJQueryObject(node?.callee);
  if (isNodeType(node, NodeType.MemberExpression)) return isJQueryObject(node?.object);
  return JQUERY_NAME.test(getIdentifierName(node) ?? '');
}

/** `$(el).css('color', x)`, `$(el).css({ … })` and `$(el).attr('style', x)`; one name only reads. */
function isJQueryWrite(context: Rule.RuleContext, call: AstNode): boolean {
  const method = getMemberName(call.callee);
  const [first, second] = call.arguments ?? [];
  if (!isJQueryObject(call.callee?.object)) return false;
  if (method === StyleSetter.Attr)
    return second !== undefined && foldString(context, first) === StyleName.Style;
  return method === StyleSetter.Css && (second !== undefined || isStructure(context, first));
}

/**
 * `renderer.setStyle(el, 'color', x)`, `removeStyle(el, 'color')` and `setProperty(el, 'style', x)`.
 * Maps have a `setStyle` too, which takes no name.
 */
function isRendererWrite(context: Rule.RuleContext, call: AstNode): boolean {
  const [, name, value] = call.arguments ?? [];
  const method = resolveMemberName(context, call.callee);
  const written = foldString(context, name);
  if (method === StyleWriteMethod.SetProperty) return written === StyleName.Style && value !== undefined;
  const isSet = method === StyleWriteMethod.SetStyle && value !== undefined;
  return written !== undefined && (isSet || method === StyleWriteMethod.RemoveStyle);
}

/** `sanitizer.sanitize(SecurityContext.STYLE, x)`, which gives back a style. */
function isStyleSanitizing(call: AstNode): boolean {
  const [purpose] = call.arguments ?? [];
  return (
    getMemberName(call.callee) === StyleName.Sanitize && getMemberName(purpose) === StyleName.StyleContext
  );
}

function isStyleElementCreation(context: Rule.RuleContext, call: AstNode): boolean {
  const method = getMemberName(call.callee);
  if (method !== StyleName.CreateElement) return false;

  const [tag] = call.arguments ?? [];
  return foldString(context, tag) === StyleName.Style;
}

export function isStyleCall(context: Rule.RuleContext, call: AstNode): boolean {
  if (isStyleAttributeCall(context, call) || isStyleElementCreation(context, call)) return true;
  if (isAnimationCall(context, call) || isJQueryWrite(context, call)) return true;
  if (isStyleSanitizing(call)) return true;
  return isStylesheetCall(call) || isStyleMapCall(call) || isRendererWrite(context, call);
}

/** Whether an object of props carries a `style` that does more than set custom properties. */
function carriesStyle(
  context: Rule.RuleContext,
  props: AstNode | undefined,
  allowsVariables: boolean,
): boolean {
  const written = unwrapType(props);
  if (isNodeType(written, NodeType.ConditionalExpression)) {
    const branches = [written?.consequent, written?.alternate];
    return branches.some((branch) => carriesStyle(context, branch, allowsVariables));
  }
  if (isNodeType(written, NodeType.LogicalExpression)) {
    const branches = [written?.left, written?.right];
    return branches.some((branch) => carriesStyle(context, branch, allowsVariables));
  }
  const object = resolveValue(context, written);
  if (!isNodeType(object, NodeType.ObjectExpression)) return false;
  const properties = object?.properties ?? [];
  return properties.some((property) => {
    const name = property.computed ? foldString(context, property.key) : getPropertyName(property);
    const isAllowed = allowsVariables && isCssVariableObject(context, property.value as AstNode | undefined);
    return name === StyleName.Style && !isAllowed;
  });
}

/** `<div {...{ style: '…' }}>` sets the attribute without writing it. */
export function spreadsStyle(context: Rule.RuleContext, spread: AstNode, allowsVariables: boolean): boolean {
  return carriesStyle(context, spread.argument, allowsVariables);
}

/** `createElement('p', { style: … })` and `cloneElement(child, { style: … })`. */
export function createsStyledElement(
  context: Rule.RuleContext,
  call: AstNode,
  allowsVariables: boolean,
): boolean {
  const name = getMemberName(call.callee) ?? getIdentifierName(call.callee);
  if (!isEnumValue(ElementFactory, name)) return false;
  return carriesStyle(context, call.arguments?.[1], allowsVariables);
}
