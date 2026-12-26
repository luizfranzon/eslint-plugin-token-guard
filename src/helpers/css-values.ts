import {
  COLOR_PROPERTY,
  CSS_WORD,
  DATA_URL,
  FRACTIONAL_FACTOR,
  FRACTIONAL_VIEWPORT,
  LARGE_FRACTION,
  NAMED_PAINT,
  NEUTRAL_AMOUNT,
  OPAQUE_CSS,
  RECOLOR_FILTER,
  SCALE_FUNCTION,
  STRICT_FONT_PROPERTY,
  SYSTEM_COLORS,
  TOKEN_ROLES,
} from '../constants/css.js';
import {
  Category,
  CssProperty,
  MessageId,
  ShadowName,
  ZIndexName,
  DurationName,
} from '../constants/enums.js';
import { NAMED_COLORS } from '../constants/named-values.js';
import { ALLOWED_VALUE, COLOR_FUNCTION, COLOR_MIX, HEX_COLOR, PERCENTAGE } from '../constants/patterns.js';
import { isEnumValue } from '../utils/enum.js';
import { decodeUri, normalizeValue } from '../utils/text.js';
import type { DesignValue } from './design-values.js';
import type { ResolvedOptions } from './options.js';

export interface Declaration {
  property: string;
  value: string;
  /** Inside `@media (forced-colors: …)`, where system colours are the point. */
  forcedColors: boolean;
  /** Inside `@keyframes`, where any opacity is a step of an animation. */
  keyframes: boolean;
}

const MIX_STEP = 5;

type Check = (declaration: Declaration, options: ResolvedOptions) => DesignValue | undefined;

function found(messageId: MessageId, value: string | undefined): DesignValue | undefined {
  return value === undefined ? undefined : { messageId, value };
}

function findLiteralColor(text: string): string | undefined {
  const match = HEX_COLOR.exec(text) ?? COLOR_FUNCTION.exec(text);
  return match?.[0];
}

function findColorWord(declaration: Declaration, text: string): string | undefined {
  if (!COLOR_PROPERTY.test(declaration.property)) return undefined;

  const words = text.match(CSS_WORD) ?? [];
  return words.find((word) => {
    const lower = word.toLowerCase();
    if (NAMED_COLORS.has(lower)) return true;
    return !declaration.forcedColors && SYSTEM_COLORS.has(lower);
  });
}

/** `url("data:image/svg+xml,…fill='%23f00'")` paints with a literal the CSS never shows. */
function findEmbeddedColor(value: string): string | undefined {
  const [, , url] = DATA_URL.exec(value) ?? [];
  if (!url) return undefined;

  const decoded = decodeUri(url);
  const literal = findLiteralColor(decoded);
  if (literal) return literal;

  const paints = Array.from(decoded.matchAll(NAMED_PAINT), (match) => match[1] ?? '');
  return paints.find((paint) => NAMED_COLORS.has(paint.toLowerCase()));
}

const checkColor: Check = (declaration) => {
  const text = declaration.value.replace(OPAQUE_CSS, ' ');
  const color =
    findLiteralColor(text) ?? findColorWord(declaration, text) ?? findEmbeddedColor(declaration.value);
  return found(MessageId.Color, color);
};

const checkSize: Check = (declaration, options) => {
  if (!options.sizePattern) return undefined;

  const text = declaration.value.replace(OPAQUE_CSS, ' ');
  const sizes = new RegExp(options.sizePattern, 'gi');
  const matches = text.match(sizes) ?? [];
  const size = matches.find((match) => Number.parseFloat(match) !== 0);
  return found(MessageId.Size, size);
};

/** `color-mix(…, 37%, …)` invents a shade; round steps such as 10% or 50% are a usual hover or tint. */
const checkMixAmount: Check = ({ value }) => {
  if (!COLOR_MIX.test(value)) return undefined;

  const amounts = Array.from(value.matchAll(PERCENTAGE));
  const odd = amounts.find(([, amount]) => Number(amount) % MIX_STEP !== 0);
  return found(MessageId.Derived, odd?.[0]);
};

