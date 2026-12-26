import { normalizeValue } from '../utils/text.js';
import type { ResolvedOptions } from './options.js';

/** The first size that is neither zero nor allowed. */
export function findLiteralSize(text: string, options: ResolvedOptions): string | undefined {
  const { sizePatterns, allowed } = options;
  if (!sizePatterns) return undefined;

  const matches = text.match(sizePatterns.every) ?? [];
  const sizes = matches.filter((match) => Number.parseFloat(match) !== 0);
  const literal = sizes.find((size) => !allowed.has(normalizeValue(size)));
  if (literal !== undefined || sizes.length === 0) return literal;
  return sizePatterns.scaled.exec(text)?.[0];
}
