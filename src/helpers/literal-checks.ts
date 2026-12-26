import type { Rule } from 'eslint';
import {
  Category,
  ColorAttribute,
  GlobalName,
  DurationName,
  FontName,
  MessageId,
  NodeType,
  Operator,
  ScriptName,
  ShadowName,
  VariableKind,
  ZIndexName,
} from '../constants/enums.js';
import { LITERAL_VALUE_MESSAGES } from '../constants/messages.js';
import { ALLOWED_VALUE, INTRINSIC_ELEMENT, SPACING_PROPERTY } from '../constants/patterns.js';
import type { AstNode } from '../types/ast.js';
import type { LiteralValueOptions } from '../types/options.js';
import { isEnumValue } from '../utils/enum.js';
import {
  getAttributeName,
  getIdentifierName,
  getMemberName,
  getPropertyName,
  isNodeType,
} from '../utils/nodes.js';
import { normalizeValue } from '../utils/text.js';
import { foldConstant, foldString, type Folded } from './constant-folding.js';
import { findDesignValues, type DesignValue } from './design-values.js';
import { findEmbeddedValues } from './embedded-values.js';
import { findImportedValue } from './imported-values.js';
import { findUnknownTokens, loadKnownTokens, type KnownTokens } from './known-tokens.js';
import { isExempt } from './exemptions.js';
import { isFontFamilyFor, isNamedColorFor } from './named-checks.js';
import { resolveOptions, type ResolvedOptions } from './options.js';
import { report } from './report.js';
import { resolveTokenFiles, getSettings } from './settings.js';
import { collectStaticValues, getStaticText } from './static-values.js';
import { getSetAttributeArguments } from './style-writes.js';
import { loadTokenIndex, suggestToken, type TokenIndex } from './token-index.js';

export interface CheckState {
  context: Rule.RuleContext;
  options: ResolvedOptions;
  tokens: TokenIndex;
  /** Values already judged by an attribute or property check, so they are not reported twice. */
  checked: WeakSet<AstNode>;
  /** Missing when the token files declare no custom property. */
  known: KnownTokens | undefined;
}

type LiteralMessageId = keyof typeof LITERAL_VALUE_MESSAGES;

/** Names whose value must be a token or a keyword. */
const STRICT_NAMES = [
  { category: Category.Font, messageId: MessageId.Font, names: FontName },
  { category: Category.Shadow, messageId: MessageId.Shadow, names: ShadowName },
  { category: Category.ZIndex, messageId: MessageId.ZIndex, names: ZIndexName },
  { category: Category.Duration, messageId: MessageId.Duration, names: DurationName },
] as const;

export function createState(context: Rule.RuleContext): CheckState {
  const [userOptions] = context.options as [LiteralValueOptions?];
  const options = resolveOptions(userOptions, getSettings(context));
  const paths = resolveTokenFiles(context);
  const tokens = loadTokenIndex(paths);
  const { externalVariables = [] } = getSettings(context);
  const known = options.check[Category.UnknownToken]
    ? loadKnownTokens(paths, context.sourceCode, externalVariables)
    : undefined;
  return { context, options, tokens, known, checked: new WeakSet() };
}

function reportLiteral(
  state: CheckState,
  node: AstNode,
  messageId: LiteralMessageId,
  value: string,
  label = value,
): void {
  const template = state.options.messages[messageId] ?? LITERAL_VALUE_MESSAGES[messageId];
  const suggestion = suggestToken(state.tokens, value);
  report(state.context, { node, messageId, template, value: label, suggestion });
}

function reportFound(state: CheckState, node: AstNode, found: DesignValue[]): void {
  for (const { messageId, value } of found) {
    reportLiteral(state, node, messageId as LiteralMessageId, value);
  }
}

