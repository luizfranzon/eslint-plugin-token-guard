/* The styles, template and host bindings an Angular component keeps in its class file. */
import type { Rule } from 'eslint';
import { DecoratorName, HOST_LISTENER, HOST_LITERAL, HOST_STYLE, MetadataKey } from '../constants/angular.js';
import { NodeType } from '../constants/enums.js';
import { HANDLER_STYLE_WRITE } from '../constants/patterns.js';
import type { AstNode } from '../types/ast.js';
import { getIdentifierName, getLiteralString, getPropertyName, isNodeType } from '../utils/nodes.js';
import { foldConstant, foldString } from './constant-folding.js';
import { isHarmlessText, isVariableName, isVariableText } from './css-variables.js';
import { getSettings } from './settings.js';

const WITH_METADATA: ReadonlySet<string | undefined> = new Set([
  DecoratorName.Component,
  DecoratorName.Directive,
]);

/** True for an entry of the object in `@Component({ … })`. */
function isMetadata(property: AstNode | undefined): boolean {
  const call = property?.parent?.parent;
  return isNodeType(call?.parent, NodeType.Decorator) && WITH_METADATA.has(getIdentifierName(call?.callee));
}

/** Text written in one piece. What is built from others is still read as a string of the script. */
export function isWholeText(node: AstNode | undefined): node is AstNode {
  if (isNodeType(node, NodeType.TemplateLiteral)) return node?.expressions?.length === 0;
  return getLiteralString(node) !== undefined;
}

/** What `styles: '…'` or `styles: ['…', '…']` holds. */
export function findComponentStyles(property: AstNode): AstNode[] {
  if (getPropertyName(property) !== MetadataKey.Styles || !isMetadata(property)) return [];
  const value = property.value as AstNode | undefined;
  const written = isNodeType(value, NodeType.ArrayExpression) ? (value?.elements ?? []) : [value];
  return written.filter((node) => node !== null && node !== undefined);
}

/**
 * True for an inline stylesheet, which `no-literal-css` reads, and for an inline template when the
 * settings say that angular-eslint hands it over as a file. Otherwise its text is all there is to check.
 */
export function isComponentSource(context: Rule.RuleContext, node: AstNode): boolean {
  const text = isNodeType(node, NodeType.TemplateElement) ? node.parent : node;
  if (!isWholeText(text)) return false;
  const holder = isNodeType(text.parent, NodeType.ArrayExpression) ? text.parent?.parent : text.parent;
  if (!holder || !isNodeType(holder, NodeType.Property)) return false;

  const name = getPropertyName(holder);
  if (name === MetadataKey.Styles) return isMetadata(holder);
  if (name !== MetadataKey.Template || !getSettings(context).inlineTemplates) return false;
  return text.parent === holder && isMetadata(holder);
}

/**
 * `style.color` decides a style; `style.--progress` passes a value to one, which must not be a literal
 * in disguise. `values` are the ones the source gives away.
 */
function setsStyle(target: string, values: string[], allowsVariables: boolean): boolean {
  const match = HOST_STYLE.exec(target);
  if (!match || !allowsVariables) return match !== null;
  const [, property] = match;
  if (property === undefined) return true;
  const [name, unit = ''] = property.split('.');
  return !isVariableName(name) || values.some((value) => !isHarmlessText(value + unit));
}

/** True for an entry of `host: { … }`. */
function isHostEntry(property: AstNode): boolean {
  const holder = property.parent?.parent;
  if (!holder || !isNodeType(holder, NodeType.Property)) return false;
  return getPropertyName(holder) === MetadataKey.Host && isMetadata(holder);
}

interface HostBinding {
  /** `fill` for `[attr.fill]`. */
  target: string;
  name: string;
  values: string[];
}

/** `'[attr.fill]': "on ? 'tomato' : tone"`, and the literals its expression may give. */
export function readHostBinding(property: AstNode): HostBinding | undefined {
  const target = /^\[(.*)\]$/.exec(getPropertyName(property) ?? '')?.[1];
  if (target === undefined || !isHostEntry(property)) return undefined;
  const expression = getLiteralString(property.value as AstNode | undefined) ?? '';
  const matches = Array.from(expression.matchAll(HOST_LITERAL));
  const values = matches.map(([, ...texts]) => texts.find((text) => text !== undefined) ?? '');
  return { target, name: target.replace(/^attr\./, ''), values };
}

/** `host: { style: '…' }` and `host: { '[style.color]': '…' }`. */
export function isHostStyle(property: AstNode, allowsVariables: boolean): boolean {
  const binding = readHostBinding(property);
  if (binding) return setsStyle(binding.target, binding.values, allowsVariables);
  if (getPropertyName(property) !== 'style' || !isHostEntry(property)) return false;
  const text = getLiteralString(property.value as AstNode | undefined) ?? '';
  return !allowsVariables || !isVariableText(text);
}

/** `host: { '(click)': '$event.target.style.color = tone' }`. */
export function isHostStyleHandler(property: AstNode): boolean {
  if (!HOST_LISTENER.test(getPropertyName(property) ?? '') || !isHostEntry(property)) return false;
  return HANDLER_STYLE_WRITE.test(getLiteralString(property.value as AstNode | undefined) ?? '');
}

function isHostBindingCall(decorator: AstNode): boolean {
  return getIdentifierName(decorator.expression?.callee) === DecoratorName.HostBinding;
}

/** `@HostBinding('style.color')`. */
export function isHostStyleBinding(
  context: Rule.RuleContext,
  decorator: AstNode,
  allowsVariables: boolean,
): boolean {
  if (!isHostBindingCall(decorator)) return false;
  const target = foldString(context, decorator.expression?.arguments?.[0]) ?? '';
  const initial = foldConstant(context, decorator.parent?.value as AstNode | undefined);
  return setsStyle(target, initial ? [String(initial.value)] : [], allowsVariables);
}

/** `fill` for `@HostBinding('attr.fill') tone = …`: what the field paints, whatever its name. */
export function getBoundName(field: AstNode): string | undefined {
  const decorator = field.decorators?.find(isHostBindingCall);
  const target = getLiteralString(decorator?.expression?.arguments?.[0]);
  return target === undefined ? undefined : /^(?:attr|style)\.([a-z-]+)$/.exec(target)?.[1];
}