/** Properties that only take a token or a keyword. */
function strictCheck(messageId: MessageId, applies: (property: string) => boolean): Check {
  return ({ property, value }) => {
    if (!applies(property)) return undefined;
    const text = value.trim();
    const isKeyword = ALLOWED_VALUE.test(text) || NEUTRAL_AMOUNT.test(text);
    return isKeyword ? undefined : found(messageId, property);
  };
}

const isFont = (property: string) => STRICT_FONT_PROPERTY.test(property);
const isShadow = (property: string) => isEnumValue(ShadowName, property);
const isLayer = (property: string) => isEnumValue(ZIndexName, property);
const isTiming = (property: string) => isEnumValue(DurationName, property);

const checkTokenMath: Check = ({ value }) => {
  const match = FRACTIONAL_FACTOR.exec(value);
  return found(MessageId.TokenMath, match?.[0]);
};

const checkMagicNumber: Check = ({ value }) => {
  const match = FRACTIONAL_VIEWPORT.exec(value) ?? LARGE_FRACTION.exec(value);
  return found(MessageId.MagicNumber, match?.[0]);
};

const checkRecolor: Check = ({ property, value, keyframes }) => {
  if (property === CssProperty.Filter || property === CssProperty.BackdropFilter) {
    return found(MessageId.Derived, RECOLOR_FILTER.exec(value)?.[0]);
  }
  const isFaded = property === CssProperty.Opacity && !keyframes && !NEUTRAL_AMOUNT.test(value.trim());
  return isFaded ? found(MessageId.Derived, `${property}: ${value}`) : undefined;
};

const checkScale: Check = ({ property, value }) => {
  if (property === CssProperty.Transform) return found(MessageId.Scale, SCALE_FUNCTION.exec(value)?.[0]);

  const isResize = property === CssProperty.Zoom || property === CssProperty.Scale;
  const isNeutral = NEUTRAL_AMOUNT.test(value.trim());
  return isResize && !isNeutral ? found(MessageId.Scale, `${property}: ${value}`) : undefined;
};

const checkRole: Check = ({ property, value }) => {
  const role = TOKEN_ROLES.find((candidate) => candidate.property.test(property));
  const [, token] = role?.foreign.exec(value) ?? [];
  return found(MessageId.TokenRole, token);
};

/** Within a group the first finding wins, so one mistake is reported once. */
const CHECK_GROUPS: Array<Array<{ category: Category; check: Check }>> = [
  [
    { category: Category.Color, check: checkColor },
    { category: Category.Color, check: checkMixAmount },
  ],
  [
    { category: Category.Font, check: strictCheck(MessageId.Font, isFont) },
    { category: Category.Shadow, check: strictCheck(MessageId.Shadow, isShadow) },
    { category: Category.ZIndex, check: strictCheck(MessageId.ZIndex, isLayer) },
    { category: Category.Duration, check: strictCheck(MessageId.Duration, isTiming) },
    { category: Category.Size, check: checkSize },
  ],
  [
    { category: Category.TokenMath, check: checkTokenMath },
    { category: Category.TokenMath, check: checkMagicNumber },
  ],
  [
    { category: Category.Effects, check: checkRecolor },
    { category: Category.Effects, check: checkScale },
  ],
  [{ category: Category.TokenRole, check: checkRole }],
];

export function checkDeclaration(declaration: Declaration, options: ResolvedOptions): DesignValue[] {
  if (options.allowed.has(normalizeValue(declaration.value))) return [];

  return CHECK_GROUPS.flatMap((group) => {
    for (const { category, check } of group) {
      if (!options.check[category]) continue;
      const finding = check(declaration, options);
      if (finding && !options.allowed.has(normalizeValue(finding.value))) return [finding];
    }
    return [];
  });
}