function reportDesignValues(state: CheckState, node: AstNode, text: string): void {
  const literals = findDesignValues(text, state.options);
  const embedded = findEmbeddedValues(text, state.options);
  reportFound(state, node, [...literals, ...embedded]);

  const unknown = state.known ? findUnknownTokens(text, state.known) : [];
  for (const { name } of unknown) reportLiteral(state, node, MessageId.UnknownToken, name);
}

/** For positions that only accept a token or a keyword, such as `fill` or `fontSize`. */
function checkStrictValue(
  state: CheckState,
  node: AstNode,
  messageId: LiteralMessageId,
  label?: string,
): void {
  const text = getStaticText(node);
  const normalized = normalizeValue(text);
  state.checked.add(node);
  if (state.options.allowed.has(normalized)) return;

  const isKeyword = ALLOWED_VALUE.test(text);
  if (isKeyword) reportDesignValues(state, node, text);
  else reportLiteral(state, node, messageId, text, label);
}

function checkStrictName(state: CheckState, name: string | undefined, value: unknown): boolean {
  const rule = STRICT_NAMES.find((candidate) => isEnumValue(candidate.names, name));
  if (!rule || !state.options.check[rule.category]) return false;

  const values = collectStaticValues(value as AstNode | undefined);
  for (const node of values) checkStrictValue(state, node, rule.messageId, name);
  return true;
}

function isIntrinsicAttribute(attribute: AstNode): boolean {
  const element = attribute.parent?.name;
  if (typeof element !== 'object') return false;
  const name = getIdentifierName(element);
  return name !== undefined && INTRINSIC_ELEMENT.test(name);
}

/** `color="primary"` on a component is a variant name, unless the project says otherwise. */
function holdsColor(state: CheckState, attribute: AstNode, name: string): boolean {
  if (state.options.colorProps.has(name)) return true;
  return isEnumValue(ColorAttribute, name) && isIntrinsicAttribute(attribute);
}

export function checkAttribute(state: CheckState, attribute: AstNode): void {
  const name = getAttributeName(attribute) ?? '';
  if (checkStrictName(state, name, attribute.value)) return;
  if (!state.options.check[Category.Color] || !holdsColor(state, attribute, name)) return;

  const values = collectStaticValues(attribute.value as AstNode | undefined);
  for (const node of values) checkStrictValue(state, node, MessageId.Color);
}

function findNamedMessage(state: CheckState, name: string, value: string): LiteralMessageId | undefined {
  if (state.options.allowed.has(normalizeValue(value))) return undefined;
  if (state.options.check[Category.Color] && isNamedColorFor(name, value)) return MessageId.Color;
  if (state.options.check[Category.Font] && isFontFamilyFor(name, value)) return MessageId.Font;
  return undefined;
}

/** `const brandColor = 'tomato'` or `ctx.fillStyle = 'red'`. */
function checkNamedValue(state: CheckState, name: string, value: AstNode | undefined): void {
  const values = collectStaticValues(value);
  for (const node of values) {
    const text = getStaticText(node);
    const messageId = findNamedMessage(state, name, text);
    if (!messageId || state.checked.has(node)) continue;

    state.checked.add(node);
    reportLiteral(state, node, messageId, text);
  }
}

/** `{ padding: 13 }`: a bare number under a name that can only be a length. */
function checkSpacingNumber(state: CheckState, name: string, value: AstNode | undefined): void {
  if (!value || !state.options.check[Category.Size] || !SPACING_PROPERTY.test(name)) return;
  if (isExempt(value, state.options.ignored)) return;

  const number = foldConstant(state.context, value)?.value;
  if (typeof number !== 'number' || number === 0 || !Number.isFinite(number)) return;

  const text = String(number);
  if (!state.options.allowed.has(text)) reportLiteral(state, value, MessageId.Size, text);
}

/** The `initialValue` of `CSS.registerProperty` paints like any colour. */
function isRegisteredValue(property: AstNode, name: string): boolean {
  if (name !== ScriptName.InitialValue) return false;
  const call = property.parent?.parent;
  return getMemberName(call?.callee) === ScriptName.RegisterProperty;
}

