import type { Rule } from 'eslint';
import { resolve } from 'node:path';
import { PluginInfo } from '../constants/enums.js';
import type { PluginSettings } from '../types/options.js';

export function getSettings(context: Rule.RuleContext): PluginSettings {
  const settings = context.settings[PluginInfo.Namespace] as PluginSettings | undefined;
  return settings ?? {};
}

export function getTokenFiles(context: Rule.RuleContext): string[] {
  return getSettings(context).tokensFiles ?? [];
}

export function resolveTokenFiles(context: Rule.RuleContext): string[] {
  const files = getTokenFiles(context);
  return files.map((file) => resolve(context.cwd, file));
}

/** Token files are where literal values belong, so the rules skip them. */
export function isTokenFile(context: Rule.RuleContext): boolean {
  const current = resolve(context.cwd, context.filename);
  const files = resolveTokenFiles(context);
  return files.includes(current);
}
