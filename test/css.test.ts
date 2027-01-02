import css from '@eslint/css';
import { Linter, RuleTester } from 'eslint';
import * as astroParser from 'astro-eslint-parser';
import { describe, expect, it } from 'vitest';
import plugin, { MessageId, RuleName } from '../src/index.js';

RuleTester.describe = describe;
RuleTester.it = it;

const rule = plugin.rules[RuleName.NoLiteralCss];
const tester = new RuleTester({ plugins: { css }, language: 'css/css' });

const color = { messageId: MessageId.Color };
const size = { messageId: MessageId.Size };
const font = { messageId: MessageId.Font };

const strict = { check: { breakpoint: true, zIndex: true, tokenMath: true, effects: true } };
const strictCase = (code: string, messageId: MessageId) => ({
  code,
  options: [strict],
  errors: [{ messageId }],
});

tester.run(RuleName.NoLiteralCss, rule, {
  valid: [
    'a { color: var(--color-text); margin: var(--space-2) 0; width: 100%; }',
    'a { color: currentColor; background: transparent; border: none; margin: 0px; }',
    'a { animation-name: gold; grid-area: tan; content: "#fff 12px"; }',
    'a { background: url(/img/red.png); color: var(--color-red); }',
    'a { font-family: inherit; font-weight: normal; line-height: 1.5; }',
    '@media (forced-colors: active) { a { color: CanvasText; } }',
    '@media (min-width: 48rem) { a { display: grid; } }',
    "@import './tokens.css';",
    'a { opacity: 0.4; transform: scale(1.2); width: 23.7vw; margin: calc(var(--space-1) * 1.5); }',
    { code: 'a { margin: 1px; }', options: [{ allowValues: ['1px'] }] },
    { code: 'a { margin: calc(var(--space-1) * -1); width: 100vw; }', options: [strict] },
    { code: 'a { opacity: 0; transform: scale(1); zoom: normal; }', options: [strict] },
    { code: '@keyframes fade { 50% { opacity: 0.5; } }', options: [strict] },
    { code: 'a { grid-template-columns: 1fr 2fr 12fr; z-index: var(--layer-dialog); }', options: [strict] },
  ],
  invalid: [
    { code: 'a { color: #ff0000; }', errors: [color] },
    { code: 'a { margin: 13PX; }', errors: [size] },
    // one report for each value
    { code: 'a { @apply text-[#ff6600]; }', errors: [color] },
    { code: 'a { @apply text-[#ff6600] bg-[#0000ff] fill-[tomato]; }', errors: [color, color, color] },
    { code: 'a { width: 1e2px; }', errors: 1 },
    { code: 'a { color: color-mix(in srgb, red 50%, blue); }', errors: [color] },
    { code: 'a { color: CanvasText; background-color: Highlight; }', errors: [color, color] },
    { code: 'a { --sneaky: tomato; }', errors: [color] },
    { code: 'a { color: var(--x, #fff); }', errors: [color] },
    { code: `a { background: url("data:image/svg+xml,%3Csvg fill='%23ff0000'/%3E"); }`, errors: [color] },
    { code: `a { background: url("data:image/svg+xml,<svg fill='tomato'/>"); }`, errors: [color] },
    { code: 'a { font-size: 87%; }', errors: [font] },
    { code: 'a { font-family: monospace; font-weight: bolder; }', errors: [font, font] },
    { code: 'a { font: bold 13px/1 Arial; }', errors: [font] },
    { code: '@property --x { syntax: "<length>"; initial-value: 13px; }', errors: [size] },
    {
      code: "@import url('https://fonts.example/css?family=Lobster');",
      errors: [{ messageId: MessageId.RemoteImport }],
    },
    {
      code: 'a { color: var(--color-surface); background: var(--color-surface); }',
      errors: [{ messageId: MessageId.SameColor }],
    },
    {
      code: 'a { padding: var(--text-display); font-size: var(--space-1); }',
      errors: [{ messageId: MessageId.TokenRole }, { messageId: MessageId.TokenRole }],
    },
    strictCase('a { margin: calc(var(--space-1) * 3.25); }', MessageId.TokenMath),
    strictCase('a { width: 23.7vw; }', MessageId.MagicNumber),
    strictCase('a { grid-template-columns: 317fr 683fr; }', MessageId.MagicNumber),
    strictCase('a { filter: hue-rotate(137deg); }', MessageId.Derived),
    strictCase('a { opacity: 0.43; }', MessageId.Derived),
    strictCase('a { transform: scale(1.37); }', MessageId.Scale),
    strictCase('a { zoom: 1.17; }', MessageId.Scale),
    strictCase('@container (min-width: 437px) { a { display: grid; } }', MessageId.Breakpoint),
    strictCase('a { z-index: calc(999 * 999); }', MessageId.ZIndex),
  ],
});

const lint = (code: string) =>
  new Linter().verify(
    code,
    [
      {
        files: ['**/*.astro'],
        languageOptions: { parser: astroParser },
        plugins: { 'token-guard': plugin as never },
        rules: { 'token-guard/no-literal-css': 'error' },
      },
    ],
    { filename: 'page.astro' },
  );

describe('no-literal-css in Astro files', () => {
  it('reports inside <style>, on the line of the declaration', () => {
    const messages = lint('---\n---\n<div />\n<style>\n  a {\n    color: tomato;\n  }\n</style>\n');
    expect(messages.map((message) => message.line)).toEqual([6]);
  });

  it('leaves scripts, markup and preprocessor syntax alone', () => {
    const messages = lint('<script>const a = \'color: red\';</script><style lang="scss">// x\n a {{</style>');
    expect(messages).toEqual([]);
  });
});
