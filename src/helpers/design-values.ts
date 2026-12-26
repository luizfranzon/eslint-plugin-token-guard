import { Category, MessageId } from '../constants/enums.js';
import {
  BREAKPOINT,
  COLOR_FUNCTION,
  FIXED_DURATION,
  HEX_COLOR,
  NUMERIC_REFERENCE,
  PROSE_REFERENCE,
} from '../constants/patterns.js';
import { normalizeValue } from '../utils/text.js';
import { stripAllowedBreakpoints } from './breakpoints.js';
import { resolveOptions, type ResolvedOptions } from './options.js';

export interface DesignValue {
  messageId: MessageId;
  value: string;
}

type Finder = (text: string, options: ResolvedOptions) => string | undefined;

const findColor: Finder = (text) => {
  const searched = text.replace(PROSE_REFERENCE, '').replace(NUMERIC_REFERENCE, '');
  const match = HEX_COLOR.exec(searched) ?? COLOR_FUNCTION.exec(searched);
  return match?.[0];
};

const findBreakpoint: Finder = (text) => BREAKPOINT.exec(text)?.[1];

const findSize: Finder = (text, options) => options.sizePattern?.exec(text)?.[0];

const findDuration: Finder = (text) => FIXED_DURATION.exec(text)?.[0];

const FINDERS = [
  { category: Category.Color, messageId: MessageId.Color, find: findColor },
  { category: Category.Breakpoint, messageId: MessageId.Breakpoint, find: findBreakpoint },
  { category: Category.Size, messageId: MessageId.Size, find: findSize },
  { category: Category.Duration, messageId: MessageId.Duration, find: findDuration },
];

export function findDesignValues(text: string, options = resolveOptions()): DesignValue[] {
  const found: DesignValue[] = [];
  const searched = stripAllowedBreakpoints(text, options.breakpoints);

  for (const { category, messageId, find } of FINDERS) {
    if (!options.check[category]) continue;
    const value = find(searched, options);
    if (value === undefined) continue;

    const normalized = normalizeValue(value);
    // a breakpoint is also a size: report it once, with the more specific message
    const isRepeated = found.some((other) => other.value === value);
    if (!isRepeated && !options.allowed.has(normalized)) found.push({ messageId, value });
  }
  return found;
}
