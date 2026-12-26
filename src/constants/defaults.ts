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
};

export const DEFAULT_UNITS = ['px', 'rem', 'em', 'pt', 'pc', 'cm', 'mm', 'in', 'Q', 'ch', 'ex'];

export const CSS_VARIABLE_PREFIX = '--';
