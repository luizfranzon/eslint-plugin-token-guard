import { fileURLToPath } from 'node:url';
import tsParser from '@typescript-eslint/parser';
import { ESLint, type Linter } from 'eslint';
import astro from 'eslint-plugin-astro';
import { describe, expect, it } from 'vitest';
import plugin from '../src/index.js';

// Every case goes through ESLint with the recommended preset, as a consumer would run it.
const cwd = fileURLToPath(new URL('./fixtures', import.meta.url));

function createLinter(settings: Record<string, unknown>): ESLint {
  const recommended = plugin.configs.recommended.map((config) => ({
    ...config,
    files: ['**/*.{astro,ts,tsx}'],
  }));
  return new ESLint({
    cwd,
    overrideConfigFile: true,
    overrideConfig: [
      { settings: { 'token-guard': settings } },
      ...(astro.configs.recommended as Linter.Config[]),
      { files: ['**/*.astro'], languageOptions: { parserOptions: { parser: tsParser } } },
      { files: ['**/*.{ts,tsx}'], languageOptions: { parser: tsParser as Linter.Parser } },
      ...recommended,
      ...plugin.configs.css,
    ],
  });
}

const eslint = createLinter({ tokensFiles: ['tokens.css'] });

async function findings(code: string, ext: string, linter = eslint): Promise<string[]> {
  const [result] = await linter.lintText(code, { filePath: `sample.${ext}` });
  expect(result?.fatalErrorCount).toBe(0);
  const messages = result?.messages ?? [];
  return messages
    .filter((message) => message.ruleId?.startsWith('token-guard/'))
    .map((message) => message.messageId ?? '');
}

const styled = (css: string) => `<p>x</p>\n<style>${css}</style>`;

describe('1. invented tokens', () => {
  it.each([
    ['css', 'a { color: var(--color-nope); }'],
    ['css', 'a { padding: var(--space-5); }'],
    ['css', 'a { border: var(--border-width) solid var(--color-bordr); }'],
    ['css', 'a { margin: calc(-1 * var(--gap-huge)); }'],
    ['css', 'a { color: var( --primary-color ); }'],
    ['astro', styled('p { color: var(--color-primry); }')],
    ['ts', "const color = 'var(--color-nope)';"],
    ['ts', "el.style.setProperty('color', 'var(--color-nope)');"],
    ['tsx', 'const a = <svg><path fill="var(--brand-main)" /></svg>;'],
  ])('reports in %s: %s', async (ext, code) => {
    expect(await findings(code, ext)).toContain('unknownToken');
  });

  it.each([
    ['css', 'a { color: var(--color-primary); padding: var(--space-4); }'],
    ['css', 'a { --local: var(--color-primary); color: var(--local); }'],
    ['css', '.a { --columns: 3; } .b { grid-template-columns: repeat(var(--columns), 1fr); }'],
    ['astro', "<style define:vars={{ accent: 'var(--color-primary)' }}>p { color: var(--accent); }</style>"],
    ['astro', "<p style={{ '--ratio': 1 }}>x</p>\n<style>p { flex-grow: var(--ratio); }</style>"],
    ['ts', "el.style.setProperty('--progress', `${ratio}`); const width = 'var(--progress)';"],
  ])('accepts in %s: %s', async (ext, code) => {
    expect(await findings(code, ext)).not.toContain('unknownToken');
  });

  it('accepts variables declared as external', async () => {
    const linter = createLinter({
      tokensFiles: ['tokens.css'],
      externalVariables: ['--sl-*', '--swiper-theme'],
    });
    const code = 'a { color: var(--sl-color-text); background: var(--swiper-theme); }';
    expect(await findings(code, 'css', linter)).toEqual([]);
  });

  it('stays quiet when no token file is configured', async () => {
    const linter = createLinter({});
    expect(await findings('a { color: var(--color-nope); }', 'css', linter)).toEqual([]);
  });
});

describe('2. plain numbers in style objects', () => {
  it.each([
    'const card = { padding: 13 };',
    'const card = { marginTop: 10 + 3 };',
    "const card = { gap: Number('13') };",
    'const card = { fontSize: 0xd };',
    "const card = { paddingInline: parseInt('13', 10) };",
    "const card = { rowGap: parseFloat('13.5') };",
    'const card = { borderRadius: Math.round(12.6) };',
    'const card = { marginBottom: -13 };',
    'const step = 13; const card = { padding: step };',
    'const theme = { card: { hover: { paddingLeft: 26 / 2 } } };',
    "const card = { 'margin-left': 13 };",
    'export default { columnGap: 6.5 * 2 };',
  ])('reports %s', async (code) => {
    expect(await findings(code, 'ts')).not.toEqual([]);
  });

  it.each([
    'const card = { padding: 0 };',
    'const image = { width: 1200, height: 630 };',
    'const point = { top: 5, left: 10 };',
    'const query = { limit: 13, offset: 26, order: 2 };',
    'const card = { flex: 1, opacity: 0.5 };',
    'const card = { padding: items.length };',
    'const card = { gap: Math.random() };',
    'const card = { margin: spacing * 2 };',
  ])('accepts %s', async (code) => {
    expect(await findings(code, 'ts')).toEqual([]);
  });
});

