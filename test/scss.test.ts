import { fileURLToPath } from 'node:url';
import * as astroParser from 'astro-eslint-parser';
import { ESLint, type Linter } from 'eslint';
import { describe, expect, it } from 'vitest';
import plugin from '../src/index.js';

const RULE = 'token-guard/no-literal-css';
const cwd = fileURLToPath(new URL('./fixtures', import.meta.url));
const settings: Linter.Config = { settings: { 'token-guard': { tokensFiles: ['tokens.scss'] } } };
const astro: Linter.Config = { files: ['**/*.astro'], languageOptions: { parser: astroParser } };
const config = [
  settings,
  ...plugin.configs.recommended,
  ...plugin.configs.css,
  ...plugin.configs.scss,
  astro,
];
const eslint = new ESLint({ cwd, overrideConfigFile: true, overrideConfig: config });

async function lint(code: string, filePath = 'sample.scss') {
  const [result] = await eslint.lintText(code, { filePath });
  return result?.messages ?? [];
}

const lines = async (code: string, filePath?: string) =>
  (await lint(code, filePath)).map((message) => [message.ruleId, message.line]);

const texts = async (code: string, filePath?: string) =>
  (await lint(code, filePath)).map((message) => message.message);

describe('scss preset', () => {
  it('reports on the line of the declaration, once', async () => {
    expect(await lines('.a {\r\n  // note\r\n  &:hover {\r\n    color: tomato;\r\n  }\r\n}\r\n')).toEqual([
      [RULE, 4],
    ]);
  });

  it.each([
    `// eslint-disable-next-line ${RULE} -- brand asset\n$a: red;`,
    `$a: red; // eslint-disable-line ${RULE}`,
    `/* eslint-disable ${RULE} */\n$a: red;`,
  ])('honours %j', async (code) => {
    expect(await lines(code)).toEqual([]);
  });

  it('does not take // inside a string or url() for a comment', async () => {
    const code = `$a: "// eslint-disable-line"; $b: red;\n.a { background: url(//x.y/z.png); color: red; }`;
    expect(await lines(code)).toEqual([
      [RULE, 1],
      [RULE, 2],
    ]);
  });

  it('fails on SCSS it cannot read', async () => {
    const [message] = await lint('.a { color: red;');
    expect(message).toMatchObject({ fatal: true, line: 1 });
  });

  it('keeps reading .css files as plain CSS', async () => {
    const [message] = await lint('a { color: red; } // note', 'sample.css');
    expect(message).toMatchObject({ fatal: true });
  });

  it('shows the names as they were written', async () => {
    expect((await texts('.a { padding: $text-body; }'))[0]).toContain('Token "$text-body"');
    expect((await texts('.a { padding: t.$text-body; }'))[0]).toContain('Token "t.$text-body"');
    expect((await texts('.a { color: $x; background: $x; }'))[0]).toContain('"$x"');
    const built = '.a { color: var(--#{$p}-x); background: var(--#{$p}-x); }';
    expect((await texts(built))[0]).toContain('"var(--#{$p}-x)"');
  });
});

describe('SCSS token files', () => {
  it('are not checked', async () => {
    expect(await lint('$color-brand: #ff6600;', 'tokens.scss')).toEqual([]);
  });

  it('suggest Sass variables in SCSS only', async () => {
    expect((await texts('.a { color: #F60; }'))[0]).toContain('Tokens with this value: $color-brand.');
    expect((await texts('.a { color: #1c1b1f; }'))[0]).toContain('var(--color-text)');
    expect((await texts('a { color: #f60; }', 'sample.css'))[0]).not.toContain('$color-brand');
  });

  it('ignore what is commented out', async () => {
    expect((await texts('.a { color: #123456; }'))[0]).not.toContain('Tokens with this value');
    expect((await texts('.a { color: var(--color-old); }'))[0]).toContain('Unknown token "--color-old"');
  });

  it('declare the names a loop builds', async () => {
    expect(await lint('.a { color: var(--palette-red); }')).toEqual([]);
    expect(await lint('.a { color: var(--palette-red); }', 'sample.css'.replace('.css', '.scss'))).toEqual(
      [],
    );
  });
});

const page = (language: string, css: string) => `<div />\n<style lang="${language}">\n${css}\n</style>\n`;

describe('<style lang="scss"> in Astro', () => {
  it('is read as SCSS', async () => {
    const code = page('scss', '// color: red\n.a {\n  &:hover { color: $brand; margin: $gap + 13px; }\n}');
    expect(await lines(code, 'page.astro')).toEqual([[RULE, 5]]);
  });

  it('leaves indented Sass alone', async () => {
    expect(await lines(page('sass', '.a\n  color: red'), 'page.astro')).toEqual([]);
  });
});

describe('SCSS that is large or repetitive', () => {
  it.each([
    ['many rules', '.a { margin: $space-4 * 2; color: map.get($c, text); }\n'.repeat(5000)],
    ['a long map', `$m: (${'key: $value, '.repeat(20000)});`],
    ['joined strings', `$a: #{${"'a' + ".repeat(5000)}'b'};`],
    ['joined names', `.a { color: ${'a + '.repeat(5000)}b; }`],
    ['comparisons', `$a: ${'$b == c and '.repeat(5000)}true;`],
    ['a list of names', `$names: ${'red, '.repeat(20000)}1;`],
    ['nested maps', `$m: ${'map.merge($a, (b: '.repeat(2000)}1${'))'.repeat(2000)};`],
    ['open quotes', `$a: ${`"a' + `.repeat(5000)};`],
    ['many mixins', '@mixin m($a: 1) { x: $a; }\n.a { @include m(red); }\n'.repeat(3000)],
    ['nested calls', `.a { margin: ${'f('.repeat(5000)}1${')'.repeat(5000)}; }`],
    ['open interpolations', `.a { content: "${'#{'.repeat(5000)}"; }`],
    ['many addresses', `$a: ${'url(#{$a '.repeat(3000)};`],
    ['spaces', `$a: 1${' '.repeat(50000)}x;`],
    ['nested rules', `${'.a { '.repeat(500)}color: $x;${' }'.repeat(500)}`],
  ])('finishes in time: %s', async (_title, code) => {
    const start = performance.now();
    await lint(code);
    expect(performance.now() - start).toBeLessThan(2000);
  });
});
