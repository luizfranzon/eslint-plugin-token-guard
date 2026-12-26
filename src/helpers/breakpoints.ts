import { WIDTH_QUERY } from '../constants/patterns.js';
import { normalizeValue } from '../utils/text.js';

/** Removes the width queries at breakpoints the project declares, so they are not reported. */
export function stripAllowedBreakpoints(text: string, breakpoints: Set<string>): string {
  if (breakpoints.size === 0) return text;

  return text.replace(WIDTH_QUERY, (query: string, ...captured: unknown[]) => {
    const widths = captured.slice(0, 2).filter((width) => typeof width === 'string');
    const isAllowed = widths.every((width) => breakpoints.has(normalizeValue(width)));
    return widths.length > 0 && isAllowed ? '' : query;
  });
}
