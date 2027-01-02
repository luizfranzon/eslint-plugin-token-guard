import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import angularParser from '@angular-eslint/template-parser';
import tsParser from '@typescript-eslint/parser';
import { ESLint, type Linter } from 'eslint';
import astro from 'eslint-plugin-astro';
import { afterAll, describe, expect, it } from 'vitest';
import plugin, { MessageId, Preset, RuleId } from '../src/index.js';
import type { LiteralValueOptions } from '../src/types/options.js';

const folder = mkdtempSync(join(tmpdir(), 'token-guard-palette-'));
writeFileSync(
  join(folder, 'theme.css'),
  '@theme {\n  --color-primary: #3b4cca;\n  --color-brand-500: #3b4cca;\n  --color-blue-500: #3b4cca;\n}\n',
);
afterAll(() => rmSync(folder, { recursive: true }));

const PALETTE: LiteralValueOptions = { check: { palette: true } };

function createLinter(options?: LiteralValueOptions, preset = Preset.Recommended): ESLint {
  const entry = ['error', options] as const;
  const rules = options ? { [RuleId.NoLiteralValues]: entry, [RuleId.NoLiteralCss]: entry } : {};
  return new ESLint({
    cwd: folder,
    overrideConfigFile: true,
    overrideConfig: [
      { settings: { 'token-guard': { tokensFiles: ['theme.css'] } } },
      ...(astro.configs.recommended as Linter.Config[]),
      { files: ['**/*.tsx'], languageOptions: { parser: tsParser as Linter.Parser } },
      { files: ['**/*.html'], languageOptions: { parser: angularParser as unknown as Linter.Parser } },
      ...plugin.configs.css,
      ...plugin.configs.scss,
      ...plugin.configs[preset].map((config) => ({ ...config, files: ['**/*.{astro,html,tsx,css,scss}'] })),
      { files: ['**/*.{astro,html,tsx,css,scss}'], rules: rules as unknown as Linter.RulesRecord },
    ],
  });
}

async function lint(linter: ESLint, code: string, ext = 'tsx'): Promise<Linter.LintMessage[]> {
  const [result] = await linter.lintText(code, { filePath: join(folder, `sample.${ext}`) });
  const messages = result?.messages ?? [];
  expect(messages.filter(({ fatal }) => fatal)).toEqual([]);
  return messages.filter(({ ruleId }) => ruleId?.startsWith('token-guard/'));
}

const ids = (messages: Linter.LintMessage[]) => messages.map(({ messageId }) => messageId);

