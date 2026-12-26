import {
  CSS_COMMENT,
  DEFINE_VARS,
  VARIABLE_DECLARATION,
  VARIABLE_REGISTRATION,
  VARIABLE_USE,
} from '../constants/patterns.js';
import { stripQuotes } from '../utils/text.js';
import { readCached } from './token-index.js';

export interface KnownTokens {
  names: Set<string>;
  /** Names ending in `*` in the settings. */
  prefixes: string[];
}

export interface TokenUse {
  name: string;
  start: number;
  end: number;
}

const WILDCARD = '*';

function namesIn(text: string, pattern: RegExp): string[] {
  const matches = Array.from(text.matchAll(pattern));
  return matches.map((match) => match[1] ?? '');
}

function definedVars(code: string): string[] {
  const blocks = namesIn(code, DEFINE_VARS);
  const entries = blocks.flatMap((block) => block.split(','));
  const keys = entries.map((entry) => entry.split(':')[0] ?? '');
  return keys.map((key) => `--${stripQuotes(key)}`);
}

/** Undefined when the token files declare no custom property: then nothing can be called unknown. */
export function loadKnownTokens(
  paths: string[],
  file: { text: string },
  external: string[],
): KnownTokens | undefined {
  const sources = paths.map(readCached);
  const declared = namesIn(sources.join('\n'), VARIABLE_DECLARATION);
  if (declared.length === 0) return undefined;

  const code = file.text;
  const local = [...namesIn(code, VARIABLE_DECLARATION), ...namesIn(code, VARIABLE_REGISTRATION)];
  const exact = external.filter((name) => !name.endsWith(WILDCARD));
  const wildcards = external.filter((name) => name.endsWith(WILDCARD));
  return {
    names: new Set([...declared, ...local, ...definedVars(code), ...exact]),
    prefixes: wildcards.map((name) => name.slice(0, -WILDCARD.length)),
  };
}

export function findUnknownTokens(text: string, known: KnownTokens): TokenUse[] {
  // blanked rather than removed, so offsets still point into the original text
  const code = text.replace(CSS_COMMENT, (comment) => ' '.repeat(comment.length));
  const uses = Array.from(code.matchAll(VARIABLE_USE), (match) => {
    const start = match.index;
    return { name: match[1] ?? '', start, end: start + match[0].length };
  });
  return uses.filter(({ name }) => {
    const isExternal = known.prefixes.some((prefix) => name.startsWith(prefix));
    return !isExternal && !known.names.has(name);
  });
}
