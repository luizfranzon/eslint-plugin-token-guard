import type { ESLint, Linter, Rule } from 'eslint';
import { PluginInfo, RuleName, type Preset } from './constants/enums.js';
import { buildPresets } from './presets.js';
import { noInlineStyle } from './rules/no-inline-style.js';
import { noLiteralCss } from './rules/no-literal-css.js';
import { noRepeatedBr } from './rules/no-repeated-br.js';
import { noLiteralValues } from './rules/no-literal-values.js';

export { Category, MessageId, Preset, RuleId, RuleName } from './constants/enums.js';
export type {
  CustomMessages,
  InlineStyleOptions,
  LiteralValueOptions,
  PluginSettings,
} from './types/options.js';

/** Spelled out so the published types only depend on `eslint`. */
export interface TokenGuardPlugin {
  meta: { name: string; version: string; namespace: string };
  rules: Record<RuleName, Rule.RuleModule>;
  configs: Record<Preset, Linter.Config[]>;
}

const plugin = {
  meta: { name: PluginInfo.Name, version: PluginInfo.Version, namespace: PluginInfo.Namespace },
  rules: {
    [RuleName.NoLiteralValues]: noLiteralValues,
    [RuleName.NoInlineStyle]: noInlineStyle,
    [RuleName.NoLiteralCss]: noLiteralCss,
    [RuleName.NoRepeatedBr]: noRepeatedBr,
  },
  configs: {},
} as unknown as TokenGuardPlugin;

const eslintPlugin: ESLint.Plugin = plugin;
plugin.configs = buildPresets(eslintPlugin);

export default plugin;
