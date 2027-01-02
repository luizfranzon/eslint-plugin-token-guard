import type { Rule } from 'eslint';
import {
  CanvasMethod,
  Category,
  ColorAttribute,
  CssProperty,
  GlobalName,
  DurationName,
  FontName,
  InputSetter,
  MessageId,
  NodeType,
  ScriptName,
  SignalMethod,
  StyleName,
  ShadowName,
  StyleSetter,
  StyleWriteMethod,
  VariableKind,
  ZIndexName,
} from '../constants/enums.js';
import { LITERAL_VALUE_MESSAGES } from '../constants/messages.js';
import {
  ALLOWED_VALUE,
  ANIMATED_VALUE,
  HARMLESS_VALUE,
  INTRINSIC_ELEMENT,
  ISSUE_NUMBER,
  PAINT_STYLE,
  SPACING_PROPERTY,
  STEP_NAME,
  STEP_PROP,
  VALUE_HINT,
} from '../constants/patterns.js';
import type { AstNode } from '../types/ast.js';
import type { LiteralValueOptions } from '../types/options.js';
import { isEnumValue } from '../utils/enum.js';
import {
  getAttributeName,
  getIdentifierName,
  getLiteralString,
  getMemberName,
  getPropertyName,
  isNodeType,
} from '../utils/nodes.js';
import { normalizeValue } from '../utils/text.js';
import {
  foldConstant,
  foldString,
  findReferences,
  foldVariants,
  isInnerPiece,
  unwrapType,
  type Folded,
} from './constant-folding.js';
import { findColorWords, findLiteralFallback } from './css-values.js';
import { findDesignValues, type DesignValue } from './design-values.js';
import { isStyleTemplate, joinTemplate } from './css-templates.js';
import {
  excludeKnown,
  findCssTextValues,
  findEmbeddedValues,
  findImageValues,
  isCssText,
} from './embedded-values.js';
import { findImportedValue } from './imported-values.js';
import {
  findUnknownTokens,
  isDeclaredIn,
  loadKnownTokens,
  mayUseToken,
  type KnownTokens,
  type SourceFile,
  type TokenUse,
} from './known-tokens.js';
import { getBoundName, isComponentSource, readHostBinding } from './angular-component.js';
import { findComponentFiles } from './component-files.js';
import { isAddressData, isBrowserAttribute, isExempt } from './exemptions.js';
import {
  findNamedOwner,
  getGiven,
  getHolderAlias,
  getProvidedName,
  getReturned,
  readHolder,
  readInputDecorator,
} from './held-values.js';
import {
  findNamedColor,
  isFontFamilyFor,
  isFontShorthand,
  isPaletteName,
  isVariantName,
} from './named-checks.js';
import { findUtilityValues } from './utility-classes.js';
import { isClassMention } from './class-mentions.js';
import { resolveOptions, type ResolvedOptions } from './options.js';
import { report } from './report.js';
import { resolveTokenFiles, getSettings } from './settings.js';
import { collectValues, getStaticText, isStaticValue } from './static-values.js';
import { getSetAttributeArguments } from './style-writes.js';
import { isTokenExpression } from './token-expressions.js';
import { loadTokenIndex, suggestToken, type TokenIndex } from './token-index.js';

export interface CheckState {
  context: Rule.RuleContext;
  options: ResolvedOptions;
  /** Read from the token files the first time it is needed, which in most files is never. */
  getTokens: () => TokenIndex;
  /** Values already judged by an attribute or property check, so they are not reported twice. */
  checked: WeakSet<AstNode>;
  /** Expressions with several values, such as `tones[tone]`: the first bad one stands for all. */
  lookups: WeakSet<AstNode>;
  reportedLookups: WeakSet<AstNode>;
  /** Missing when the token files declare no custom property. */
  getKnown: () => KnownTokens | undefined;
}

type LiteralMessageId = keyof typeof LITERAL_VALUE_MESSAGES;

