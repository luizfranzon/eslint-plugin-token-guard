/* The at-rules that only Sass has, reduced to the values they write. */
import type { AtRule, ChildNode } from 'postcss';
import { FONT_VARIABLE } from '../constants/css.js';
import { CssProperty, SassRuleName } from '../constants/enums.js';
import { NAMED_COLORS } from '../constants/named-values.js';
import { COLOR_NAME_HINT } from '../constants/patterns.js';
import {
  BREAKPOINT_NAME,
  NAME_LIST,
  NAME_MIXIN,
  PAINT_NAME,
  QUERY_MIXIN,
  UNIT_CONVERTER,
  VARIANT_NAME,
} from '../constants/scss.js';
import { isFontFamilyFor, isVariantName } from './named-checks.js';
import type { SassScope } from './sass-scope.js';
import { readList, readName } from './sass-syntax.js';

export interface SassArgument {
  /** The name of the argument as a custom property. */
  property: string;
  value: string;
  /** The width of a media query. */
  isBreakpoint: boolean;
}

const UNNAMED = '--_';
/** Paints nothing, so `red` in a list of names is not taken for a colour. */
const PLAIN_PROPERTY = 'x';

/** `red`, or `red, green, blue`: words that may be names as well as colours. */
function isListOfNames(name: string, value: string): boolean {
  if (!NAME_LIST.test(value)) return false;
  const words = value.match(/[a-z][\w-]*/gi) ?? [];
  if (words.length > 1) return VARIANT_NAME.test(name);
  return VARIANT_NAME.test(name) && !COLOR_NAME_HINT.test(name) && isVariantName(value);
}

/** The property to judge a Sass variable by: one that holds names has no colours. */
export function getVariableProperty(property: string, value: string): string {
  return isListOfNames(property.slice(2), value) ? PLAIN_PROPERTY : property;
}

function findFunctionName(node: ChildNode): string | undefined {
  let current: ChildNode['parent'] | ChildNode = node;
  while (current && current.type !== 'root') {
    if (current.type === 'atrule' && (current as AtRule).name === SassRuleName.Function) {
      return readName((current as AtRule).params);
    }
    current = current.parent as ChildNode['parent'];
  }
  return undefined;
}

export interface SassPlace {
  /** The function the node is written in. */
  functionName: string | undefined;
  /** `rem()` and the like turn one unit into another, so their own code has to name them. */
  isConverter: boolean;
}

export function locateInSass(node: ChildNode): SassPlace {
  const functionName = findFunctionName(node);
  return { functionName, isConverter: UNIT_CONVERTER.test(functionName ?? '') };
}

/** The property an argument is judged by, given the mixin that takes it. */
function getProperty(mixin: string, parameter: string | undefined, value: string, isNamed: boolean): string {
  const word = value.trim();
  if (mixin === CssProperty.FontWeight && /^[1-9]\d\d$/.test(word)) return mixin;

  const property = parameter ? `--${parameter}` : UNNAMED;
  if (NAMED_COLORS.has(word.toLowerCase())) {
    const says = parameter ?? mixin;
    // `badge(red)` picks a variant; `text-color(red)` paints
    const mayBeVariant = isNamed ? VARIANT_NAME.test(says) : !PAINT_NAME.test(says);
    const isName = NAME_MIXIN.test(mixin) || (isVariantName(word) && mayBeVariant);
    return isName ? PLAIN_PROPERTY : property;
  }
  // `$font: body` may name a style of the project
  const isStyleName = FONT_VARIABLE.test(property) && /^[\w-]+$/.test(word);
  return isStyleName && !isFontFamilyFor('font', word) ? PLAIN_PROPERTY : property;
}

function toArgument(text: string, mixin: string, parameter?: string): SassArgument & { isNamed: boolean } {
  const [, name, given] = /^\s*\$([\w-]+)\s*:([\s\S]*)$/.exec(text) ?? [];
  const value = given ?? text;
  const known = name ?? parameter;
  return {
    property: getProperty(mixin, known, value, name !== undefined),
    value,
    isBreakpoint: QUERY_MIXIN.test(mixin) || BREAKPOINT_NAME.test(known ?? ''),
    isNamed: name !== undefined,
  };
}

/** What `with (…)` sets in a module, where a name is always given. */
const toSetting = (text: string) => toArgument(text, '');

export function readSassArguments({ name, params }: AtRule, { mixins }: SassScope): SassArgument[] {
  const called = readName(params);
  const mixin = called.split('.').at(-1) ?? '';
  switch (name) {
    case SassRuleName.Include: {
      const parameters = mixins.get(called) ?? [];
      const written = params.replace(/\susing\s*\([\s\S]*$/, '');
      return readList(written).map((text, index) => toArgument(text, mixin, parameters[index]));
    }
    case SassRuleName.Content:
      return readList(params).map((text) => toArgument(text, ''));
    case SassRuleName.Mixin:
    case SassRuleName.Function: {
      const parameters = readList(params).map((text) => toArgument(text, mixin));
      return parameters.filter(({ isNamed }) => isNamed);
    }
    case SassRuleName.Use:
    case SassRuleName.Forward: {
      const [, settings = ''] = /\swith\s*(\([\s\S]*)$/.exec(params) ?? [];
      return readList(settings).map(toSetting);
    }
    case SassRuleName.Return:
      return [{ property: UNNAMED, value: params, isBreakpoint: false }];
    case SassRuleName.Each: {
      const [, variables = '', list = ''] = /^([\s\S]*?)\sin\s+([\s\S]*)$/.exec(params) ?? [];
      const isMap = /^\s*\([^()]*:/.test(list);
      const names = variables.split(',').map((variable) => variable.trim().slice(1));
      const isBreakpoint = names.some((variable) => BREAKPOINT_NAME.test(variable));
      return [{ property: isMap ? UNNAMED : PLAIN_PROPERTY, value: list, isBreakpoint }];
    }
    default:
      return [];
  }
}
