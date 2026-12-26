import postcss, { type AtRule, type ChildNode, type Declaration as CssDeclaration, type Rule } from 'postcss';
import { REMOTE_IMPORT } from '../constants/css.js';
import { AtRuleName, Category, CssProperty, MessageId } from '../constants/enums.js';
import { normalizeValue } from '../utils/text.js';
import { stripAllowedBreakpoints } from './breakpoints.js';
import { checkDeclaration, type Declaration } from './css-values.js';
import type { DesignValue } from './design-values.js';
import type { ResolvedOptions } from './options.js';

export interface CssFinding extends DesignValue {
  /** Offsets inside the CSS text. */
  start: number;
  end: number;
}

const FORCED_COLORS = /forced-colors/i;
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

function describe(node: CssDeclaration): Declaration {
  const atRules = findAtRules(node);
  const written = node.prop.startsWith('--') ? node.prop : node.prop.toLowerCase();
  // the initial value of `@property` may be a colour, so it is read as one
  const property = written === CssProperty.InitialValue ? CssProperty.Color : written;
  return {
    property,
    value: node.value,
    forcedColors: atRules.some((atRule) => FORCED_COLORS.test(atRule.params)),
    keyframes: atRules.some((atRule) => atRule.name.endsWith(AtRuleName.Keyframes)),
  };
}

function checkDeclarationNode(node: CssDeclaration, options: ResolvedOptions): CssFinding[] {
  const atRules = findAtRules(node);
  // `@font-face` defines a font: its descriptors have no token to point at
  if (atRules.some((atRule) => atRule.name === AtRuleName.FontFace)) return [];

  const declaration = describe(node);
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
function checkAtRule(node: AtRule, options: ResolvedOptions): CssFinding[] {
  if (node.name === AtRuleName.FontFace) return checkFontFace(node, options);
  if (node.name === AtRuleName.Import) {
    const url = REMOTE_IMPORT.exec(node.params)?.[0];
    const isReported = url !== undefined && options.check[Category.Font];
    return isReported ? [locate(node, { messageId: MessageId.RemoteImport, value: node.params })] : [];
  }
  const isQuery = node.name === AtRuleName.Media || node.name === AtRuleName.Container;
  if (!isQuery || !options.check[Category.Breakpoint] || !options.sizePattern) return [];

  const params = stripAllowedBreakpoints(node.params, options.breakpoints);
  const size = options.sizePattern.exec(params)?.[0];
  if (size === undefined || options.allowed.has(normalizeValue(size))) return [];
  return [locate(node, { messageId: MessageId.Breakpoint, value: size })];
}

/** Text painted in the colour of its own background. */
function checkRule(rule: Rule, options: ResolvedOptions): CssFinding[] {
  if (!options.check[Category.Color]) return [];

  const declarations = rule.nodes.filter((node) => node.type === 'decl');
  const text = declarations.find((node) => node.prop.toLowerCase() === CssProperty.Color);
  const background = declarations.find((node) => BACKGROUNDS.includes(node.prop.toLowerCase()));
  if (!text || !background) return [];

  const value = normalizeValue(text.value);
  const isSame = value.startsWith('var(') && value === normalizeValue(background.value);
  return isSame ? [locate(text, { messageId: MessageId.SameColor, value: text.value })] : [];
}

function parse(css: string): postcss.Root | undefined {
  try {
    return postcss.parse(css);
  } catch {
    // the CSS language or the framework compiler reports syntax errors
    return undefined;
  }
}

export function findCssValues(css: string, options: ResolvedOptions): CssFinding[] {
  const root = parse(css);
  const findings: CssFinding[] = [];

  root?.walk((node) => {
    if (node.type === 'decl') findings.push(...checkDeclarationNode(node, options));
    if (node.type === 'atrule') findings.push(...checkAtRule(node, options));
    if (node.type === 'rule') findings.push(...checkRule(node, options));
  });
  return findings;
}
