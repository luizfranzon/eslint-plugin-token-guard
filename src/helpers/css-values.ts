import {
  COLOR_CHANNEL,
  COLOR_PROPERTY,
  CSS_WORD,
  FONT_SLANT,
  FONT_VARIABLE,
  FRACTIONAL_FACTOR,
  FRACTIONAL_VIEWPORT,
  GENERIC_FAMILY,
  LARGE_FRACTION,
  MASK_PROPERTY,
  MATRIX,
  NEUTRAL_AMOUNT,
  OPAQUE_CSS,
  PAINT_FUNCTION,
  PAINTED_BY_FUNCTION,
  RECOLOR_FILTER,
  SCALE_FUNCTION,
  SCALED_TOKEN,
  STRICT_FONT_PROPERTY,
  SYSTEM_COLORS,
  TIME,
  TIMED_SHORTHAND,
  TOKEN_FALLBACK,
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
import { ALPHA_STEP } from '../constants/defaults.js';
import {
  ALLOWED_VALUE,
  COLOR_MIX,
  HARMLESS_VALUE,
  LIST_COMMA,
  PERCENTAGE,
  TOKEN_USE,
} from '../constants/patterns.js';
import { isEnumValue } from '../utils/enum.js';
import { normalizeValue } from '../utils/text.js';
import { findImageColors, findLiteralColors } from './data-urls.js';
import type { DesignValue } from './design-values.js';
import type { ResolvedOptions } from './options.js';
import { findLiteralSize } from './sizes.js';
import { isTokenExpression, stripTokenColors } from './token-expressions.js';

export interface Declaration {
  property: string;
  value: string;
  /** Inside `@media (forced-colors: …)`, where system colours are the point. */
  forcedColors: boolean;
  /** Inside `@keyframes`, where any opacity or scale is a step of an animation. */
  keyframes: boolean;
}

type Check = (declaration: Declaration, options: ResolvedOptions) => DesignValue | undefined;

function found(messageId: MessageId, value: string | undefined): DesignValue | undefined {
  return value === undefined ? undefined : { messageId, value };
}

const isColorName = (word: string) => NAMED_COLORS.has(word.toLowerCase());

/** The colours `property` paints with, written as bare words. */
export function findColorWords(property: string, value: string, isColor = isColorName): string[] {
  const paints = PAINTED_BY_FUNCTION.test(property)
    ? PAINT_FUNCTION.test(value)
    : COLOR_PROPERTY.test(property);
  if (!paints) return [];
  const words = value.replace(OPAQUE_CSS, ' ').match(CSS_WORD) ?? [];
  return words.filter((word) => isColor(word));
}

const checkColor: Check = ({ property, value, forcedColors }, options) => {
  if (MASK_PROPERTY.test(property)) return undefined;

  const text = stripTokenColors(value).replace(OPAQUE_CSS, ' ');
  const isColor = (word: string) =>
    isColorName(word) || (!forcedColors && SYSTEM_COLORS.has(word.toLowerCase()));
  const colors = [
    ...findLiteralColors(text),
    ...findColorWords(property, value, isColor),
    ...findImageColors(value),
  ];
  return found(
    MessageId.Color,
    colors.find((color) => !options.allowed.has(normalizeValue(color))),
  );
};

const checkSize: Check = ({ value }, options) => {
  const text = value.replace(OPAQUE_CSS, ' ');
  return found(MessageId.Size, findLiteralSize(text, options));
};

/** `color-mix(…, 37%, …)` invents a shade; round steps such as 10% or 50% are a usual hover or tint. */
const checkMixAmount: Check = ({ value }) => {
  if (!COLOR_MIX.test(value)) return undefined;

  const amounts = Array.from(value.matchAll(PERCENTAGE));
  const odd = amounts.find(([, amount]) => Number(amount) % ALPHA_STEP !== 0);
  return found(MessageId.Derived, odd?.[0] ?? COLOR_CHANNEL.exec(value)?.[0]);
};

/** `var(--x, 700)`: the literal a token falls back to. */
export function findLiteralFallback(value: string): string | undefined {
  const fallbacks = Array.from(value.matchAll(TOKEN_FALLBACK), (match) => (match[1] ?? '').trim());
  return fallbacks.find((fallback) => {
    const [first = ''] = fallback.split(',');
    const isKeyword = ALLOWED_VALUE.test(fallback) || HARMLESS_VALUE.test(fallback);
    return !isKeyword && !GENERIC_FAMILY.test(first.trim());
  });
}

/** Properties that only take a token or a keyword. */
function strictCheck(messageId: MessageId, applies: (property: string) => boolean): Check {
  // twice a duration token is a usual delay; twice a font size is a size of its own
  const multiples = messageId === MessageId.Duration;
  const isAccepted = (item: string) => {
    const text = item.trim();
    const isKeyword = ALLOWED_VALUE.test(text) || NEUTRAL_AMOUNT.test(text) || HARMLESS_VALUE.test(text);
    return isKeyword || isTokenExpression(text, { multiples });
  };
  return ({ property, value }) => {
    if (!applies(property)) return undefined;
    const fallback = findLiteralFallback(value);
    if (fallback !== undefined) return found(messageId, fallback);
    const text = property === CssProperty.Font ? value.replace(FONT_SLANT, '') : value;
    if (isAccepted(text)) return undefined;
    return value.split(LIST_COMMA).every(isAccepted) ? undefined : found(messageId, property);
  };
}

const isPlainFontWord = (word: string) => GENERIC_FAMILY.test(word) || /^(?:italic|oblique)$/i.test(word);

/** The family in `font: var(--text-body) / 1.5 Lobster` or `--title-font: Lobster`. */
const checkFamily: Check = ({ property, value }) => {
  if (property !== CssProperty.Font && !FONT_VARIABLE.test(property)) return undefined;

  const text = value.replace(TOKEN_USE, ' ').trim();
  const [first = ''] = text.split(',');
  const words = first.match(/"[^"]*"|'[^']*'|(?<![\w.-])[a-z][\w-]*/gi) ?? [];
  return found(MessageId.Font, /[([]/.test(first) ? undefined : words.find((word) => !isPlainFontWord(word)));
};

/** The time in `transition: color 237ms`. */
const checkShorthandTime: Check = ({ property, value }) => {
  if (!TIMED_SHORTHAND.test(property)) return undefined;
  const times = value.replace(TOKEN_USE, ' ').match(TIME) ?? [];
  return found(
    MessageId.Duration,
    times.find((time) => !HARMLESS_VALUE.test(time)),
  );
};

const isFont = (property: string) => STRICT_FONT_PROPERTY.test(property);
const isShadow = (property: string) => isEnumValue(ShadowName, property);
const isLayer = (property: string) => isEnumValue(ZIndexName, property);
const isTiming = (property: string) => isEnumValue(DurationName, property);

const checkTokenMath: Check = ({ value }) => {
  if (!SCALED_TOKEN.test(value)) return undefined;
  const match = FRACTIONAL_FACTOR.exec(stripTokenColors(value));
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

const checkScale: Check = ({ property, value, keyframes }) => {
  if (keyframes) return undefined;
  if (property === CssProperty.Transform) {
    const [matrix, x, y] = MATRIX.exec(value) ?? [];
    const isResized = [x, y].some((amount) => Math.abs(Number(amount ?? 1)) !== 1);
    return found(MessageId.Scale, SCALE_FUNCTION.exec(value)?.[0] ?? (isResized ? matrix : undefined));
  }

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
    { category: Category.Font, check: checkFamily },
    { category: Category.Shadow, check: strictCheck(MessageId.Shadow, isShadow) },
    { category: Category.ZIndex, check: strictCheck(MessageId.ZIndex, isLayer) },
    { category: Category.Duration, check: strictCheck(MessageId.Duration, isTiming) },
    { category: Category.Duration, check: checkShorthandTime },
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