/** Names whose value must be a token or a keyword. */
const STRICT_NAMES = [
  { category: Category.Font, messageId: MessageId.Font, names: FontName },
  { category: Category.Shadow, messageId: MessageId.Shadow, names: ShadowName },
  { category: Category.ZIndex, messageId: MessageId.ZIndex, names: ZIndexName },
  { category: Category.Duration, messageId: MessageId.Duration, names: DurationName },
] as const;

function once<Result>(load: () => Result): () => Result {
  let loaded: { result: Result } | undefined;
  return () => {
    loaded ??= { result: load() };
    return loaded.result;
  };
}

export function createState(context: Rule.RuleContext): CheckState {
  const [userOptions] = context.options as [LiteralValueOptions?];
  const paths = resolveTokenFiles(context);
  const options = resolveOptions(userOptions, getSettings(context), (name) => isDeclaredIn(paths, name));
  const { externalVariables = [] } = getSettings(context);
  const loadKnown = () =>
    loadKnownTokens(
      paths,
      context.sourceCode as unknown as SourceFile,
      externalVariables,
      findComponentFiles(context),
    );
  return {
    context,
    options,
    getTokens: once(() => loadTokenIndex(paths)),
    getKnown: once(() => (options.check[Category.UnknownToken] ? loadKnown() : undefined)),
    checked: new WeakSet(),
    lookups: new WeakSet(),
    reportedLookups: new WeakSet(),
  };
}

function reportLiteral(
  state: CheckState,
  node: AstNode,
  messageId: LiteralMessageId,
  value: string,
  label = value,
): void {
  if (state.reportedLookups.has(node)) return;
  if (state.lookups.has(node)) state.reportedLookups.add(node);

  const template = state.options.messages[messageId] ?? LITERAL_VALUE_MESSAGES[messageId];
  const suggestion = suggestToken(state.getTokens(), value);
  report(state.context, { node, messageId, template, value: label, suggestion });
}

function reportFound(state: CheckState, node: AstNode, found: DesignValue[]): void {
  for (const { messageId, value } of found) {
    if (messageId === MessageId.Palette && isClassMention(node)) continue;
    reportLiteral(state, node, messageId as LiteralMessageId, value);
  }
}

/** The tokens a text uses that no file declares. */
export function findUnknownIn(state: CheckState, text: string): TokenUse[] {
  const known = mayUseToken(text) ? state.getKnown() : undefined;
  return known ? findUnknownTokens(text, known) : [];
}

function reportDesignValues(state: CheckState, node: AstNode, text: string): void {
  if (!VALUE_HINT.test(text)) return;
  const literals = findDesignValues(text, state.options);
  const embedded = findEmbeddedValues(text, state.options, literals);
  reportFound(state, node, [...literals, ...embedded]);
  for (const { name } of findUnknownIn(state, text)) {
    reportLiteral(state, node, MessageId.UnknownToken, name);
  }
}

interface Written {
  node: AstNode;
  text: string;
  /** Reached through a lookup or a function, whose values may be names instead of colours. */
  indirect?: boolean | undefined;
}

/** The values an expression can take. One found in its own right where it is written is left out. */
function resolveValues(state: CheckState, value: AstNode | undefined): Written[] {
  return collectValues(value).flatMap((node) => {
    if (isStaticValue(node)) return [{ node, text: getStaticText(node) }];
    const variants = foldVariants(state.context, node);
    if (variants.some(({ indirect }) => indirect)) state.lookups.add(node);
    const texts = variants.map(({ value: text, indirect }) => ({ node, text: String(text), indirect }));
    return texts.filter(({ text }) => findDesignValues(text, state.options).length === 0);
  });
}

/** `var(--brand, tomato)` and `var(--weight, 700)`: literals only the property gives away. */
function findFallback(messageId: LiteralMessageId, text: string): string | undefined {
  if (messageId === MessageId.Color) return findColorWords(ColorAttribute.Color, text)[0];
  return findLiteralFallback(text);
}