export function checkProperty(state: CheckState, property: AstNode): void {
  const name = getPropertyName(property) ?? '';
  const value = property.value as AstNode | undefined;
  if (checkStrictName(state, name, value)) return;

  const judgedName = isRegisteredValue(property, name) ? ColorAttribute.Color : name;
  checkNamedValue(state, judgedName, value);
  checkSpacingNumber(state, name, value);
}

export function checkDeclarator(state: CheckState, declarator: AstNode): void {
  const name = getIdentifierName(declarator.id);
  checkNamedValue(state, name ?? '', declarator.init);
}

export function checkAssignment(state: CheckState, assignment: AstNode): void {
  const target = assignment.left;
  const name = getMemberName(target) ?? getIdentifierName(target);
  checkNamedValue(state, name ?? '', assignment.right);
}

/** `setAttribute('bgcolor', 'tomato')` is the attribute written from a script. */
export function checkSetAttribute(state: CheckState, call: AstNode): void {
  const [nameNode, value] = getSetAttributeArguments(call);
  const name = foldString(state.context, nameNode) ?? '';
  if (checkStrictName(state, name, value)) return;
  if (!state.options.check[Category.Color] || !isEnumValue(ColorAttribute, name)) return;

  const values = collectStaticValues(value);
  for (const node of values) checkStrictValue(state, node, MessageId.Color);
}

/** An inner piece of a larger expression is judged together with the whole of it. */
function isInnerPiece(state: CheckState, node: AstNode): boolean {
  const parent = node.parent;
  const isSum = isNodeType(parent, NodeType.BinaryExpression) && parent?.operator === Operator.Plus;
  const isTemplate = isNodeType(parent, NodeType.TemplateLiteral);
  if (!isSum && !isTemplate) return false;
  return foldConstant(state.context, parent) !== undefined;
}

/** Values found in one of the written strings are already reported there. */
function reportAssembled(state: CheckState, node: AstNode, folded: Folded): void {
  const text = String(folded.value);
  const found = findDesignValues(text, state.options);
  const written = folded.parts.flatMap((part) => findDesignValues(part, state.options));
  const reported = new Set(written.map(({ value }) => value));
  const hidden = found.filter(({ value }) => !reported.has(value));
  reportFound(state, node, hidden);
}

/** `let color = '#'; color += 'ff0000';` builds the value over several statements. */
export function checkAccumulated(state: CheckState, declarator: AstNode): void {
  const { id } = declarator;
  if (declarator.parent?.kind !== VariableKind.Let || !id) return;

  const folded = foldConstant(state.context, id);
  if (typeof folded?.value === 'string') reportAssembled(state, declarator, folded);
}

/** `import`, `import()` and `require` of a JSON file that carries design values. */
export function checkImport(state: CheckState, node: AstNode, source: AstNode | undefined): void {
  const found = findImportedValue(state.context, source?.value, state.options);
  if (found !== undefined) reportLiteral(state, node, MessageId.ImportedValue, found);
}

export function checkRequire(state: CheckState, call: AstNode): void {
  if (getIdentifierName(call.callee) !== GlobalName.Require) return;
  const [source] = call.arguments ?? [];
  checkImport(state, call, source);
}

/** `'#' + 'ff6600'`, `[…].join('')`, `atob(…)`: values assembled to get past a text search. */
export function checkComposed(state: CheckState, node: AstNode): void {
  if (isExempt(node, state.options.ignored) || isInnerPiece(state, node)) return;

  const folded = foldConstant(state.context, node);
  if (typeof folded?.value === 'string') reportAssembled(state, node, folded);
}

export function checkText(state: CheckState, node: AstNode): void {
  const isText = typeof node.value === 'string' || isNodeType(node, NodeType.TemplateElement);
  if (!isText || state.checked.has(node) || isExempt(node, state.options.ignored)) return;

  const text = getStaticText(node);
  reportDesignValues(state, node, text);
}
