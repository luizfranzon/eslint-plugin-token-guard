import { dirname, resolve } from 'node:path';
import type { Rule } from 'eslint';
import { Category } from '../constants/enums.js';
import { NAMED_COLORS } from '../constants/named-values.js';
import { COLOR_NAME_HINT, RELATIVE_JSON } from '../constants/patterns.js';
import { normalizeValue } from '../utils/text.js';
import { findDesignValues } from './design-values.js';
import type { ResolvedOptions } from './options.js';
import { isProductName } from './named-checks.js';
import { resolveTokenFiles } from './settings.js';
import { readCached } from './token-index.js';

function parseJson(source: string): unknown {
  try {
    return JSON.parse(source);
  } catch {
    return undefined;
  }
}

function judgeText(text: string, path: string, options: ResolvedOptions): string | undefined {
  const normalized = normalizeValue(text);
  if (options.allowed.has(normalized)) return undefined;

  const [found] = findDesignValues(text, options);
  if (found) return found.value;

  const key = path.split('.').at(-1) ?? '';
  if (isProductName(key, text)) return undefined;
  const isNamed = COLOR_NAME_HINT.test(path) && NAMED_COLORS.has(normalized);
  return options.check[Category.Color] && isNamed ? text : undefined;
}

/** The first design value among the strings of a parsed JSON document. */
function search(data: unknown, path: string, options: ResolvedOptions): string | undefined {
  if (typeof data === 'string') return judgeText(data, path, options);
  if (typeof data !== 'object' || data === null) return undefined;

  for (const [key, child] of Object.entries(data)) {
    const found = search(child, `${path}.${key}`, options);
    if (found !== undefined) return found;
  }
  return undefined;
}

/** A design value inside a JSON file imported by a relative path, unless it is a token file. */
export function findImportedValue(
  context: Rule.RuleContext,
  source: unknown,
  options: ResolvedOptions,
): string | undefined {
  if (typeof source !== 'string' || !RELATIVE_JSON.test(source)) return undefined;

  const file = resolve(context.cwd, context.filename);
  const path = resolve(dirname(file), source);
  if (resolveTokenFiles(context).includes(path)) return undefined;

  const data = parseJson(readCached(path));
  const found = search(data, '', options);
  return found === undefined ? undefined : `${found} from ${source}`;
}
