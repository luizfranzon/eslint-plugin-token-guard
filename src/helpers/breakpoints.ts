import { WIDTH_QUERY } from '../constants/patterns.js';
import { normalizeValue } from '../utils/text.js';

/** Removes the width queries at breakpoints the project declares, so they are not reported. */
export function stripAllowedBreakpoints(text: string, breakpoints: Set<string>): string {
  if (breakpoints.size === 0) return text;

  return text.replace(WIDTH_QUERY, (query: string, width: string) => {
    const normalized = normalizeValue(width);
    return breakpoints.has(normalized) ? '' : query;
  });
}