/** For positions that only accept a token or a keyword, such as `fill` or `fontSize`. */
function checkStrictValue(
  state: CheckState,
  { node, text }: Written,
  messageId: LiteralMessageId,
  label?: string,
): void {
  const { allowed } = state.options;
  state.checked.add(node);
  if (allowed.has(normalizeValue(text)) || HARMLESS_VALUE.test(text)) return;

  const isKeyword = ALLOWED_VALUE.test(text) || isTokenExpression(text);
  if (!isKeyword) {
    reportLiteral(state, node, messageId, text, label);
    return;
  }
  reportDesignValues(state, node, text);
  const fallback = findFallback(messageId, text);
  const isHidden = fallback !== undefined && findDesignValues(text, state.options).length === 0;
  if (isHidden && !allowed.has(normalizeValue(fallback))) reportLiteral(state, node, messageId, fallback);
}

function checkStrictName(state: CheckState, name: string | undefined, value: unknown): boolean {
  const rule = STRICT_NAMES.find((candidate) => isEnumValue(candidate.names, name));
  if (!rule || !state.options.check[rule.category]) return false;

  const values = resolveValues(state, value as AstNode | undefined);
  for (const written of values) checkStrictValue(state, written, rule.messageId, name);
  return true;
}

function checkColorValue(state: CheckState, value: AstNode | undefined): void {
  const values = resolveValues(state, value);
  for (const written of values) checkStrictValue(state, written, MessageId.Color);
}

