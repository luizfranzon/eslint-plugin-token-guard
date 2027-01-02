import type { AtRule, ChildNode, Declaration as CssDeclaration, Root, Rule } from 'postcss';
import { LONE_TOKEN, REMOTE_IMPORT, TIME } from '../constants/css.js';
import { AtRuleName, Category, CssProperty, MessageId, StyleSyntax } from '../constants/enums.js';
import { HARMLESS_VALUE } from '../constants/patterns.js';
import {
  BREAKPOINT_NAME,
  FILE_NAME,
  LUMINANCE_FUNCTION,
  RANGE_END,
  SASS_CONSTANT,
  UNIT_CHANGE,
} from '../constants/scss.js';
import { parseCss } from '../parser/parse-css.js';
import { decodeCssEscapes, normalizeValue } from '../utils/text.js';
import { stripAllowedBreakpoints } from './breakpoints.js';
import { checkDeclaration, type Declaration } from './css-values.js';
import { excludeKnown, findDesignValues, type DesignValue } from './design-values.js';
import type { ResolvedOptions } from './options.js';
import { readScope, type SassScope } from './sass-scope.js';
import { getVariableProperty, locateInSass, readSassArguments, type SassArgument } from './scss-rules.js';
import { toCssProperty, toCssValue } from './scss-values.js';
import { findUtilityValues } from './utility-classes.js';

export interface CssFinding extends DesignValue {
  /** Offsets inside the CSS text. */
  start: number;
  end: number;
}

interface Source {
  options: ResolvedOptions;
  /** Missing in plain CSS. */
  scope?: SassScope | undefined;
}

interface SassSource extends Source {
  scope: SassScope;
}

/** A declaration can hold others only in Sass, which the types of postcss leave out. */
interface NestedParent {
  type: string;
  selector?: string;
  prop?: string;
}

/** Also the mixins that wrap the query, such as `high-contrast-mode`. */
const FORCED_COLORS = /forced-colors|high-contrast/i;
const QUERIES: string[] = [AtRuleName.Media, AtRuleName.Container, AtRuleName.CustomMedia];
const BACKGROUNDS: string[] = [CssProperty.Background, CssProperty.BackgroundColor];

function locate(node: ChildNode, value: DesignValue): CssFinding {
  const start = node.source?.start?.offset ?? 0;
  const end = node.source?.end?.offset ?? start;
  return { ...value, start, end };
}

function findAtRules(node: ChildNode): AtRule[] {
  const found: AtRule[] = [];
  let parent = node.parent;

  while (parent && parent.type !== 'root') {
    if (parent.type === 'atrule') found.push(parent as AtRule);
    parent = parent.parent as typeof node.parent;
  }
  return found;
}

/** `font: { size: … }` in Sass declares `font-size`. */
function getNestedPrefix(node: ChildNode): string {
  const parent = node.parent as unknown as NestedParent | undefined;
  const isNamespace = parent?.type === 'rule' && /^[a-z-]+:$/i.test(parent.selector ?? '');
  if (!parent || (!isNamespace && parent.type !== 'decl')) return '';
  const name = isNamespace ? (parent.selector ?? '').slice(0, -1) : (parent.prop ?? '');
  return `${getNestedPrefix(parent as unknown as ChildNode)}${name}-`;
}

function getProperty(node: CssDeclaration, scope: SassScope | undefined): string {
  const prop = scope ? `${getNestedPrefix(node)}${toCssProperty(node.prop, scope)}` : node.prop;
  const written = prop.startsWith('--') ? prop : decodeCssEscapes(prop).toLowerCase();
  // the initial value of `@property` may be a colour, so it is read as one
  return written === CssProperty.InitialValue ? CssProperty.Color : written;
}

function describe(node: ChildNode, property: string, value: string): Declaration {
  const atRules = findAtRules(node);
  return {
    property,
    value: decodeCssEscapes(value),
    forcedColors: atRules.some((atRule) => FORCED_COLORS.test(atRule.params)),
    keyframes: atRules.some((atRule) => atRule.name.endsWith(AtRuleName.Keyframes)),
  };
}

/** Widths written as the breakpoint of a variable or a mixin. */
function checkBreakpoints(node: ChildNode, text: string, options: ResolvedOptions): CssFinding[] {
  if (!options.check[Category.Breakpoint] || !options.sizePatterns) return [];
  const sizes = text.replace(RANGE_END, '$1').match(options.sizePatterns.every) ?? [];
  const size = sizes.find((written) => {
    const value = normalizeValue(written);
    return !options.allowed.has(value) && !options.breakpoints.has(value) && Number.parseFloat(value) !== 0;
  });
  return size === undefined ? [] : [locate(node, { messageId: MessageId.Breakpoint, value: size })];
}

/** Judges a Sass value as the CSS it stands for. */
function checkSassValue(
  node: ChildNode,
  property: string,
  written: string,
  { options, scope }: SassSource,
): CssFinding[] {
  const { functionName } = locateInSass(node);
  const text =
    functionName === undefined ? written : written.replace(UNIT_CHANGE, '').replace(RANGE_END, '$1');
  const { value, restore } = toCssValue(property, text, scope);
  const found = checkDeclaration(describe(node, property, value), options);
  const isStandard = LUMINANCE_FUNCTION.test(functionName ?? '');
  const kept = isStandard ? found.filter(({ messageId }) => messageId !== MessageId.TokenMath) : found;
  return kept.map((finding) => locate(node, { ...finding, value: restore(finding.value) }));
}

