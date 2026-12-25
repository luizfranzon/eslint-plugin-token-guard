import type { ESLint, Linter } from 'eslint';
import { Category, PluginInfo, Preset, RuleId, Severity } from './constants/enums.js';
import type { InlineStyleOptions, LiteralValueOptions } from './types/options.js';

interface PresetDefinition {
  literal?: LiteralValueOptions;
  inline?: InlineStyleOptions;
  files?: string[];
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
};

function toEntry(options: object | undefined): Linter.RuleEntry {
  return options ? [Severity.Error, options] : Severity.Error;
}

function buildPreset(plugin: ESLint.Plugin, preset: Preset): Linter.Config[] {
  const { literal, inline, files } = DEFINITIONS[preset];
  const config: Linter.Config = {
    name: `${PluginInfo.Namespace}/${preset}`,
    plugins: { [PluginInfo.Namespace]: plugin },
    rules: {
      [RuleId.NoLiteralValues]: toEntry(literal),
      [RuleId.NoInlineStyle]: toEntry(inline),
    },
  };
  if (files) config.files = files;
  return [config];
}

export function buildPresets(plugin: ESLint.Plugin): Record<Preset, Linter.Config[]> {
  const presets = Object.values(Preset);
  const entries = presets.map((preset) => [preset, buildPreset(plugin, preset)] as const);
  return Object.fromEntries(entries) as Record<Preset, Linter.Config[]>;
}
