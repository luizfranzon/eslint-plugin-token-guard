import { Category } from './enums.js';

export const DEFAULT_CATEGORIES: Record<Category, boolean> = {
  [Category.Color]: true,
  [Category.Size]: true,
  [Category.Font]: true,
  [Category.Shadow]: false,
  [Category.ZIndex]: false,
  [Category.Duration]: false,
  [Category.Breakpoint]: false,
  [Category.TokenMath]: false,
  [Category.Effects]: false,
  [Category.TokenRole]: true,
  [Category.UnknownToken]: true,
  [Category.Palette]: false,
};

export const DEFAULT_UNITS = [
  'px',
  'rem',
  'em',
  'pt',
  'pc',
  'cm',
  'mm',
  'in',
  'Q',
  'ch',
  'ex',
  'cap',
  'ic',
  'rch',
  'rex',
  'rcap',
  'ric',
];

/** Percentages of a mix or a transparency that count as a usual step. */
export const ALPHA_STEP = 5;

export const CSS_VARIABLE_PREFIX = '--';
