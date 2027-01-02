import { Category, MessageId } from '../constants/enums.js';
import {
  BRACKETED,
  BREAKPOINT,
  FIXED_DURATION,
  LOCAL_REFERENCE,
  MEDIA_QUERY,
} from '../constants/patterns.js';
import { normalizeValue } from '../utils/text.js';
import { findLiteralColors } from './data-urls.js';
import { findLiteralSize } from './sizes.js';
import { stripAllowedBreakpoints } from './breakpoints.js';
import { describesMeasure, isExplanation, stripDimensions, stripReferences } from './prose.js';
import { stripTokenColors } from './token-expressions.js';
import { resolveOptions, type ResolvedOptions } from './options.js';

export interface DesignValue {
  messageId: MessageId;
  value: string;
}

type Finder = (text: string, options: ResolvedOptions) => string | undefined;

const findColor: Finder = (text, options) => {
  if (isExplanation(text)) return undefined;
  const searched = stripTokenColors(stripReferences(text)).replace(LOCAL_REFERENCE, ' ');
  return findLiteralColors(searched).find((color) => !options.allowed.has(normalizeValue(color)));
};

const findBreakpoint: Finder = (text) => BREAKPOINT.exec(text)?.[1];

const findSize: Finder = (text, options) =>
  describesMeasure(text) || MEDIA_QUERY.test(text)
    ? undefined
    : findLiteralSize(stripDimensions(text), options);

const findDuration: Finder = (text) => (describesMeasure(text) ? undefined : FIXED_DURATION.exec(text)?.[0]);

const FINDERS = [
  { category: Category.Color, messageId: MessageId.Color, find: findColor },
  { category: Category.Breakpoint, messageId: MessageId.Breakpoint, find: findBreakpoint },
  { category: Category.Size, messageId: MessageId.Size, find: findSize },
  { category: Category.Duration, messageId: MessageId.Duration, find: findDuration },
];

/** Colours, sizes, durations and breakpoints all have one of these. */
const DESIGN_HINT = /[#(\d]/;

export function findDesignValues(text: string, options = resolveOptions()): DesignValue[] {
  if (!DESIGN_HINT.test(text)) return [];
  const found: DesignValue[] = [];
  const spaced = text.replace(BRACKETED, (group) => group.replaceAll('_', ' '));
  const searched = stripAllowedBreakpoints(spaced, options.breakpoints);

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

/** Drops the values already in `known`, and repeated ones. */
export function excludeKnown(found: DesignValue[], known: DesignValue[]): DesignValue[] {
  const seen = new Set(known.map(({ value }) => value));
  return found.filter(({ value }) => {
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}