describe('tailwind palette classes', () => {
  const linter = createLinter(PALETTE);

  it.each([
    ['tsx', '<p className="text-red-500" />;'],
    ['tsx', '<p className="p-4 bg-white" />;'],
    ['tsx', '<p className="bg-black/50" />;'],
    ['tsx', '<p className="bg-zinc-950/[.3]" />;'],
    ['tsx', '<p className="bg-zinc-950/(--alpha)" />;'],
    ['tsx', '<p className="dark:hover:bg-slate-50" />;'],
    ['tsx', '<p className="[&>svg]:fill-red-500" />;'],
    ['tsx', '<p className="group-hover/item:text-red-500" />;'],
    ['tsx', '<p className="!text-red-500" />;'],
    ['tsx', '<p className="text-red-500!" />;'],
    ['tsx', '<p className="border-x-zinc-200" />;'],
    ['tsx', '<p className="ring-offset-sky-100" />;'],
    ['tsx', '<p className="scrollbar-thumb-zinc-500" />;'],
    ['tsx', "cn('p-4', on && 'text-red-500');"],
    ['tsx', "cn({ 'text-red-500': on });"],
    ['tsx', "cva('p-4', { variants: { tone: { danger: 'bg-red-500' } } });"],
    ['tsx', "const tone = 'red'; const a = <p className={`text-${tone}-500`} />;"],
    ['tsx', "const a = 'text-' + 'red-500';"],
    ['tsx', "@Directive({ host: { '[class.text-red-500]': 'on()' } }) class A {}"],
    ['tsx', "class A { @HostBinding('class.text-red-500') on = true; }"],
    ['astro', '<p class="text-red-500">x</p>'],
    ['astro', "<p class:list={['p-4', { 'text-red-500': on }]}>x</p>"],
    ['html', '<p class="text-red-500">x</p>'],
    ['html', '<p [class.text-red-500]="on">x</p>'],
    ['html', '<p [ngClass]="{ \'text-red-500\': on }">x</p>'],
    ['css', 'a { @apply p-4 text-red-500; }'],
    ['scss', '.a { .b { @apply bg-white; } }'],
  ])('reports once in %s: %s', async (ext, code) => {
    expect(ids(await lint(linter, code, ext))).toEqual([MessageId.Palette]);
  });

  it('reports each class of a list', async () => {
    const messages = await lint(linter, '<p className="text-red-500 bg-white" />;');
    expect(ids(messages)).toEqual([MessageId.Palette, MessageId.Palette]);
  });

  it.each([
    ['tsx', '<p className="text-primary bg-brand-500 p-4" />;'],
    ['tsx', '<p className="text-blue-500 hover:bg-blue-500/50" />;'],
    ['tsx', '<p className="text-transparent bg-current border-inherit" />;'],
    // a weight, and a mask, where the colour only sets how much shows
    ['tsx', '<p className="font-black mask-b-from-black" />;'],
    ['tsx', '<p className="text-500 red-500 my-text-red-500 text-red-5000 text-red-550" />;'],
    ['tsx', "const image = '/img/bg-white.png'; const other = 'img/text-red-500';"],
    ['tsx', "const title = 'fade-to-black'; const tone = 'off-white';"],
    ['tsx', "document.querySelector('.text-red-500');"],
    ['tsx', '<p>text-red-500</p>;'],
    ['astro', '<p>bg-white</p>'],
    ['html', '<p>bg-white</p>'],
    ['css', 'a { @apply p-4 text-primary; } .text-red-500 { display: block; }'],
  ])('accepts in %s: %s', async (ext, code) => {
    expect(await lint(linter, code, ext)).toEqual([]);
  });

  it('names the class and the token file', async () => {
    const [message] = await lint(linter, '<p className="hover:bg-white/50" />;');
    expect(message?.message).toContain('Tailwind palette class "bg-white/50"');
    expect(message?.message).toContain('theme.css');
  });

  it('accepts a colour or a class listed in allowValues', async () => {
    const allowing = createLinter({ ...PALETTE, allowValues: ['white', 'text-red-500'] });
    const messages = await lint(allowing, '<p className="bg-white/50 text-red-500 bg-red-500" />;');
    expect(messages.map(({ message }) => message)).toEqual([expect.stringContaining('"bg-red-500"')]);
  });

  it('is off in recommended and on in strict', async () => {
    const code = '<p className="text-red-500 bg-white" />;';
    expect(await lint(createLinter(), code)).toEqual([]);
    expect(ids(await lint(createLinter(undefined, Preset.Strict), code))).toEqual([
      MessageId.Palette,
      MessageId.Palette,
    ]);
  });
});

/** [what sets them apart, language, good code, breaks that look like it] */
type Pair = [point: string, ext: string, accepted: string[], reported: string[]];