describe('3. markup and CSS inside strings', () => {
  it.each([
    ['ts', 'el.innerHTML = \'<font color="tomato">x</font>\';'],
    ['ts', 'el.innerHTML = `<table bgcolor="gold"><tr><td>${name}</td></tr></table>`;'],
    ['ts', "el.insertAdjacentHTML('beforeend', '<svg><path fill=\"tomato\" /></svg>');"],
    ['ts', "const icon = '<svg><circle stroke=rebeccapurple /></svg>';"],
    ['ts', "sheet.replace('a{color:tomato}');"],
    ['ts', "node.textContent = '.card { padding: 13ch }';"],
    ['ts', 'const css = `@media print { a { color: tomato; } }`;'],
    [
      'ts',
      "CSS.registerProperty({ name: '--x', syntax: '<color>', inherits: false, initialValue: 'tomato' });",
    ],
    ['astro', "<style is:inline set:text={'a{color:tomato}'}></style>"],
    ['astro', '<Fragment set:html={\'<font color="tomato">x</font>\'} />'],
  ])('reports in %s: %s', async (ext, code) => {
    expect(await findings(code, ext)).not.toEqual([]);
  });

  it.each([
    ['ts', "el.innerHTML = '<p>the red fox saw a gold coin</p>';"],
    ['ts', 'el.innerHTML = \'<svg><path fill="currentColor" stroke="none" /></svg>\';'],
    ['ts', 'el.innerHTML = \'<p data-color="tomato">x</p>\';'],
    ['ts', "sheet.replace('a{color:var(--color-text)}');"],
    ['ts', "const label = text.replace('red', 'blue');"],
    ['ts', "const template = 'Hello {name}, your order is ready';"],
    ['ts', "CSS.registerProperty({ name: '--n', syntax: '<number>', inherits: false, initialValue: '0' });"],
  ])('accepts in %s: %s', async (ext, code) => {
    expect(await findings(code, ext)).toEqual([]);
  });
});

describe('4. less common CSS', () => {
  it.each([
    '@font-face { font-family: Mine; src: url(mine.woff2); }',
    '@font-face { font-family: "Other"; src: local("Arial"); font-weight: 700; }',
    '@property --x { syntax: "<color>"; inherits: false; initial-value: tomato; }',
    '@property --y { syntax: "<length>"; inherits: false; initial-value: 13px; }',
    'a { color: color-mix(in srgb, var(--color-primary) 37%, var(--color-text)); }',
    'a { background: color-mix(in oklab, var(--color-primary), var(--color-text) 13.5%); }',
    'a { margin-left: 13Q; }',
    'a { width: 137ch; }',
    'a { padding: 3cm 12mm; }',
    'a { text-indent: 2ex; }',
    'a { border-width: 1pc; }',
    'a { height: 1in; }',
  ])('reports %s', async (code) => {
    expect(await findings(code, 'css')).not.toEqual([]);
  });

  it.each([
    'a { color: color-mix(in srgb, var(--color-primary) 50%, transparent); }',
    'a { color: color-mix(in srgb, var(--color-primary) 10%, var(--color-text) 90%); }',
    '@property --n { syntax: "<number>"; inherits: false; initial-value: 0; }',
    'a { width: 100%; height: 100dvh; grid-template-columns: 1fr 2fr; margin: 0; }',
    'a { transform: rotate(45deg); aspect-ratio: 16 / 9; line-height: 1.5; }',
  ])('accepts %s', async (code) => {
    expect(await findings(code, 'css')).toEqual([]);
  });
});

describe('5. strings built in unusual ways', () => {
  it.each([
    "const color = '0000ff'.padStart(7, '#');",
    "const color = '#ff00'.padEnd(7, '0');",
    "const color = '#'.concat('ff', '0000');",
    "const color = 'ff0000#'.split('').reverse().join('');",
    "const color = 'x#ff0000'.slice(1);",
    "const color = 'xx#ff0000yy'.substring(2, 9);",
    "const color = '#xx0000'.replace('xx', 'ff');",
    "const color = '#f_f_0000'.replaceAll('_', '');",
    "let color = '#'; color += 'ff'; color += '0000';",
    "const parts = ['#']; parts.push('ff', '0000'); const color = parts.join('');",
    "const color = eval(\"'#' + 'ff0000'\");",
    "let gap = '13'; gap += 'px';",
  ])('reports %s', async (code) => {
    expect(await findings(code, 'ts')).not.toEqual([]);
  });

  it.each([
    "const hour = String(value).padStart(2, '0');",
    "const id = '#'.concat(slug);",
    'const initials = name.slice(0, 2);',
    "const path = url.replace('/old', '/new');",
    "let anchor = '#'; anchor += slug;",
    "const parts = ['#']; parts.push(slug); const anchor = parts.join('');",
    'const result = eval(expression);',
    "const reversed = [...items].reverse().join('');",
  ])('accepts %s', async (code) => {
    expect(await findings(code, 'ts')).toEqual([]);
  });
});

describe('6. values that live in another file', () => {
  it.each([
    "import palette from './palette.json';\nexport const color = palette.brand;",
    "import theme from './nested/theme.json';\nexport const gap = theme.card.gap;",
    "import { brand } from './palette.json';\nexport const color = brand;",
    "import * as theme from './nested/theme.json';\nexport const card = theme;",
    "const palette = require('./palette.json');",
    "const palette = await import('./palette.json');",
  ])('reports %s', async (code) => {
    expect(await findings(code, 'ts')).not.toEqual([]);
  });

  it.each([
    "import content from './content.json';\nexport const title = content.title;",
    "import missing from './missing.json';\nexport const value = missing;",
    "import pkg from 'some-package/colors.json';\nexport const value = pkg;",
  ])('accepts %s', async (code) => {
    expect(await findings(code, 'ts')).toEqual([]);
  });

  it('accepts a JSON file that is itself a token file', async () => {
    const linter = createLinter({ tokensFiles: ['tokens.css', 'palette.json'] });
    const code = "import palette from './palette.json';\nexport const color = palette.brand;";
    expect(await findings(code, 'ts', linter)).toEqual([]);
  });
});
