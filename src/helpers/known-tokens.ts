import { VARIABLE_BINDING } from '../constants/angular.js';
import {
  BUILT_DECLARATION,
  CSS_COMMENT,
  DEFINE_VARS,
  FUNCTION_PARAMETERS,
  STYLE_ELEMENT,
  VARIABLE_DECLARATION,
  VARIABLE_NAME,
  VARIABLE_REGISTRATION,
  VARIABLE_USE,
} from '../constants/patterns.js';
import { stripQuotes } from '../utils/text.js';
import { cacheBySource } from './token-index.js';

export interface KnownTokens {
  /** From the token files, shared by every linted file. */
  declared: ReadonlySet<string>;
  /** From the linted file and the settings. */
  local: ReadonlySet<string>;
  /** From names ending in `*` in the settings, and names that Sass builds. */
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

export interface SourceFile {
  text: string;
  getAllComments?: () => Array<{ range?: [number, number] }>;
  parserServices?: { isCss?: boolean };
}

const blank = (text: string) => ' '.repeat(text.length);

/** The code without comments: a token named in a comment is not declared. */
function stripComments(file: SourceFile): string {
  const comments = file.getAllComments?.() ?? [];
  const pieces: string[] = [];
  let position = 0;
  for (const { range } of comments) {
    const [start, end] = range ?? [0, 0];
    if (start < position || end <= start) continue;
    pieces.push(file.text.slice(position, start), blank(file.text.slice(start, end)));
    position = end;
  }
  const code = pieces.join('') + file.text.slice(position);
  // a script may hold `/*` in a string, so there only its own comments and those of `<style>` count
  if (!file.getAllComments || file.parserServices?.isCss) return code.replace(CSS_COMMENT, blank);
  return code.replace(STYLE_ELEMENT, (element) => element.replace(CSS_COMMENT, blank));
}

const loadDeclared = cacheBySource((source) => {
  const code = source.replace(CSS_COMMENT, blank);
  return {
    declared: new Set(namesIn(code, VARIABLE_DECLARATION)) as ReadonlySet<string>,
    built: namesIn(code, BUILT_DECLARATION),
  };
});

/** Whether one of the token files declares the custom property. */
export function isDeclaredIn(paths: string[], name: string): boolean {
  return loadDeclared(paths).declared.has(name);
}

/** What the other files of a component declare: its template sets the variables its stylesheet reads. */
const loadSiblings = cacheBySource((source) => [
  ...namesIn(source, VARIABLE_DECLARATION),
  ...namesIn(source, VARIABLE_BINDING),
  ...namesIn(source, VARIABLE_REGISTRATION),
]);

/** Undefined when the token files declare no custom property: then nothing can be called unknown. */
export function loadKnownTokens(
  paths: string[],
  file: SourceFile,
  external: string[],
  siblings: string[] = [],
): KnownTokens | undefined {
  const { declared, built } = loadDeclared(paths);
  if (declared.size === 0) return undefined;

  const code = stripComments(file);
  const parameters = namesIn(code, FUNCTION_PARAMETERS).join(' ');
  const local = [
    ...namesIn(code, VARIABLE_DECLARATION),
    ...namesIn(code, VARIABLE_BINDING),
    ...namesIn(code, VARIABLE_REGISTRATION),
    ...namesIn(parameters, VARIABLE_NAME),
  ];
  const exact = external.filter((name) => !name.endsWith(WILDCARD));
  const wildcards = external.filter((name) => name.endsWith(WILDCARD));
  return {
    declared,
    local: new Set([...local, ...definedVars(code), ...exact, ...loadSiblings(siblings)]),
    prefixes: [
      ...wildcards.map((name) => name.slice(0, -WILDCARD.length)),
      ...built,
      ...namesIn(code, BUILT_DECLARATION),
    ],
  };
}

/** Whether a text can name a token at all, asked before the token files are read. */
export function mayUseToken(text: string): boolean {
  return text.includes('--');
}

export function findUnknownTokens(text: string, known: KnownTokens): TokenUse[] {
  if (!mayUseToken(text)) return [];
  // blanked rather than removed, so offsets still point into the original text
  const code = text.replace(CSS_COMMENT, (comment) => ' '.repeat(comment.length));
  const uses = Array.from(code.matchAll(VARIABLE_USE), (match) => {
    const start = match.index;
    return { name: match[1] ?? '', start, end: start + match[0].length };
  });
  return uses.filter(({ name }) => {
    const isExternal = known.prefixes.some((prefix) => name.startsWith(prefix));
    return !isExternal && !known.declared.has(name) && !known.local.has(name);
  });
}