describe('palette: good code next to the break that looks like it', () => {
  const linter = createLinter(PALETTE);

  it.each<Pair>([
    [
      'text for people, and a list of classes',
      'tsx',
      [
        "const help = 'Use text-primary instead of text-red-500';",
        '<Tip text="Classes such as bg-white are not allowed here" />;',
        '<img alt="bg-white" title="text-red-500" />;',
      ],
      [
        "const names = 'card wide hero title shadow-sm text-red-500';",
        '<p className="Hero title wide and bg-white" />;',
        '<p title="Use text-primary" className="bg-white" />;',
      ],
    ],
    [
      'an error or a log, and the class it talks about',
      'tsx',
      ["throw new TypeError('text-red-500 is banned');", "console.warn('bg-white', 'text-red-500');"],
      ["cn('error', 'text-red-500');", "const errorClass = 'text-red-500';", "cn(['Error', 'bg-white']);"],
    ],
    [
      'a name for tests or for the page, and the class',
      'tsx',
      [
        '<p data-testid="text-red-500" id="bg-white" key="bg-white" />;',
        '<label htmlFor="bg-white"><input name="bg-white" /></label>;',
        "const a = { 'data-testid': 'bg-white' };",
      ],
      ['<p data-testid="a" className="bg-white" />;', '<p data-active-class="bg-white" />;'],
    ],
    [
      'an address, and a class under another key',
      'tsx',
      [
        "const routes = [{ path: 'bg-white', redirectTo: 'text-red-500' }];",
        '<a href="/docs/bg-white" />;',
        "import white from './bg-white';",
      ],
      ["const route = { path: '/a', class: 'bg-white' };", '<a href="/docs" className="text-blue-600" />;'],
    ],
    [
      'asking about a class, and giving it',
      'tsx',
      [
        "if (el.classList.contains('bg-white') || names.includes('bg-white') || banned.has('bg-white')) go();",
        "if (name === 'bg-white') go(); switch (name) { case 'text-red-500': go(); }",
        "document.getElementsByClassName('bg-white'); el.closest('.bg-white');",
      ],
      [
        "el.classList.add('bg-white');",
        "el.classList.toggle('bg-white');",
        "el.className = 'bg-white';",
        "banned.add('bg-white');",
        "const a = name === 'bg-white' ? 'bg-black' : '';",
      ],
    ],
    [
      'taking a class away, and putting another of the palette',
      'tsx',
      [
        "el.classList.remove('text-red-500', on ? 'bg-white' : 'bg-black');",
        "el.classList.replace('text-red-500', 'text-primary');",
        "names.replaceAll('text-red-500', 'text-primary');",
        "renderer.removeClass(el, 'bg-white');",
      ],
      [
        "el.classList.replace('text-primary', 'text-red-500');",
        "names.replaceAll('text-primary', 'text-red-500');",
        "renderer.addClass(el, 'bg-white');",
      ],
    ],
    [
      'a test that looks for a class, and one that renders it',
      'tsx',
      [
        "expect(el).toHaveClass('text-red-500'); expect(el).not.toHaveClass('bg-white');",
        "expect(names).toEqual(['p-4', 'bg-white']);",
      ],
      ["expect(cn('p-4', 'bg-white')).toBe('p-4');", 'render(<p className="bg-white" />);'],
    ],
    [
      'a type, and a value',
      'tsx',
      ["type Banned = 'text-red-500' | 'bg-white';"],
      ["const banned: Banned = 'text-red-500';", "enum Tone { Danger = 'text-red-500' }"],
    ],
    [
      'the condition of a host binding, and its value',
      'tsx',
      [
        "const host = { '[class.p-4]': \"kind() === 'bg-white'\", '[class.p-2]': \"'bg-white' !== kind()\" };",
      ],
      [
        "const host = { '[class]': \"kind() === 'bg-white' ? 'bg-black' : ''\" };",
        "const host = { '[class.bg-white]': \"kind() === 'a'\" };",
      ],
    ],
    [
      'a selector in a variant, and the class it applies',
      'html',
      ['<p class="[&_.bg-white]:text-primary has-[.text-red-500]:p-4">x</p>'],
      ['<p class="[&_.card]:bg-white">x</p>', '<p class="has-[.card]:text-red-500">x</p>'],
    ],
    [
      'the address of a route, and the class of its link',
      'html',
      ['<a routerLink="bg-white">x</a>', "<a [routerLink]=\"['/a', 'bg-white']\">x</a>"],
      ['<a routerLink="/a" routerLinkActive="bg-white">x</a>'],
    ],
    [
      'a utility with a number, and a colour with one',
      'astro',
      ['<p class="p-50 border-2 from-10% shadow-2xl decoration-2">x</p>'],
      ['<p class="border-2 border-gray-200">x</p>', '<p class="from-10% from-sky-500">x</p>'],
    ],
    [
      'the name of a class, and its use',
      'scss',
      [
        ".bg-white { content: 'bg-white'; background: url('/img/bg-white.png'); }",
        'a { /* @apply bg-white; */ @apply font-black; }',
      ],
      ['.a { @apply bg-white; }', '.a { /* x */ @apply font-black text-black; }'],
    ],
  ])('%s', async (_point, ext, accepted, reported) => {
    for (const code of accepted) {
      expect({ code, found: ids(await lint(linter, code, ext)) }).toEqual({ code, found: [] });
    }
    for (const code of reported) {
      expect({ code, found: ids(await lint(linter, code, ext)) }).toEqual({
        code,
        found: [MessageId.Palette],
      });
    }
  });
});
