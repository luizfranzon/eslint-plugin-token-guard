import { readFileSync, statSync } from 'node:fs';
import { StyleSyntax } from '../constants/enums.js';
import { SASS_DECLARATION, TOKEN_DECLARATION } from '../constants/patterns.js';
import { SASS_FLAG } from '../constants/scss.js';
import { blankScssComments, normalizeValue } from '../utils/text.js';

/** Token names by the value they hold. */
export type TokenIndex = Map<string, string[]>;

interface CacheEntry {
  modified: number;
  source: string;
}

const MAX_SUGGESTIONS = 3;
const cache = new Map<string, CacheEntry>();

/** A missing file only means no suggestions: linting must not break over a path. */
export function readCached(path: string): string {
  const stats = statSync(path, { throwIfNoEntry: false });
  if (!stats) return '';

  const cached = cache.get(path);
  if (cached?.modified === stats.mtimeMs) return cached.source;

  const text = readFileSync(path, 'utf8');
  const source = path.endsWith('.scss') ? blankScssComments(text) : text;
  cache.set(path, { modified: stats.mtimeMs, source });
  return source;
}

/** Keeps what was worked out from the token files until their text changes. */
export function cacheBySource<Result>(build: (source: string) => Result): (paths: string[]) => Result {
  const results = new Map<string, { source: string; result: Result }>();
  return (paths) => {
    const key = paths.join('\n');
    const source = paths.map(readCached).join('\n');
    const known = results.get(key);
    if (known?.source === source) return known.result;

    const result = build(source);
    results.set(key, { source, result });
    return result;
  };
}

function indexTokens(source: string): TokenIndex {
  const index: TokenIndex = new Map();
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '');

  const declarations = [...code.matchAll(TOKEN_DECLARATION), ...code.matchAll(SASS_DECLARATION)];
  for (const [, name = '', value = ''] of declarations) {
    const key = normalizeValue(value.replace(SASS_FLAG, ''));
    const names = index.get(key);
    if (names) names.push(name);
    else index.set(key, [name]);
  }
  return index;
}

export const loadTokenIndex = cacheBySource(indexTokens);

/** A Sass variable is only offered where Sass can read it. */
export function suggestToken(index: TokenIndex, value: string, syntax = StyleSyntax.Css): string {
  const key = normalizeValue(value);
  const isUsable = (name: string) => syntax === StyleSyntax.Scss || !name.startsWith('$');
  const names = index.get(key)?.filter(isUsable) ?? [];
  if (names.length === 0) return '';

  const shown = names.slice(0, MAX_SUGGESTIONS);
  const references = shown.map((name) => (name.startsWith('$') ? name : `var(${name})`));
  return ` Tokens with this value: ${references.join(', ')}.`;
}
