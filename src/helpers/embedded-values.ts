import { Category, MessageId } from '../constants/enums.js';
import { LITERAL_VALUE_MESSAGES } from '../constants/messages.js';
import { NAMED_COLORS } from '../constants/named-values.js';
import { CSS_SNIPPET, MARKUP_TAG, PAINT_ATTRIBUTE } from '../constants/patterns.js';
import { normalizeValue } from '../utils/text.js';
import { findCssValues } from './css-source.js';
import { findDesignValues, type DesignValue } from './design-values.js';
import type { ResolvedOptions } from './options.js';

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
  const tags = text.match(MARKUP_TAG) ?? [];
  const attributes = tags.flatMap((tag) => Array.from(tag.matchAll(PAINT_ATTRIBUTE)));
  const found = attributes.map(([, name = '', value = '']) => judgeAttribute(name, value, options));
  return found.filter((value) => value !== undefined);
}

/** `'a{color:tomato}'`: CSS handed to a stylesheet as a string. */
function findInStylesheet(text: string, options: ResolvedOptions): DesignValue[] {
  if (!CSS_SNIPPET.test(text)) return [];

  const reported = findDesignValues(text, options).map(({ value }) => value);
  const findings = findCssValues(text, options);
  return findings.filter(
    ({ messageId, value }) => Object.hasOwn(LITERAL_VALUE_MESSAGES, messageId) && !reported.includes(value),
  );
}

export function findEmbeddedValues(text: string, options: ResolvedOptions): DesignValue[] {
  return [...findInMarkup(text, options), ...findInStylesheet(text, options)];
}
