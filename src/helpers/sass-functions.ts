/* What a call to a function of Sass, CSS or the project says about the value it returns. */
import { ALPHA_STEP } from '../constants/defaults.js';
import {
  ALPHA_FUNCTION,
  ARGUMENT_LABEL,
  BARE_NUMBER,
  COLOR_FACT,
  COLOR_MAKER,
  COLOR_SPACE,
  FUNCTION_CALL,
  LITERAL_ARGUMENT,
  LONE_REFERENCE,
  MAP_READER,
  ROUNDING,
  UNIT_CONVERTER,
  VALUE_FUNCTION,
} from '../constants/scss.js';
import { findClose, splitArguments } from './sass-syntax.js';
import { isTokenExpression } from './token-expressions.js';

/** What was written, by the custom property that stands for it. */
export type SassNames = Map<string, string>;

/** Deeper nesting is not something a person writes. */
const MAX_DEPTH = 20;
const HALF_TURN = 180;

/** A custom property for something that is not one, named after what was written. */
function nameReference(written: string, names: SassNames): string {
  const name = `--_${written.replace(/[^\w-]+/g, '-')}`;
  names.set(name, written);
  return `var(${name})`;
}

/** Holds values the checks have to read. `if()` itself means nothing to them. */
const asValues = (values: string[]) => `if(${values.join(',')})`;

const isInlineMap = (text: string) => /^\s*\(/.test(text);

/** `$hue: 137` and `$red: 255` make a colour of their own; `$alpha: 0.5` is a usual step. */
function judgeChannel(channel: string, value: string): string {
  const amount = Number.parseFloat(value);
  if (/%\s*$/.test(value) || !/^\s*-?[\d.]+(?:deg)?\s*$/.test(value) || amount === 0) return value;
  if (channel === 'alpha')
    return Number((amount * 100).toFixed(3)) % ALPHA_STEP === 0 ? '' : `$alpha: ${amount}`;
  if (channel === 'hue' && amount % HALF_TURN === 0) return '';
  return `$${channel}: ${value.trim()}`;
}

function makeColor(name: string, args: string[]): string {
  const judged = args.map((argument, index) => {
    const [, channel, named] = ARGUMENT_LABEL.exec(argument) ?? [];
    if (channel !== undefined) return judgeChannel(channel, named ?? '');
    if (index === 1 && ALPHA_FUNCTION.test(name)) return judgeChannel('alpha', argument);
    if (index === 1 && name === 'adjust-hue') return judgeChannel('hue', argument);
    return argument;
  });
  // `$lightness: -7%` is as odd a step as `7%`
  return `color-mix(${judged.join(',').replace(/(?<![\w-])-(?=[\d.])/g, '')})`;
}

/** The old form takes a condition and two values, the new one `condition: value` separated by `;`. */
function readChoices(inner: string): string[] {
  const branches = splitArguments(inner, ';');
  if (branches.length === 1 && splitArguments(inner).length > 1) {
    return splitArguments(inner).slice(1).map(stripLabel);
  }
  return branches.map((branch) => {
    const [, ...value] = splitArguments(branch, ':');
    return value.join(':');
  });
}

function stripLabel(text: string): string {
  return ARGUMENT_LABEL.exec(text)?.[2] ?? text;
}

const isToken = (text: string) => LONE_REFERENCE.test(text) || isTokenExpression(text);

/** The values a function of `sass:list` or `sass:map` puts into what it returns. */
function readCollection(name: string, args: string[]): string[] | undefined {
  const [first = ''] = args;
  if (MAP_READER.test(name)) return isInlineMap(first) ? [first] : [];
  switch (name) {
    case 'list.nth':
      return first.includes('var(') && !isInlineMap(first) ? [] : [first];
    case 'map.set':
    case 'list.set-nth':
      return [args.at(-1) ?? ''];
    case 'map.merge':
    case 'map.deep-merge':
      return args.filter((argument) => argument.includes('('));
    case 'list.append':
    case 'list.join':
    case 'list.zip':
    case 'list.slash':
      return args.filter((argument) => !LONE_REFERENCE.test(argument));
    default:
      return undefined;
  }
}

function rewriteCall(name: string, args: string, names: SassNames, depth: number): string {
  if (name === 'var' || name === 'url') return `${name}(${args})`;
  const reference = () => nameReference(`${name}(${args})`, names);
  // these tell something about a colour, which is not one
  if (COLOR_FACT.test(name)) return reference();

  const number = UNIT_CONVERTER.test(name.split('.').at(-1) ?? '') ? BARE_NUMBER.exec(args)?.[1] : undefined;
  if (number !== undefined) return `${number}px`;

  const inner = rewriteCalls(args, names, depth + 1);
  if (name === 'if') {
    const choices = readChoices(inner);
    return choices.length > 0 && choices.every(isToken) ? (choices[0] ?? '') : asValues(choices);
  }

  const parts = splitArguments(inner);
  // the filters `invert()` and `saturate()` take one amount, the Sass functions a colour before it
  const isFilter = /^(?:invert|saturate|grayscale)$/.test(name) && parts.length < 2;
  if (!isFilter && COLOR_MAKER.test(name)) return makeColor(name, parts);

  const values = parts.map(stripLabel);
  const kept = readCollection(name, values);
  if (kept) return kept.length > 0 ? asValues(kept) : reference();
  if (name === 'color.hwb') return `hwb(${values.join(',')})`;
  if (name === 'color.to-space' || name === 'color.to-gamut') return asValues(values.slice(0, 1));
  if (name === 'math.div') return `(${values.join(' / ')})`;
  if (/^math\.(?:min|max|clamp)$/.test(name)) return `${name.slice(5)}(${values.join(',')})`;
  // the CSS `round()` takes a strategy and a step too
  if (ROUNDING.test(name) && values.length < 2) return `calc(${values[0] ?? ''})`;

  const isValue = VALUE_FUNCTION.test(name) || (name.toLowerCase() === 'color' && COLOR_SPACE.test(args));
  if (isValue || values.some(isInlineMap) || LITERAL_ARGUMENT.test(inner))
    return `${name}(${values.join(',')})`;
  return reference();
}

export function rewriteCalls(text: string, names: SassNames, depth = 0): string {
  if (depth > MAX_DEPTH || !text.includes('(')) return text;

  const pieces: string[] = [];
  const pattern = new RegExp(FUNCTION_CALL);
  let position = 0;
  for (let match = pattern.exec(text); match; match = pattern.exec(text)) {
    const [written, name] = match;
    if (name === undefined) continue;
    const start = match.index + written.length;
    const end = findClose(text, start);
    // without its end no later call can be read either
    if (end < 0) break;
    pieces.push(text.slice(position, match.index), rewriteCall(name, text.slice(start, end), names, depth));
    position = end + 1;
    pattern.lastIndex = position;
  }
  return pieces.join('') + text.slice(position);
}
