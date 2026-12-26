import { readFileSync, statSync } from 'node:fs';
import { TOKEN_DECLARATION } from '../constants/patterns.js';
import { normalizeValue } from '../utils/text.js';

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

  const source = readFileSync(path, 'utf8');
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

  for (const [, name = '', value = ''] of code.matchAll(TOKEN_DECLARATION)) {
    const key = normalizeValue(value);
    const names = index.get(key);
    if (names) names.push(name);
    else index.set(key, [name]);
  }
  return index;
}

export const loadTokenIndex = cacheBySource(indexTokens);

export function suggestToken(index: TokenIndex, value: string): string {
  const key = normalizeValue(value);
  const names = index.get(key);
  if (!names) return '';

  const shown = names.slice(0, MAX_SUGGESTIONS);
  const references = shown.map((name) => `var(${name})`);
  return ` Tokens with this value: ${references.join(', ')}.`;
}
