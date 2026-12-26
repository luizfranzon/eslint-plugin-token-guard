/*
 * Sass values are rewritten as the CSS they stand for, so the checks written for CSS judge them too:
 * `$space * 2` becomes `calc(var(--space) * 2)`, and `#{'tom' + 'ato'}` becomes `tomato`.
 */
import { CssProperty } from '../constants/enums.js';
import {
  ADDED_UNIT,
  ARITHMETIC,
  BUILT_PROPERTY,
  BUILT_URL,
  CALL_NAME,
  COMPARISON,
  INTERPOLATION,
  MAP_KEY,
  OPAQUE_SCSS,
  QUOTED_TEXT,
  SASS_VARIABLE,
} from '../constants/scss.js';
import { rewriteCalls, type SassNames } from './sass-functions.js';
import { cleanValue, getFunctionName, type SassScope } from './sass-scope.js';
import { foldStrings, settle } from './sass-strings.js';
import { replaceCode, stripCalls } from './sass-syntax.js';

export interface CssValue {
  value: string;
  /** Puts the Sass names back into a text taken from `value`. */
  restore: (text: string) => string;
}

const TOKEN = /var\((--[\w-]+)\)|--[\w-]+/g;

function outsideOpaque(text: string, change: (text: string) => string): string {
  const pieces = text.split(OPAQUE_SCSS);
  return pieces.map((piece, index) => (index % 2 === 0 ? change(piece) : piece)).join('');
}

/** Variables read by a text that is being built are replaced by the literal they hold. */
function lendLiterals(text: string, { literals }: SassScope, withNumbers: boolean): string {
  return text.replace(SASS_VARIABLE, (use: string, name: string) => {
    const literal = literals.get(name);
    if (literal === undefined) return use;
    return withNumbers || QUOTED_TEXT.test(literal) ? literal : use;
  });
}

/** Joined to a text, or cut out of one. A number only matters when a unit is put after it. */
function lendToText(text: string, scope: SassScope): string {
  if (!/\+|string\./.test(text)) return text;
  const lent = lendLiterals(text, scope, true);
  return replaceCode(lent, ADDED_UNIT, '') === lent ? lendLiterals(text, scope, false) : lent;
}

function nameVariables(text: string, names: SassNames): string {
  return text.replace(SASS_VARIABLE, (use: string, name: string) => {
    names.set(`--${name}`, use);
    return `var(--${name})`;
  });
}

/** What `#{…}` writes. A lone variable keeps its limits, so `#{$n}px` is not read as `$npx`. */
function interpolate(content: string, scope: SassScope, names: SassNames): string {
  const text = foldStrings(lendLiterals(content, scope, true)).trim();
  const quoted = QUOTED_TEXT.exec(text)?.[2];
  if (quoted !== undefined) return quoted;
  const isPlain = /^[\w.%#-]*$/.test(text);
  return isPlain ? text : nameVariables(text, names);
}

function restoreNames(text: string, names: SassNames): string {
  if (names.size === 0) return text;
  return text.replace(TOKEN, (use: string, name: string | undefined) => {
    const written = names.get(name ?? use);
    // a built custom property is still read through `var()`
    return name !== undefined && written?.startsWith('--') ? `var(${written})` : (written ?? use);
  });
}

function isArithmetic(property: string, value: string): boolean {
  // in the `font` shorthand a slash separates the size from the line height
  if (property === CssProperty.Font || !value.includes('var(') || value.includes('url(')) return false;
  return ARITHMETIC.test(stripCalls(value));
}

export function toCssValue(property: string, written: string, scope: SassScope): CssValue {
  const names: SassNames = new Map();
  const nameProperty = (name: string) => {
    const plain = name.replace(/[^\w-]+/g, '_');
    names.set(plain, name);
    return plain;
  };
  const fill = (text: string) =>
    text.replace(INTERPOLATION, (_all, content: string) => interpolate(content, scope, names));

  const clean = cleanValue(written).replace(CALL_NAME, (name) => getFunctionName(name, scope));
  const lent = lendToText(replaceCode(clean, COMPARISON, ' '), scope);
  const filled = settle(lent.replace(BUILT_URL, 'url()').replace(BUILT_PROPERTY, nameProperty), fill);
  const named = outsideOpaque(foldStrings(filled), (text) =>
    nameVariables(text.replace(MAP_KEY, '$1'), names),
  );
  const value = rewriteCalls(named, names);
  return {
    value: isArithmetic(property, value) ? `calc(${value.trim()})` : value,
    restore: (text) => restoreNames(text, names),
  };
}

/** `$gap` is judged as `--gap`, and `border-#{$side}` as a border. */
export function toCssProperty(written: string, scope: SassScope): string {
  if (written.startsWith('$')) return `--${written.slice(1)}`;
  const module = /^[\w-]+\.\$([\w-]+)$/.exec(written)?.[1];
  if (module !== undefined) return `--${module}`;
  if (!written.includes('#{')) return written;

  const filled = written.replace(INTERPOLATION, (_all, content: string) => {
    const calls = content.replace(CALL_NAME, (name) => getFunctionName(name, scope));
    const text = foldStrings(lendLiterals(calls, scope, true)).trim();
    return QUOTED_TEXT.exec(text)?.[2] ?? (/^[\w-]*$/.test(text) ? text : 'x');
  });
  // nothing says which property it is, so any value may paint
  return /^\s*#\{[^{}]*\}\s*$/.test(written) && filled === 'x' ? '--x' : filled;
}