function checkSassDeclaration(node: CssDeclaration, source: SassSource): CssFinding[] {
  if (SASS_CONSTANT.test(node.value) || locateInSass(node).isConverter) return [];
  const property = getProperty(node, source.scope);
  if (!node.prop.includes('$') || !property.startsWith('--')) {
    return checkSassValue(node, property, node.value, source);
  }
  const name = property.slice(2);
  if (FILE_NAME.test(name)) return [];
  if (BREAKPOINT_NAME.test(name)) return checkBreakpoints(node, node.value, source.options);
  return checkSassValue(node, getVariableProperty(property, node.value), node.value, source);
}

/** The time in `@include transition(color 0.2s)`. */
function checkArgumentTime(node: AtRule, value: string, options: ResolvedOptions): CssFinding[] {
  if (!options.check[Category.Duration]) return [];
  const time = value.match(TIME)?.find((written) => {
    return !HARMLESS_VALUE.test(written) && !options.allowed.has(normalizeValue(written));
  });
  return time === undefined ? [] : [locate(node, { messageId: MessageId.Duration, value: time })];
}

function checkSassArgument(node: AtRule, argument: SassArgument, source: SassSource): CssFinding[] {
  const { property, value, isBreakpoint } = argument;
  if (isBreakpoint) return checkBreakpoints(node, value, source.options);
  return [
    ...checkSassValue(node, property, value, source),
    ...checkArgumentTime(node, value, source.options),
  ];
}

function checkDeclarationNode(node: CssDeclaration, source: Source): CssFinding[] {
  const { options, scope } = source;
  const atRules = findAtRules(node);
  // `@font-face` defines a font: its descriptors have no token to point at
  if (atRules.some((atRule) => atRule.name === AtRuleName.FontFace)) return [];

  if (scope) return checkSassDeclaration(node, { options, scope });
  const declaration = describe(node, getProperty(node, undefined), node.value);
  const findings = checkDeclaration(declaration, options);
  return findings.map((finding) => locate(node, finding));
}

/** A typeface declared outside the token files. */
function checkFontFace(node: AtRule, options: ResolvedOptions): CssFinding[] {
  if (!options.check[Category.Font]) return [];

  const declarations = node.nodes?.filter((child) => child.type === 'decl') ?? [];
  const family = declarations.find((child) => child.prop.toLowerCase() === CssProperty.FontFamily);
  const value = family?.value ?? node.name;
  return [locate(node, { messageId: MessageId.FontFace, value })];
}

/** `@media (min-width: 437px)` and `@container`, and stylesheets pulled from another host. */
function checkAtRule(node: AtRule, { options, scope }: Source): CssFinding[] {
  if (scope && !locateInSass(node).isConverter) {
    const found = readSassArguments(node, scope).flatMap((argument) =>
      checkSassArgument(node, argument, { options, scope }),
    );
    if (found.length > 0) return found;
  }
  if (node.name === AtRuleName.FontFace) return checkFontFace(node, options);
  if (node.name === AtRuleName.Import) {
    const url = REMOTE_IMPORT.exec(node.params)?.[0];
    const isReported = url !== undefined && options.check[Category.Font];
    return isReported ? [locate(node, { messageId: MessageId.RemoteImport, value: node.params })] : [];
  }
  if (node.name === AtRuleName.Apply) {
    const literals = findDesignValues(node.params, options);
    const utilities = excludeKnown(findUtilityValues(node.params, options), literals);
    return [...literals, ...utilities].map((value) => locate(node, value));
  }
  const isQuery = QUERIES.includes(node.name);
  if (!isQuery || !options.check[Category.Breakpoint] || !options.sizePatterns) return [];

  const written = scope ? node.params.replace(RANGE_END, '$1') : node.params;
  const params = stripAllowedBreakpoints(written, options.breakpoints);
  const size = options.sizePatterns.first.exec(params)?.[0];
  if (size === undefined || options.allowed.has(normalizeValue(size))) return [];
  return [locate(node, { messageId: MessageId.Breakpoint, value: size })];
}

/** Text painted in the colour of its own background. */
function checkRule(rule: Rule, { options, scope }: Source): CssFinding[] {
  if (!options.check[Category.Color]) return [];

  const declarations = rule.nodes.filter((node) => node.type === 'decl');
  const text = declarations.find((node) => node.prop.toLowerCase() === CssProperty.Color);
  const background = declarations.find((node) => BACKGROUNDS.includes(node.prop.toLowerCase()));
  if (!text || !background) return [];

  const getToken = ({ prop, value }: CssDeclaration) =>
    LONE_TOKEN.exec(scope ? toCssValue(prop, value, scope).value : value)?.[1];
  const token = getToken(text);
  const isSame = token !== undefined && token === getToken(background);
  return isSame ? [locate(text, { messageId: MessageId.SameColor, value: text.value })] : [];
}

function parse(css: string, syntax: StyleSyntax): Root | undefined {
  try {
    return parseCss(css, syntax);
  } catch {
    // the CSS language or the framework compiler reports syntax errors
    return undefined;
  }
}

export function findCssValues(css: string, options: ResolvedOptions, syntax = StyleSyntax.Css): CssFinding[] {
  const root = parse(css, syntax);
  const scope = syntax === StyleSyntax.Scss ? readScope(root) : undefined;
  const source = { options, scope };
  const findings: CssFinding[] = [];

  root?.walk((node) => {
    if (node.type === 'decl') findings.push(...checkDeclarationNode(node, source));
    if (node.type === 'atrule') findings.push(...checkAtRule(node, source));
    if (node.type === 'rule') findings.push(...checkRule(node, source));
  });
  return findings;
}
