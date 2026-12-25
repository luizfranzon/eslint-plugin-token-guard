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
};

export const DEFAULT_UNITS = ['px', 'rem', 'em', 'pt'];

export const CSS_VARIABLE_PREFIX = '--';