function isIntrinsicAttribute(attribute: AstNode): boolean {
  if (attribute.isDirectiveInput) return false;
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

/** `<Text fontSize="lg">`: a component that takes the name of a step already uses the scale. */
function isStepName(state: CheckState, attribute: AstNode, name: string): boolean {
  if (!STEP_PROP.test(name) || isIntrinsicAttribute(attribute)) return false;
  const values = resolveValues(state, attribute.value as AstNode | undefined);
  return values.length > 0 && values.every(({ text }) => STEP_NAME.test(text));
}

/** `<animate attributeName="fill" to="tomato">`. */
function animatesColor(attribute: AstNode, name: string): boolean {
  if (!ANIMATED_VALUE.test(name)) return false;
  const attributes = attribute.parent?.attributes ?? [];
  const target = attributes.find((other) => getAttributeName(other) === 'attributeName');
  return isEnumValue(ColorAttribute, getLiteralString(target?.value as AstNode | undefined));
}

/** `values` is a list of steps separated by semicolons. */
function checkAnimatedColors(state: CheckState, value: AstNode | undefined): void {
  for (const { node, text } of resolveValues(state, value)) {
    const steps = text.split(';').filter((step) => findNamedColor(ColorAttribute.Color, step));
    const color = steps.find((step) => !state.options.allowed.has(normalizeValue(step)));
    if (color !== undefined) reportLiteral(state, node, MessageId.Color, color);
  }
}

export function checkAttribute(state: CheckState, attribute: AstNode): void {
  if (isBrowserAttribute(attribute)) return;
  const name = getAttributeName(attribute) ?? '';
  if (isStepName(state, attribute, name)) return;
  if (checkStrictName(state, name, attribute.value)) return;
  if (!state.options.check[Category.Color]) return;
  if (animatesColor(attribute, name)) checkAnimatedColors(state, attribute.value as AstNode | undefined);
  else if (holdsColor(state, attribute, name)) checkColorValue(state, attribute.value as AstNode | undefined);
}

interface NamedFinding {
  messageId: LiteralMessageId;
  value: string;
}

function findNamedValue(state: CheckState, name: string, text: string): NamedFinding | undefined {
  const { allowed, check } = state.options;
  if (allowed.has(normalizeValue(text))) return undefined;

  const color = check[Category.Color] ? findNamedColor(name, text) : undefined;
  if (color !== undefined && !allowed.has(normalizeValue(color))) {
    return { messageId: MessageId.Color, value: color };
  }
  const isFont = isFontFamilyFor(name, text) || (name === CssProperty.Font && isFontShorthand(text));
  // a size in the shorthand is reported by itself
  const isHidden = isFont && findDesignValues(text, state.options).length === 0;
  return check[Category.Font] && isHidden ? { messageId: MessageId.Font, value: text } : undefined;
}

interface NamedOptions {
  /** Accepts `green` and the like, which may name a variant instead of painting. */
  allowVariants?: boolean;
}

/** `const brandColor = 'tomato'` or `ctx.fillStyle = 'red'`. */
function checkNamedValue(
  state: CheckState,
  name: string,
  value: AstNode | undefined,
  { allowVariants = false }: NamedOptions = {},
): void {
  for (const { node, text, indirect } of resolveValues(state, value)) {
    const found = findNamedValue(state, name, text);
    if (!found || state.checked.has(node)) continue;
    const mayNameVariant = (allowVariants || indirect) && found.messageId === MessageId.Color;
    if (mayNameVariant && isVariantName(text)) continue;
    // a constant named after a colour is reported where it is declared
    const source = getMemberName(node) ?? getIdentifierName(node);
    if (source !== undefined && findNamedValue(state, source, text)) continue;

    // the text of a longer value still has to be searched for hex colours and sizes
    if (found.value === text) state.checked.add(node);
    reportLiteral(state, node, found.messageId, found.value);
  }
}

/** The values of `['tomato', 'gold']` and `{ main: 'tomato' }`, at any depth. */
function collectMembers(node: AstNode | undefined): AstNode[] {
  const container = unwrapType(node);
  if (isNodeType(container, NodeType.ArrayExpression)) {
    return (container?.elements ?? []).flatMap((element) => collectMembers(element ?? undefined));
  }
  if (isNodeType(container, NodeType.ObjectExpression)) {
    const values = (container?.properties ?? []).map((property) => property.value as AstNode | undefined);
    return values.flatMap(collectMembers);
  }
  return container ? [container] : [];
}

/** `const brandColors = { main: 'tomato' }`: the name of the palette speaks for its members. */
function checkPalette(state: CheckState, name: string, value: AstNode | undefined): void {
  const container = unwrapType(value);
  const isContainer =
    isNodeType(container, NodeType.ArrayExpression) || isNodeType(container, NodeType.ObjectExpression);
  if (!isContainer || !isPaletteName(name)) return;
  for (const member of collectMembers(container)) {
    checkNamedValue(state, ColorAttribute.Color, member, { allowVariants: true });
  }
}

function isAllowedAmount(state: CheckState, amount: number): boolean {
  return amount === 0 || !Number.isFinite(amount) || state.options.allowed.has(String(amount));
}

/** `{ padding: 13 }`: a bare number under a name that can only be a length. */
function checkSpacingNumber(state: CheckState, name: string, value: AstNode | undefined): void {
  if (!value || !state.options.check[Category.Size] || !SPACING_PROPERTY.test(name)) return;
  if (isExempt(value, state.options.ignored)) return;

  const whole = foldConstant(state.context, value);
  const written = whole ? [{ node: value, text: String(whole.value) }] : resolveValues(state, value);
  for (const { node, text } of written) {
    const amount = text.trim() === '' ? 0 : Number(text);
    if (isNodeType(node, NodeType.TemplateElement) || isAllowedAmount(state, amount)) continue;
    reportLiteral(state, node, MessageId.Size, String(amount));
  }
}

/** The `initialValue` of `CSS.registerProperty` paints like any colour. */
function isRegisteredValue(property: AstNode, name: string): boolean {
  if (name !== ScriptName.InitialValue) return false;
  const call = property.parent?.parent;
  return getMemberName(call?.callee) === ScriptName.RegisterProperty;
}

/** The name of `{ color }`, or of `{ [key]: … }` when `key` is a constant. */
function resolvePropertyName(state: CheckState, property: AstNode): string {
  const written = getPropertyName(property);
  return written ?? (property.computed ? foldString(state.context, property.key) : undefined) ?? '';
}

/** `host: { '[attr.fill]': "'tomato'" }`, whose value is an expression in a string. */
function checkHostBinding(state: CheckState, property: AstNode): void {
  const { name, values } = readHostBinding(property) ?? {};
  const node = property.value as AstNode | undefined;
  if (name === undefined || !node) return;
  for (const text of values ?? []) {
    const found = findNamedValue(state, name, text);
    if (found) reportLiteral(state, node, found.messageId, found.value);
  }
}

export function checkProperty(state: CheckState, property: AstNode): void {
  // `const { color } = props` reads a value; its default is checked on its own
  if (isNodeType(property.parent, NodeType.ObjectPattern)) return;
  if (isAddressData(property)) return;
  checkHostBinding(state, property);
  const name = resolvePropertyName(state, property);
  const value = property.value as AstNode | undefined;
  if (checkStrictName(state, name, value)) return;

  const provided = getProvidedName(property);
  const given = getGiven(value);
  if (provided !== undefined && given) checkHeld(state, provided, given);

  const judgedName = isRegisteredValue(property, name) ? ColorAttribute.Color : name;
  checkPalette(state, name, value);
  checkNamedValue(state, judgedName, value);
  checkSpacingNumber(state, name, value);
}

/** `new Map([['color', 'tomato']])` and `Object.fromEntries`: an object written as pairs. */
export function checkEntries(state: CheckState, call: AstNode): void {
  const isMap = getIdentifierName(call.callee) === GlobalName.Map;
  if (!isMap && getMemberName(call.callee) !== GlobalName.FromEntries) return;

  const [list] = call.arguments ?? [];
  const pairs = isNodeType(list, NodeType.ArrayExpression) ? (list?.elements ?? []) : [];
  for (const pair of pairs) {
    const [key, value] = pair && isNodeType(pair, NodeType.ArrayExpression) ? (pair.elements ?? []) : [];
    const name = foldString(state.context, key ?? undefined);
    if (name === undefined || !value) continue;
    // a map may describe a property instead of setting it, so only plain values count
    checkNamedValue(state, name, value, { allowVariants: true });
    checkSpacingNumber(state, name, value);
  }
}

/** `fill={color}` on a tag. */
function isPaintAttribute(attribute: AstNode | undefined): boolean {
  if (!attribute || !isNodeType(attribute, NodeType.JSXAttribute)) return false;
  return isEnumValue(ColorAttribute, getAttributeName(attribute)) && isIntrinsicAttribute(attribute);
}

/** `style={{ color }}`. */
function isStyleEntry(property: AstNode): boolean {
  let holder = property.parent?.parent;
  while (holder && unwrapType(holder) !== holder) holder = holder.parent;
  const attribute = isNodeType(holder, NodeType.JSXExpressionContainer) ? holder?.parent : undefined;
  return attribute !== undefined && getAttributeName(attribute) === StyleName.Style;
}

/** `el.style.color = …` and `ctx.fillStyle = …`. */
function isPaintTarget(target: AstNode | undefined): boolean {
  const isStyle = getMemberName(target?.object) === StyleName.Style;
  return isStyle || PAINT_STYLE.test(getMemberName(target) ?? '');
}

/** True where a value reaches the screen as a colour, instead of naming a variant. */
function isPaintUse(use: AstNode): boolean {
  const { parent } = use;
  if (isNodeType(parent, NodeType.JSXExpressionContainer)) return isPaintAttribute(parent?.parent);
  if (isNodeType(parent, NodeType.AssignmentExpression)) {
    return parent?.right === use && isPaintTarget(parent.left);
  }
  return parent !== undefined && isNodeType(parent, NodeType.Property) && isStyleEntry(parent);
}

function isPainted(state: CheckState, name: AstNode | undefined): boolean {
  if (!name || !isNodeType(name, NodeType.Identifier)) return false;
  const uses = findReferences(state.context, name).map((use) => use.identifier as unknown as AstNode);
  return uses.some(isPaintUse);
}

/** `brandColor = signal('tomato')`, in a class or in a `const`. */
function checkHeld(state: CheckState, name: string, value: AstNode): void {
  const isStep = STEP_PROP.test(name) && STEP_NAME.test(foldString(state.context, value) ?? '');
  if (isStep || checkStrictName(state, name, value)) return;
  checkPalette(state, name, value);
  checkNamedValue(state, name, value, { allowVariants: true });
}

/** True when the value is a holder, such as a signal, and its contents were judged instead. */
function checkHolder(
  state: CheckState,
  names: Array<string | undefined>,
  node: AstNode | undefined,
): boolean {
  const values = readHolder(node);
  const known = [...names, getHolderAlias(node)].filter((name) => name !== undefined);
  for (const name of known) {
    for (const value of values ?? []) checkHeld(state, name, value);
  }
  return values !== undefined;
}

/** `this.brandColor.set('tomato')`, `.update(() => 'tomato')` and `.next('tomato')` of a subject. */
function checkHolderWrite(state: CheckState, call: AstNode): void {
  const [given, ...others] = call.arguments ?? [];
  if (!given || others.length > 0 || !isEnumValue(SignalMethod, getMemberName(call.callee))) return;
  const owner = call.callee?.object;
  const name = getMemberName(owner) ?? getIdentifierName(owner) ?? '';
  checkNamedValue(state, name, getGiven(given), { allowVariants: true });
}

/** `ref.setInput('brandColor', 'tomato')` and `inputBinding('brandColor', () => 'tomato')`. */
function checkInputCall(state: CheckState, call: AstNode): void {
  const method = getMemberName(call.callee) ?? getIdentifierName(call.callee);
  if (!isEnumValue(InputSetter, method)) return;
  const [target, given] = call.arguments ?? [];
  checkNamedValue(state, foldString(state.context, target) ?? '', getGiven(given), { allowVariants: true });
}

export function checkDeclarator(state: CheckState, declarator: AstNode): void {
  const name = getIdentifierName(declarator.id) ?? '';
  checkHolder(state, [name], declarator.init);
  checkPalette(state, name, declarator.init);
  checkNamedValue(state, name, declarator.init);
  if (isPaletteName(name)) {
    checkNamedValue(state, ColorAttribute.Color, getReturned(declarator.init), { allowVariants: true });
  }
}

const FUNCTIONS: string[] = [
  NodeType.ArrowFunctionExpression,
  NodeType.FunctionDeclaration,
  NodeType.FunctionExpression,
];

/** `function brandColor() { return 'tomato'; }`. */
export function checkReturn(state: CheckState, statement: AstNode): void {
  let owner = statement.parent;
  while (owner && !FUNCTIONS.includes(owner.type)) owner = owner.parent;

  const holder = findNamedOwner(owner);
  const written = getIdentifierName(owner?.id ?? holder?.id) ?? (holder && getPropertyName(holder));
  const name = getProvidedName(holder) ?? written ?? '';
  // `brandColor$` is how an observable is named
  if (!isPaletteName(name.replace(/\$$/, ''))) return;
  checkNamedValue(state, ColorAttribute.Color, statement.argument, { allowVariants: true });
}

/** `function badge({ color = 'tomato' })`. */
export function checkDefault(state: CheckState, pattern: AstNode): void {
  const name = getIdentifierName(pattern.left) ?? '';
  const isStep = STEP_PROP.test(name) && STEP_NAME.test(foldString(state.context, pattern.right) ?? '');
  if (isStep || checkStrictName(state, name, pattern.right)) return;
  checkNamedValue(state, name, pattern.right, { allowVariants: !isPainted(state, pattern.left) });
}

/** `class Badge { color = 'tomato' }`. */
export function checkField(state: CheckState, field: AstNode): void {
  const name = getBoundName(field) ?? getPropertyName(field) ?? '';
  const value = field.value as AstNode | undefined;
  const input = readInputDecorator(field);
  if (input.value) checkHeld(state, name, input.value);
  if (checkHolder(state, [name], value)) return;
  if (input.alias !== undefined && value) checkHeld(state, input.alias, value);
  if (checkStrictName(state, name, value)) return;
  checkPalette(state, name, value);
  checkNamedValue(state, name, value, { allowVariants: true });
}

/** `enum BrandColor { Main = 'tomato' }`. */
export function checkEnumMember(state: CheckState, member: AstNode): void {
  let owner = member.parent;
  if (owner && !isNodeType(owner, NodeType.TSEnumDeclaration)) owner = owner.parent;
  if (!isPaletteName(getIdentifierName(owner?.id) ?? '')) return;
  checkNamedValue(state, ColorAttribute.Color, member.initializer, { allowVariants: true });
}

export function checkAssignment(state: CheckState, assignment: AstNode): void {
  const { left: target, right } = assignment;
  const member = getMemberName(target);
  if (member !== undefined && checkStrictName(state, member, right)) return;

  checkNamedValue(state, member ?? getIdentifierName(target) ?? '', right);
  if (member !== undefined) checkSpacingNumber(state, member, right);
}

/** `setAttribute('bgcolor', 'tomato')` is the attribute written from a script. */
export function checkSetAttribute(state: CheckState, call: AstNode): void {
  const [nameNode, value] = getSetAttributeArguments(state.context, call);
  const name = foldString(state.context, nameNode) ?? '';
  if (checkStrictName(state, name, value)) return;
  if (state.options.check[Category.Color] && isEnumValue(ColorAttribute, name)) checkColorValue(state, value);
}

/** `$(el).css('color', 'tomato')` and `gradient.addColorStop(0, 'tomato')`. */
export function checkPaintCall(state: CheckState, call: AstNode): void {
  checkHolderWrite(state, call);
  checkInputCall(state, call);
  const method = getMemberName(call.callee) ?? '';
  // `renderer.setStyle(el, 'color', 'tomato')` takes the element first
  const isRenderer = method === StyleWriteMethod.SetStyle;
  const [first, second] = (call.arguments ?? []).slice(isRenderer ? 1 : 0);
  if (method === CanvasMethod.AddColorStop) checkNamedValue(state, ColorAttribute.Color, second);
  if (!isRenderer && !isEnumValue(StyleSetter, method)) return;

  const name = foldString(state.context, first) ?? '';
  if (!checkStrictName(state, name, second)) checkNamedValue(state, name, second);
}

/** `new FontFace('Mine', …)` is `@font-face` written from a script. */
export function checkFontFace(state: CheckState, creation: AstNode): void {
  if (getIdentifierName(creation.callee) !== GlobalName.FontFace || !state.options.check[Category.Font])
    return;
  const [family] = creation.arguments ?? [];
  const name = foldString(state.context, family) ?? GlobalName.FontFace;
  if (!state.options.allowed.has(normalizeValue(name))) reportLiteral(state, creation, MessageId.Font, name);
}

/** Values found in one of the written strings are already reported there. */
function reportAssembled(state: CheckState, node: AstNode, folded: Folded[]): void {
  const find = (text: string) => [
    ...findDesignValues(text, state.options),
    ...findUtilityValues(text, state.options),
  ];
  const hidden = folded.flatMap(({ value, parts }) => {
    const whole = find(String(value));
    if (whole.length === 0) return [];
    const written = Array.from(new Set(parts)).flatMap(find);
    return excludeKnown(whole, written);
  });
  reportFound(state, node, excludeKnown(hidden, []));

  const unknown = folded.flatMap(({ value, parts }) => {
    const names = findUnknownIn(state, String(value)).map(({ name }) => name);
    if (names.length === 0) return [];
    const written = Array.from(new Set(parts)).flatMap((part) => findUnknownIn(state, part));
    const known = new Set(written.map(({ name }) => name));
    return names.filter((name) => !known.has(name));
  });
  for (const name of new Set(unknown)) reportLiteral(state, node, MessageId.UnknownToken, name);
}

/** `let color = '#'; color += 'ff0000';` builds the value over several statements. */
export function checkAccumulated(state: CheckState, declarator: AstNode): void {
  const { id } = declarator;
  if (declarator.parent?.kind !== VariableKind.Let || !id) return;

  const folded = foldConstant(state.context, id);
  // a variable that is never written again is judged by its initial value
  if (typeof folded?.value === 'string' && folded.parts.length > 1) {
    reportAssembled(state, declarator, [folded]);
  }
}

/** `import`, `import()` and `require` of a JSON file that carries design values. */
export function checkImport(state: CheckState, node: AstNode, source: AstNode | undefined): void {
  const found = findImportedValue(state.context, foldString(state.context, source), state.options);
  if (found !== undefined) reportLiteral(state, node, MessageId.ImportedValue, found);
}

export function checkRequire(state: CheckState, call: AstNode): void {
  if (getIdentifierName(call.callee) !== GlobalName.Require) return;
  const [source] = call.arguments ?? [];
  checkImport(state, call, source);
}

/** `issue(1234)`, for a function that puts a `#` before a number. */
function isIssueNumber({ value, parts, indirect }: Folded): boolean {
  if (!indirect || !ISSUE_NUMBER.test(String(value))) return false;
  return !parts.some((part) => /\d/.test(part));
}

/** `'#' + 'ff6600'`, `[…].join('')`, `atob(…)`: values assembled to get past a text search. */
export function checkComposed(state: CheckState, node: AstNode): void {
  if (isExempt(node, state.options.ignored) || isInnerPiece(state.context, node)) return;

  const folded = foldVariants(state.context, node);
  if (folded.some(({ indirect }) => indirect)) state.lookups.add(node);
  const texts = folded.filter(({ value }) => typeof value === 'string');
  reportAssembled(
    state,
    node,
    texts.filter((text) => !isIssueNumber(text)),
  );
}

/** `` styled.div`color: tomato;` ``, and CSS interrupted by `${…}`, read as a whole. */
export function checkCssTemplate(state: CheckState, template: AstNode): void {
  const hasExpressions = (template.expressions ?? []).length > 0;
  const isStyle = isStyleTemplate(template);
  if (!isStyle && !hasExpressions) return;

  const css = joinTemplate(template);
  if (!isStyle && !isCssText(css)) return;
  const written = (template.quasis ?? []).map(getStaticText);
  const found = findCssTextValues(css, state.options);
  if (found.length === 0) return;
  const known = written.flatMap((text) => {
    const literals = findDesignValues(text, state.options);
    return [...literals, ...findEmbeddedValues(text, state.options, literals)];
  });
  reportFound(state, template, excludeKnown(found, known));
}

export function checkText(state: CheckState, node: AstNode): void {
  const isText = typeof node.value === 'string' || isNodeType(node, NodeType.TemplateElement);
  if (!isText || state.checked.has(node) || isComponentSource(state.context, node)) return;

  const text = getStaticText(node);
  if (!VALUE_HINT.test(text)) return;
  if (isExempt(node, state.options.ignored)) {
    reportFound(state, node, findImageValues(text, state.options));
    return;
  }
  reportDesignValues(state, node, text);
}
