import { DEFAULT_CATEGORIES, DEFAULT_UNITS } from '../constants/defaults.js';
import { IgnoredName } from '../constants/enums.js';
import type { CustomMessages, LiteralValueOptions, PluginSettings } from '../types/options.js';
import { escapeRegExp, normalizeValue } from '../utils/text.js';

export interface ResolvedOptions {
  check: typeof DEFAULT_CATEGORIES;
  sizePattern: RegExp | undefined;
  allowed: Set<string>;
  breakpoints: Set<string>;
  ignored: Set<string>;
  colorProps: Set<string>;
  messages: CustomMessages;
}

function buildSizePattern(units: string[]): RegExp | undefined {
  if (units.length === 0) return undefined;
  const escaped = units.map(escapeRegExp);
  const alternatives = escaped.join('|');
  return new RegExp(`(?<![\\w.-])-?\\d*\\.?\\d+(?:e[+-]?\\d+)?(?:${alternatives})(?![\\w-])`, 'i');
}

export function resolveOptions(
  options: LiteralValueOptions = {},
  settings: PluginSettings = {},
): ResolvedOptions {
  const { check, units = DEFAULT_UNITS, allowValues = [], ignoreAttributes = [] } = options;
  const allowed = allowValues.map(normalizeValue);
  const breakpoints = (settings.breakpoints ?? []).map(normalizeValue);
  const defaultIgnored: string[] = Object.values(IgnoredName);

  return {
    check: { ...DEFAULT_CATEGORIES, ...check },
    sizePattern: buildSizePattern(units),
    allowed: new Set(allowed),
    breakpoints: new Set(breakpoints),
    ignored: new Set([...defaultIgnored, ...ignoreAttributes]),
    colorProps: new Set(options.colorProps),
    messages: options.messages ?? {},
  };
}
