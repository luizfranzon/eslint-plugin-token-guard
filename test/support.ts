import { fileURLToPath } from 'node:url';
import tsParser from '@typescript-eslint/parser';
import { ESLint, type Linter } from 'eslint';
import astro from 'eslint-plugin-astro';
import { describe, expect, it } from 'vitest';
import plugin, { Preset, RuleId } from '../src/index.js';
import type { LiteralValueOptions } from '../src/types/options.js';

// Every case goes through ESLint with a preset and a token file, as a consumer would run it.
const cwd = fileURLToPath(new URL('./fixtures', import.meta.url));
const files = ['**/*.{astro,ts,tsx,css,scss}'];
const settings = { tokensFiles: ['design-system.css'], breakpoints: ['48rem', '64rem'] };

interface Setup {
  title: string;
  ext: 'astro' | 'css' | 'scss' | 'ts' | 'tsx';
  preset?: Preset.Recommended | Preset.Strict;
  options?: LiteralValueOptions;
}

/** The message the case must raise, and the code. */
type Evasion = [messageId: string, code: string];

interface EvasionGroup extends Setup {
  reported: Evasion[];
  /** Evasions the plugin still misses. Once one is fixed its test fails: move it to `reported`. */
  gaps: Evasion[];
}

interface LegitimateGroup extends Setup {
  accepted: string[];
  /** Good code the plugin still reports. Once one is fixed its test fails: move it to `accepted`. */
  gaps: string[];
}

function createLinter({ preset = Preset.Recommended, options }: Setup): ESLint {
  const rules = plugin.configs[preset][0]?.rules ?? {};
  const css = options ? ['error', options] : rules[RuleId.NoLiteralCss];
  const values = options ? ['error', options] : rules[RuleId.NoLiteralValues];
  return new ESLint({
    cwd,
    overrideConfigFile: true,
    overrideConfig: [
      { settings: { 'token-guard': settings } },
      ...(astro.configs.recommended as Linter.Config[]),
      { files: ['**/*.astro'], languageOptions: { parserOptions: { parser: tsParser } } },
      { files: ['**/*.{ts,tsx}'], languageOptions: { parser: tsParser as Linter.Parser } },
      ...plugin.configs[preset].map((config) => ({ ...config, files })),
      ...plugin.configs.css,
      ...plugin.configs.scss,
      {
        files,
        rules: { [RuleId.NoLiteralCss]: css, [RuleId.NoLiteralValues]: values } as Linter.RulesRecord,
      },
    ],
  });
}

async function lint(linter: ESLint, setup: Setup, code: string): Promise<Linter.LintMessage[]> {
  const [result] = await linter.lintText(code, { filePath: `sample.${setup.ext}` });
  return result?.messages ?? [];
}

async function findIds(linter: ESLint, setup: Setup, code: string): Promise<string[]> {
  const messages = await lint(linter, setup, code);
  const own = messages.filter((message) => message.fatal || message.ruleId?.startsWith('token-guard/'));
  return own.map((message) =>
    message.fatal ? `parse error: ${message.message}` : (message.messageId ?? ''),
  );
}

/** A case that does not parse would count as a gap without testing anything. */
function checkSyntax(linter: ESLint, setup: Setup, codes: string[]): void {
  it('has only valid code among the known gaps', async () => {
    const results = await Promise.all(codes.map((code) => lint(linter, setup, code)));
    const broken = codes.filter((_code, index) => results[index]?.some((message) => message.fatal));
    expect(broken).toEqual([]);
  });
}

export function describeEvasions(group: EvasionGroup): void {
  const { title, reported, gaps } = group;
  const linter = createLinter(group);
  const check = async (id: string, code: string) => expect(await findIds(linter, group, code)).toContain(id);

  describe(title, () => {
    if (reported.length > 0) it.each(reported)('reports %s: %s', check);
    if (gaps.length === 0) return;
    it.fails.each(gaps)('known gap, misses %s: %s', check);
    checkSyntax(
      linter,
      group,
      gaps.map(([, code]) => code),
    );
  });
}

export function describeLegitimate(group: LegitimateGroup): void {
  const { title, accepted, gaps } = group;
  const linter = createLinter(group);
  const check = async (code: string) => expect(await findIds(linter, group, code)).toEqual([]);

  describe(title, () => {
    if (accepted.length > 0) it.each(accepted)('accepts %s', check);
    if (gaps.length === 0) return;
    it.fails.each(gaps)('known false positive: %s', check);
    checkSyntax(linter, group, gaps);
  });
}
