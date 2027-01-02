import { NAMED_COLORS } from '../constants/named-values.js';
import {
  CODE_SYNTAX,
  CSS_KEYWORD,
  CSS_SYNTAX,
  FILE_PATH,
  LONG_REFERENCE,
  NUMERIC_REFERENCE,
  OBJECT_DIMENSIONS,
  PARENTHESIZED_REFERENCE,
  PROSE_REFERENCE,
  SENTENCE_START,
} from '../constants/patterns.js';

function isStyleWord(word: string): boolean {
  return CSS_KEYWORD.test(word) || NAMED_COLORS.has(word.toLowerCase());
}

/** `Monitor 27in` opens like a sentence; `Solid 13px` is still CSS, which ignores case. */
function isSentence(text: string): boolean {
  const [, first] = SENTENCE_START.exec(text) ?? [];
  return first !== undefined && !isStyleWord(first) && !CSS_SYNTAX.test(text);
}

/** How many words that CSS does not know make a sentence, which a capital letter already announces. */
const SENTENCE_WORDS = 4;

/** `Please verify it is a hex color (ex. #ffffff)`: text for people that talks about a value. */
export function isExplanation(text: string): boolean {
  if (CODE_SYNTAX.test(text)) return false;
  const words = text.match(/(?<![\w#./-])[a-zà-ÿ]{2,}(?![\w(/-])/gi) ?? [];
  const needed = /^[^a-zà-ÿ]*[A-ZÀ-Þ]/.test(text) ? SENTENCE_WORDS - 1 : SENTENCE_WORDS;
  return words.filter((word) => !isStyleWord(word)).length >= needed;
}

/** Text whose measurements describe something other than the layout. */
export function describesMeasure(text: string): boolean {
  return isSentence(text) || FILE_PATH.test(text);
}

/** Removes `30cm x 20cm`, the size of an object. */
export function stripDimensions(text: string): string {
  return text.replace(OBJECT_DIMENSIONS, ' ');
}

/** Removes `Order #1234`, `(#123)` and the like: numbers of things, not colours. */
export function stripReferences(text: string): string {
  if (!text.includes('#')) return text;
  return text
    .replace(PROSE_REFERENCE, '')
    .replace(NUMERIC_REFERENCE, '')
    .replace(PARENTHESIZED_REFERENCE, '')
    .replace(LONG_REFERENCE, (reference: string, word: string) => (isStyleWord(word) ? reference : ''));
}
