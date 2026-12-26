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

function indexTokens(source: string): TokenIndex {
  const index: TokenIndex = new Map();
  const code = source.replace(/\/\*[\s\S]*?\*\//g, '');

  for (const [, name = '', value = ''] of code.matchAll(TOKEN_DECLARATION)) {
    const key = normalizeValue(value);
    const names = index.get(key) ?? [];
    index.set(key, [...names, name]);
  }
  return index;
}

export function loadTokenIndex(paths: string[]): TokenIndex {
  const sources = paths.map(readCached);
  const source = sources.join('\n');
  return indexTokens(source);
}

export function suggestToken(index: TokenIndex, value: string): string {
  const key = normalizeValue(value);
  const names = index.get(key);
  if (!names) return '';

  const shown = names.slice(0, MAX_SUGGESTIONS);
  const references = shown.map((name) => `var(${name})`);
  return ` Tokens with this value: ${references.join(', ')}.`;
}
