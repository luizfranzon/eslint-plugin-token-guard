import { AMBIGUOUS_FONTS, DISTINCT_FONTS, NAMED_COLORS } from '../constants/named-values.js';
import { COLOR_NAME_HINT, FONT_NAME_HINT } from '../constants/patterns.js';
import { normalizeValue, stripQuotes } from '../utils/text.js';

/** `brandColor: 'tomato'`: a named colour under a name that says it is a colour. */
export function isNamedColorFor(name: string, value: string): boolean {
  const normalized = normalizeValue(value);
  return COLOR_NAME_HINT.test(name) && NAMED_COLORS.has(normalized);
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
