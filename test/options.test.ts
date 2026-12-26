import { RuleTester } from 'eslint';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import plugin, { MessageId, Preset, RuleId, RuleName } from '../src/index.js';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } });
const literalRule = plugin.rules[RuleName.NoLiteralValues];
const inlineRule = plugin.rules[RuleName.NoInlineStyle];

const folder = mkdtempSync(join(tmpdir(), 'token-guard-'));
const tokensFile = join(folder, 'tokens.css');
writeFileSync(
  tokensFile,
  ':root {\n  --color-surface: #fff;\n  --space-4: 16px;\n  --weight-bold: 700;\n}\n',
);
afterAll(() => rmSync(folder, { recursive: true }));

const withTokens = { 'token-guard': { tokensFiles: [tokensFile] } };
const all = { shadow: true, zIndex: true, duration: true, breakpoint: true };

tester.run('literal options', literalRule, {
  valid: [
    { code: "const a = '#fff';", options: [{ check: { color: false } }] },
    { code: 'const a = { fontWeight: 700 };', options: [{ check: { font: false } }] },
    { code: "const a = '12px';", options: [{ units: ['rem'] }] },
    { code: "const a = '12px';", options: [{ units: [] }] },
    { code: "const a = '1px solid #000';", options: [{ allowValues: ['1px', '#000000'] }] },
    { code: 'const a = { fontWeight: 700 };', options: [{ allowValues: ['700'] }] },
    { code: "const a = <p data-id='#abc' />;", options: [{ ignoreAttributes: ['data-id'] }] },
    "const a = { zIndex: 10, boxShadow: 'x', transitionDuration: '1s' };",
    { code: "const a = { boxShadow: 'var(--shadow)', zIndex: 'var(--layer)' };", options: [{ check: all }] },
    { code: "const a = 'since the 1990s';", options: [{ check: all }] },
    { code: "const brand = '#ff0000';", filename: tokensFile, settings: withTokens },
  ],
  invalid: [
    {
      code: "const a = <Icon tint='red' />;",
      options: [{ colorProps: ['tint'] }],
      errors: [{ messageId: MessageId.Color }],
    },
    { code: "const a = '50%';", options: [{ units: ['%'] }], errors: [{ messageId: MessageId.Size }] },
    {
      code: 'const a = { zIndex: 10 };',
      options: [{ check: all }],
      errors: [{ messageId: MessageId.ZIndex }],
    },
    {
      code: "const a = { boxShadow: '0 0 black' };",
      options: [{ check: all }],
      errors: [{ messageId: MessageId.Shadow }],
    },
    {
      code: "const a = { transitionDuration: '1s' };",
      options: [{ check: all }],
      errors: [{ messageId: MessageId.Duration }],
    },
    {
      code: "const a = 'all 200ms ease';",
      options: [{ check: all }],
      errors: [{ messageId: MessageId.Duration }],
    },
    {
      code: "matchMedia('(min-width: 768px)');",
      options: [{ check: all }],
      errors: [{ messageId: MessageId.Breakpoint }],
    },
    {
      code: "const a = '#000';",
      options: [{ messages: { color: 'Sem cor fixa: {{value}} (veja {{tokensFiles}})' } }],
      settings: { 'token-guard': { tokensFiles: ['a.css'] } },
      errors: [{ message: 'Sem cor fixa: #000 (veja a.css)' }],
    },
    {
      code: "const a = '#FFFFFF';",
      settings: withTokens,
      errors: [{ message: /Tokens with this value: var\(--color-surface\)\.$/ }],
    },
    {
      code: 'const a = { fontWeight: 700 };',
      settings: withTokens,
      errors: [{ message: /var\(--weight-bold\)/ }],
    },
  ],
});

tester.run('inline style options', inlineRule, {
  valid: [
    { code: "const a = <p style={{ '--progress': value }} />;", options: [{ allowCssVariables: true }] },
    { code: "const a = <p style='--a: 1; --b: 2' />;", options: [{ allowCssVariables: true }] },
    { code: "el.style.setProperty('--x', value);", options: [{ allowCssVariables: true }] },
    { code: 'el.style.color = x;', filename: tokensFile, settings: withTokens },
  ],
  invalid: [
    {
      code: "const a = <p style={{ '--a': 1, color: x }} />;",
      options: [{ allowCssVariables: true }],
      errors: [{ messageId: MessageId.InlineAttribute }],
    },
    {
      code: 'const a = <p style={styles} />;',
      options: [{ allowCssVariables: true }],
      errors: [{ messageId: MessageId.InlineAttribute }],
    },
    {
      code: "el.style.setProperty('color', value);",
      options: [{ allowCssVariables: true }],
      errors: [{ messageId: MessageId.InlineScript }],
    },
    {
      code: "const a = <p style={{ '--a': 1 }} />;",
      options: [{ allowCssVariables: false }],
      errors: [{ messageId: MessageId.InlineAttribute }],
    },
    {
      code: 'el.style.color = x;',
      options: [{ messages: { inlineScript: 'Use classes.' } }],
      errors: [{ message: 'Use classes.' }],
    },
  ],
});

const rulesOf = (preset: Preset) => plugin.configs[preset][0]?.rules ?? {};

describe('presets', () => {
  it('has every preset under its own name', () => {
    for (const preset of Object.values(Preset)) {
      expect(plugin.configs[preset][0]?.name).toBe(`token-guard/${preset}`);
    }
  });

  it('turns every category on in strict', () => {
    const [, options] = rulesOf(Preset.Strict)[RuleId.NoLiteralValues] as [string, { check: object }];
    expect(Object.values(options.check).every(Boolean)).toBe(true);
  });

  it('accepts CSS variables in react and client:media in astro', () => {
    expect(rulesOf(Preset.React)[RuleId.NoInlineStyle]).toEqual(['error', { allowCssVariables: true }]);
    expect(rulesOf(Preset.Astro)[RuleId.NoLiteralValues]).toEqual([
      'error',
      { ignoreAttributes: ['client:media'] },
    ]);
  });
});
