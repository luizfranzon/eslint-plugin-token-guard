import { CSS_VARIABLE_PREFIX } from '../constants/defaults.js';
import { Category, CssProperty, MessageId } from '../constants/enums.js';
import {
  ARBITRARY_PROPERTY,
  ARBITRARY_VALUE,
  FONT_WEIGHT_NUMBER,
  PALETTE_CLASS,
} from '../constants/patterns.js';
import { normalizeValue } from '../utils/text.js';
import { stripClassMentions } from './class-mentions.js';
import { checkDeclaration } from './css-values.js';
import type { DesignValue } from './design-values.js';
import type { ResolvedOptions } from './options.js';

/** Utilities whose brackets may hold a colour; the rest only take sizes, found by their unit. */
const FONT_UTILITY = 'font';

function judge(property: string, value: string, options: ResolvedOptions): DesignValue[] {
  // an underscore is how a class name writes a space
  const written = value.replaceAll('_', ' ');
  const declaration = { property, value: written, forcedColors: false, keyframes: false };
  return checkDeclaration(declaration, options);
}

function judgeUtility(name: string, value: string, options: ResolvedOptions): DesignValue[] {
  if (value.startsWith(CSS_VARIABLE_PREFIX)) return [];
  // `text-` and `border-` also take sizes, so the role of a token says nothing here
  if (name !== FONT_UTILITY) {
    const colors = judge(CssProperty.Color, value, options);
    return colors.filter(({ messageId }) => messageId !== MessageId.TokenRole);
  }

  const property = FONT_WEIGHT_NUMBER.test(value) ? 'font-weight' : CssProperty.FontFamily;
  // `font-[family-name:var(--font-body)]` tells Tailwind which property is meant
  const written = value.replace(/^[a-z-]+:/, '');
  const found = judge(property, written, options);
  return found.map((item) => (item.messageId === MessageId.Font ? { ...item, value: written } : item));
}

/** `text-red-500`, unless a token file declares `--color-red-500`, which makes it a colour of the project. */
function findPaletteClasses(text: string, options: ResolvedOptions): DesignValue[] {
  if (!options.check[Category.Palette]) return [];
  const { allowed, isDeclared } = options;
  const foreign = Array.from(stripClassMentions(text).matchAll(PALETTE_CLASS)).filter(
    ([written, color = '']) => {
      const isAllowed = allowed.has(normalizeValue(written)) || allowed.has(normalizeValue(color));
      return !isAllowed && !isDeclared(`--color-${color}`);
    },
  );
  return foreign.map(([value]) => ({ messageId: MessageId.Palette, value }));
}

/** `bg-[tomato]`, `font-[Lobster]` and `[color:tomato]`, the arbitrary values of Tailwind. */
function findArbitraryValues(text: string, options: ResolvedOptions): DesignValue[] {
  if (!text.includes('[')) return [];
  const utilities = Array.from(text.matchAll(ARBITRARY_VALUE), ([, name = '', value = '']) =>
    judgeUtility(name, value, options),
  );
  const properties = Array.from(text.matchAll(ARBITRARY_PROPERTY), ([, property = '', value = '']) =>
    judge(property, value, options),
  );
  return [...utilities, ...properties].flat();
}

/** Design values written as utility classes. */
export function findUtilityValues(text: string, options: ResolvedOptions): DesignValue[] {
  return [...findArbitraryValues(text, options), ...findPaletteClasses(text, options)];
}
