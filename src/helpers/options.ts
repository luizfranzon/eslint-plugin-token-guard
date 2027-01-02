import { DEFAULT_CATEGORIES, DEFAULT_UNITS } from '../constants/defaults.js';
import { IgnoredName } from '../constants/enums.js';
import type { CustomMessages, LiteralValueOptions, PluginSettings } from '../types/options.js';
import { escapeRegExp, normalizeValue } from '../utils/text.js';

interface SizePatterns {
  first: RegExp;
  every: RegExp;
  /** `calc(1px * 13)`: an allowed size multiplied into another one. */
  scaled: RegExp;
}

export interface ResolvedOptions {
  check: typeof DEFAULT_CATEGORIES;
  sizePatterns: SizePatterns | undefined;
  allowed: Set<string>;
  breakpoints: Set<string>;
  ignored: Set<string>;
  colorProps: Set<string>;
  messages: CustomMessages;
  /** Whether a token file declares the custom property. */
  isDeclared: (name: string) => boolean;
}

const FACTOR = '\\d*\\.?\\d+';

/** The options are read again for every file, but the units seldom change. */
const SIZE_PATTERNS = new Map<string, SizePatterns>();

function getSizePatterns(units: string[]): SizePatterns | undefined {
  if (units.length === 0) return undefined;
  const escaped = units.map(escapeRegExp);
  const alternatives = escaped.join('|');
  const known = SIZE_PATTERNS.get(alternatives);
  if (known) return known;

  const size = `(?<![\\w.-])-?\\d*\\.?\\d+(?:e[+-]?\\d+)?(?:${alternatives})(?![\\w-])`;
  const scaled = `${size}\\s*\\*\\s*${FACTOR}|(?<![\\w.-])${FACTOR}\\s*\\*\\s*${size}`;
  const patterns = {
    first: new RegExp(size, 'i'),
    every: new RegExp(size, 'gi'),
    scaled: new RegExp(scaled, 'i'),
  };
  SIZE_PATTERNS.set(alternatives, patterns);
  return patterns;
}

export function resolveOptions(
  options: LiteralValueOptions = {},
  settings: PluginSettings = {},
  isDeclared: ResolvedOptions['isDeclared'] = () => false,
): ResolvedOptions {
  const { check, units = DEFAULT_UNITS, allowValues = [], ignoreAttributes = [] } = options;
  const allowed = allowValues.map(normalizeValue);
  const breakpoints = (settings.breakpoints ?? []).map(normalizeValue);
  const defaultIgnored: string[] = Object.values(IgnoredName);

  return {
    check: { ...DEFAULT_CATEGORIES, ...check },
    sizePatterns: getSizePatterns(units),
    allowed: new Set(allowed),
    breakpoints: new Set(breakpoints),
    ignored: new Set([...defaultIgnored, ...ignoreAttributes]),
    colorProps: new Set(options.colorProps),
    messages: options.messages ?? {},
    isDeclared,
  };
}
