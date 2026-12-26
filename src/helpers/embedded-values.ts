import { Category, MessageId } from '../constants/enums.js';
import { LITERAL_VALUE_MESSAGES } from '../constants/messages.js';
import { NAMED_COLORS } from '../constants/named-values.js';
import { CSS_COMMENT, CSS_SNIPPET, MARKUP_TAG, PAINT_ATTRIBUTE } from '../constants/patterns.js';
import { normalizeValue } from '../utils/text.js';
import { findCssValues } from './css-source.js';
import { findImageColors } from './data-urls.js';
import type { DesignValue } from './design-values.js';
import type { ResolvedOptions } from './options.js';
import { findUtilityValues } from './utility-classes.js';

const FONT_ATTRIBUTE = 'face';

function judgeAttribute(name: string, value: string, options: ResolvedOptions): DesignValue | undefined {
  const normalized = normalizeValue(value);
  if (options.allowed.has(normalized)) return undefined;

  if (name.toLowerCase() === FONT_ATTRIBUTE) {
    return options.check[Category.Font] ? { messageId: MessageId.Font, value } : undefined;
  }
  const isColor = options.check[Category.Color] && NAMED_COLORS.has(normalized);
  return isColor ? { messageId: MessageId.Color, value } : undefined;
}

/** `'<font color="tomato">'`: a named colour in an HTML attribute. */
function findInMarkup(text: string, options: ResolvedOptions): DesignValue[] {
  const tags = text.includes('<') ? (text.match(MARKUP_TAG) ?? []) : [];
  const attributes = tags.flatMap((tag) => Array.from(tag.matchAll(PAINT_ATTRIBUTE)));
  const found = attributes.map(([, name = '', value = '']) => judgeAttribute(name, value, options));
  return found.filter((value) => value !== undefined);
}

/** Findings of the CSS rule that a script can report too. */
export function findCssTextValues(css: string, options: ResolvedOptions): DesignValue[] {
  const findings = findCssValues(css, options);
  return findings.filter(({ messageId }) => Object.hasOwn(LITERAL_VALUE_MESSAGES, messageId));
}

/** `'a{color:tomato}'`: CSS handed to a stylesheet as a string. */
export function isCssText(text: string): boolean {
  return text.includes('{') && CSS_SNIPPET.test(text.replace(CSS_COMMENT, ''));
}

/** `'data:image/svg+xml,…'`, which paints even where an address is expected. */
export function findImageValues(text: string, options: ResolvedOptions): DesignValue[] {
  if (!options.check[Category.Color]) return [];
  const color = findImageColors(text).find((value) => !options.allowed.has(normalizeValue(value)));
  return color === undefined ? [] : [{ messageId: MessageId.Color, value: color }];
}

/** Drops the values already in `known`, and repeated ones. */
export function excludeKnown(found: DesignValue[], known: DesignValue[]): DesignValue[] {
  const seen = new Set(known.map(({ value }) => value));
  return found.filter(({ value }) => {
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}

/**
 * Values that only show when the text is read as markup, CSS, an image or class names, without the
 * ones in `known`, which are plain in it.
 */
export function findEmbeddedValues(
  text: string,
  options: ResolvedOptions,
  known: DesignValue[],
): DesignValue[] {
  const css = isCssText(text) ? findCssTextValues(text, options) : [];
  const found = [
    ...findInMarkup(text, options),
    ...css,
    ...findImageValues(text, options),
    ...findUtilityValues(text, options),
  ];
  return excludeKnown(found, known);
}
