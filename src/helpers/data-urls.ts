import { NAMED_PAINT } from '../constants/css.js';
import { NAMED_COLORS } from '../constants/named-values.js';
import { COLOR_FUNCTION, HEX_COLOR, SVG_DATA_URL } from '../constants/patterns.js';
import { decodeBase64, decodeUri } from '../utils/text.js';

/** Every hex colour and colour function in a text. */
export function findLiteralColors(text: string): string[] {
  const hexes = text.includes('#') ? (text.match(HEX_COLOR) ?? []) : [];
  const functions = text.includes('(') ? (text.match(COLOR_FUNCTION) ?? []) : [];
  return [...hexes, ...functions];
}

/** `data:image/svg+xml,…fill='%23f00'`: an image that paints with a literal, encoded or in base64. */
export function findImageColors(text: string): string[] {
  const [, encoding = '', data = ''] = SVG_DATA_URL.exec(text) ?? [];
  if (!data) return [];

  const isBase64 = /;\s*base64/i.test(encoding);
  const source = isBase64
    ? (decodeBase64(decodeUri(data).replace(/["')\s].*$/s, '')) ?? '')
    : decodeUri(data);
  const paints = Array.from(source.matchAll(NAMED_PAINT), (match) => match[1] ?? '');
  const named = paints.filter((paint) => NAMED_COLORS.has(paint.toLowerCase()));
  return [...findLiteralColors(source), ...named];
}
