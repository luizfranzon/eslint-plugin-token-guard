import type { ESLint, Linter } from 'eslint';
import { cssParser, scssParser } from './parser/css-parser.js';
import { Category, PluginInfo, Preset, RuleId, Severity } from './constants/enums.js';
import type { InlineStyleOptions, LiteralValueOptions, PluginSettings } from './types/options.js';

interface PresetDefinition {
  literal?: LiteralValueOptions;
  inline?: InlineStyleOptions;
  files?: string[];
  /** Rules of the preset; every rule when left out. */
  only?: RuleId[];
  parser?: Linter.Parser;
  settings?: PluginSettings;
}

const categories = Object.values(Category);
const everyCategory = categories.map((category) => [category, true] as const);

const DEFINITIONS: Record<Preset, PresetDefinition> = {
  [Preset.Recommended]: {},
  [Preset.Strict]: { literal: { check: Object.fromEntries(everyCategory) } },
  [Preset.React]: { inline: { allowCssVariables: true } },
  [Preset.Astro]: {
    // `client:media` takes a media query that has no token form
    literal: { ignoreAttributes: ['client:media'] },
    files: ['**/*.{astro,js,jsx,ts,tsx}'],
  },
  [Preset.Angular]: { files: ['**/*.{html,js,ts}'], settings: { inlineTemplates: true } },
  [Preset.Css]: { files: ['**/*.css'], only: [RuleId.NoLiteralCss], parser: cssParser },
  [Preset.Scss]: { files: ['**/*.scss'], only: [RuleId.NoLiteralCss], parser: scssParser },
};

function toEntry(options: object | undefined): Linter.RuleEntry {
  return options ? [Severity.Error, options] : Severity.Error;
}

function buildPreset(plugin: ESLint.Plugin, preset: Preset): Linter.Config[] {
  const { literal, inline, files, parser, settings, only = Object.values(RuleId) } = DEFINITIONS[preset];
  const entries: Record<RuleId, Linter.RuleEntry> = {
    [RuleId.NoLiteralValues]: toEntry(literal),
    [RuleId.NoInlineStyle]: toEntry(inline),
    [RuleId.NoLiteralCss]: toEntry(literal),
    // advice, not a violation: there are legitimate reasons to break a line twice
    [RuleId.NoRepeatedBr]: Severity.Warn,
  };
  const rules = only.map((id) => [id, entries[id]] as const);
  const config: Linter.Config = {
    name: `${PluginInfo.Namespace}/${preset}`,
    plugins: { [PluginInfo.Namespace]: plugin },
    rules: Object.fromEntries(rules),
  };
  if (files) config.files = files;
  if (parser) config.languageOptions = { parser };
  if (settings) config.settings = { [PluginInfo.Namespace]: settings };
  return [config];
}

export function buildPresets(plugin: ESLint.Plugin): Record<Preset, Linter.Config[]> {
  const presets = Object.values(Preset);
  const entries = presets.map((preset) => [preset, buildPreset(plugin, preset)] as const);
  return Object.fromEntries(entries) as Record<Preset, Linter.Config[]>;
}
