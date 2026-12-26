import { CSS_ESCAPE } from '../constants/css.js';
import { SCSS_COMMENT_OR_OPAQUE } from '../constants/scss.js';

const SHORT_HEX = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/;
const REGEXP_SYMBOLS = /[.*+?^${}()|[\]\\]/g;

/** Makes `#FFF`, `#ffffff` and ` #fff ` compare equal. */
export function normalizeValue(value: string): string {
  const trimmed = value.trim();
  const lower = trimmed.toLowerCase();
  return lower.replace(SHORT_HEX, '#$1$1$2$2$3$3');
}

/** Comments become spaces, so offsets still point into the original text. */
export function blankScssComments(text: string): string {
  return text.replace(SCSS_COMMENT_OR_OPAQUE, (match) =>
    match.startsWith('/') ? ' '.repeat(match.length) : match,
  );
}

export function stripQuotes(value: string): string {
  return value.trim().replace(/^["']|["']$/g, '');
}

export function decodeBase64(value: string): string | undefined {
  try {
    return atob(value);
  } catch {
    return undefined;
  }
}

export function decodeUri(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/** Turns `\74 omato` into `tomato`. Quotes stay escaped, so that strings keep their limits. */
export function decodeCssEscapes(value: string): string {
  return value.replace(CSS_ESCAPE, (escape, digits: string) => {
    const code = Number.parseInt(digits, 16);
    const isReadable = code > 0x20 && code < 0x7f && code !== 0x22 && code !== 0x27 && code !== 0x5c;
    return isReadable ? String.fromCharCode(code) : escape;
  });
}

export function escapeRegExp(text: string): string {
  return text.replace(REGEXP_SYMBOLS, '\\$&');
}

export function fillTemplate(template: string, data: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (placeholder, key: string) => data[key] ?? placeholder);
}
