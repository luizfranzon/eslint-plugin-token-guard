import type { CodePattern } from '../constants/scss.js';

/** The index of the parenthesis that closes the one before `start`, or -1. */
export function findClose(text: string, start: number): number {
  let depth = 1;
  let quote = '';
  for (let index = start; index < text.length; index += 1) {
    const character = text[index] ?? '';
    if (quote) {
      if (character === '\\') index += 1;
      else if (character === quote) quote = '';
    } else if (character === '"' || character === "'") quote = character;
    else if (character === '(') depth += 1;
    else if (character === ')') depth -= 1;
    if (depth === 0) return index;
  }
  return -1;
}

/** Splits at the separators that are not inside parentheses or strings. */
export function splitArguments(text: string, separator = ','): string[] {
  const parts: string[] = [];
  let start = 0;
  let depth = 0;
  for (const { 0: symbol, index } of text.matchAll(/"[^"]*"|'[^']*'|[(),;:]/g)) {
    if (symbol === '(') depth += 1;
    if (symbol === ')') depth -= 1;
    if (symbol !== separator || depth > 0) continue;
    parts.push(text.slice(start, index));
    start = index + 1;
  }
  return [...parts, text.slice(start)];
}

const TEXT_START = /^(?:["']|url\()/i;

/** Replaces matches outside strings and addresses, which may hold a `+` of their own. */
export function replaceCode(
  text: string,
  { pattern, skipping }: CodePattern,
  replacement: string | ((match: string, ...groups: string[]) => string),
): string {
  return text.replace(skipping, (match: string, ...groups: string[]) => {
    if (TEXT_START.test(match)) return match;
    return typeof replacement === 'string'
      ? match.replace(pattern, replacement)
      : replacement(match, ...groups);
  });
}

/** The name of a mixin or a function, before its arguments. */
export function readName(params: string): string {
  return /^\s*([\w.-]+)/.exec(params)?.[1] ?? '';
}

/** The arguments between the first parentheses. */
export function readList(params: string): string[] {
  const open = params.indexOf('(');
  if (open < 0) return [];
  const end = findClose(params, open + 1);
  return splitArguments(params.slice(open + 1, end < 0 ? undefined : end));
}

/** Drops the arguments of every call, so that only what stands beside them is left. */
export function stripCalls(text: string): string {
  const pattern = /\w-?\(/g;
  const pieces: string[] = [];
  let position = 0;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    // the sign in `$a-(…)` belongs to the call, the one in `-(…)` does not
    const start = match.index + match[0].length;
    const end = findClose(text, start);
    if (end < 0) break;
    pieces.push(text.slice(position, start - 1));
    position = end + 1;
    pattern.lastIndex = position;
  }
  return pieces.join('') + text.slice(position);
}
