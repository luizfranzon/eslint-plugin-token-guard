import { AMBIGUOUS_FONTS, DISTINCT_FONTS, NAMED_COLORS, VARIANT_COLORS } from '../constants/named-values.js';
import {
  COLOR_NAME_HINT,
  CSS_KEYWORD,
  FONT_NAME_HINT,
  PRODUCT_NAME,
  PROPER_NOUN,
  TOKEN_USE,
} from '../constants/patterns.js';
import { normalizeValue, stripQuotes } from '../utils/text.js';
import { findColorWords } from './css-values.js';

/** `{ brand: 'Coral' }` names a company; `{ brand: 'coral' }` is written like a colour. */
export function isProductName(name: string, value: string): boolean {
  return PRODUCT_NAME.test(name) && PROPER_NOUN.test(value.trim());
}

/** `brandColor: 'tomato'`: a named colour under a name that says it is a colour. */
function isNamedColorFor(name: string, value: string): boolean {
  if (isProductName(name, value)) return false;
  const normalized = normalizeValue(value);
  return COLOR_NAME_HINT.test(name) && NAMED_COLORS.has(normalized);
}

const toCssName = (name: string) => name.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/** Text such as `Red team` is not a border, so each word must be one CSS knows. */
function isPaintValue(property: string, text: string): boolean {
  if (/[\w-]\(/.test(text)) return true;
  if (property.endsWith('color')) return false;
  const words = text.replace(TOKEN_USE, ' ').match(/[a-z][\w-]*/gi) ?? [];
  return words.every((word) => CSS_KEYWORD.test(word) || NAMED_COLORS.has(word.toLowerCase()));
}

/** The named colour in `border: 'thin solid tomato'` or `color: 'tomato !important'`. */
export function findNamedColor(name: string, value: string): string | undefined {
  const text = value.replace(/!important\s*$/i, '').trim();
  if (isNamedColorFor(name, text)) return text;

  const property = toCssName(name);
  if (property.startsWith('--') || !isPaintValue(property, text)) return undefined;
  return findColorWords(property, text)[0];
}

/** Names of whole palettes: `brandColors`, `colors`, `palette`. */
export function isPaletteName(name: string): boolean {
  return /(?:colou?rs?|palette)$/i.test(name);
}

/** `green` as a default or in a list is often the name of a variant; `tomato` never is. */
export function isVariantName(value: string): boolean {
  const text = value.trim();
  return VARIANT_COLORS.has(text) || text !== text.toLowerCase();
}

/** `'bold medium Lobster'`: a `font` shorthand. A single word may be the name of a preset. */
export function isFontShorthand(value: string): boolean {
  return (
    /\s/.test(value.trim()) &&
    /(?<![\w-])(?:bold|bolder|lighter|italic|small|medium|large|[1-9]00)(?![\w-])/i.test(value)
  );
}

function firstFamily(value: string): string {
  const [first = ''] = value.split(',');
  const unquoted = stripQuotes(first);
  return normalizeValue(unquoted);
}

/** `'Comic Sans MS'` anywhere, or `titleFont: 'Georgia'`. */
export function isFontFamilyFor(name: string, value: string): boolean {
  const family = firstFamily(value);
  if (DISTINCT_FONTS.has(family)) return true;
  return FONT_NAME_HINT.test(name) && AMBIGUOUS_FONTS.has(family);
}
