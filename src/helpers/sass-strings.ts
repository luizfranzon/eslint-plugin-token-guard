/* Texts that Sass puts together from literals: `'tom' + 'ato'`, `string.slice('xtomato', 2)`. */
import {
  ADDED_NAME,
  ADDED_UNIT,
  JOINED_NAMES,
  JOINED_STRINGS,
  QUOTED_TEXT,
  STRING_CALL,
  UNQUOTE,
} from '../constants/scss.js';
import { replaceCode } from './sass-syntax.js';

const MAX_PASSES = 10;

/** Applies `change` until the text stops changing, for what is nested or chained. */
export function settle(text: string, change: (text: string) => string): string {
  let current = text;
  for (let pass = 0; pass < MAX_PASSES; pass += 1) {
    const next = change(current);
    if (next === current) break;
    current = next;
  }
  return current;
}

/** Sass counts from 1, and from -1 at the end. */
function slice(text: string, first: number, last = -1): string {
  const start = first < 0 ? Math.max(text.length + first, 0) : Math.max(first - 1, 0);
  const end = last < 0 ? text.length + last + 1 : last;
  return text.slice(start, end);
}

function insert(text: string, added: string, index: number): string {
  const position = index < 0 ? Math.max(text.length + index + 1, 0) : Math.max(index - 1, 0);
  return text.slice(0, position) + added + text.slice(position);
}

function callStringFunction(written: string, name: string, first: string, rest = ''): string {
  const quoted = QUOTED_TEXT.exec(first)?.[2];
  const text = quoted ?? first;
  const [second = '', third = ''] = rest.split(',').slice(1);
  const put = (result: string) => (quoted === undefined ? result : `"${result}"`);

  switch (name) {
    case 'to-lower-case':
      return put(text.toLowerCase());
    case 'to-upper-case':
      return put(text.toUpperCase());
    case 'quote':
      return `"${text}"`;
    case 'slice':
      return second === '' ? written : put(slice(text, Number(second), third === '' ? -1 : Number(third)));
    case 'insert':
      return put(insert(text, QUOTED_TEXT.exec(second)?.[2] ?? second.trim(), Number(third)));
    default:
      return written;
  }
}

/** Works out what is made only of literals. A name joined to a variable is dropped: it paints nothing. */
export function foldStrings(text: string): string {
  if (!/\+|string\./.test(text)) return text;
  const folded = settle(replaceCode(text, ADDED_UNIT, '$1$3'), (current) => {
    const joined = current
      .replace(STRING_CALL, callStringFunction)
      .replace(UNQUOTE, '$2')
      .replace(
        JOINED_STRINGS,
        (_all, _quote, left: string, _other, right: string | undefined, bare: string | undefined) =>
          `"${left}${right ?? bare ?? ''}"`,
      );
    return replaceCode(joined, JOINED_NAMES, (_all, left, _quote, right, bare) => {
      return `${left}${right ?? bare ?? ''}`;
    });
  });
  return replaceCode(folded, ADDED_NAME, '$1');
}
