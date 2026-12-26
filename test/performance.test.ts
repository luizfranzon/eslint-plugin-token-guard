import { mkdtempSync, rmSync, utimesSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Linter } from 'eslint';
import { afterAll, describe, expect, it } from 'vitest';
import plugin, { MessageId, RuleId } from '../src/index.js';

const files = ['**/*.jsx', '**/*.css'];
const folder = mkdtempSync(join(tmpdir(), 'token-guard-'));
afterAll(() => rmSync(folder, { recursive: true }));

interface Setup {
  filename?: string;
  tokensFiles?: string[];
}

function lint(code: string, { filename = 'sample.jsx', tokensFiles = [] }: Setup = {}): Linter.LintMessage[] {
  const config: Linter.Config[] = [
    { settings: { 'token-guard': { tokensFiles } } },
    { files, languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } },
    ...plugin.configs.recommended.map((preset) => ({ ...preset, files })),
    { files, rules: { [RuleId.NoRepeatedBr]: 'error' } },
    ...plugin.configs.css,
  ];
  return new Linter().verify(code, config, { filename });
}

const messageIds = (messages: Linter.LintMessage[]) => messages.map(({ messageId }) => messageId);

const repeat = (count: number, write: (index: number) => string, separator = '\n') =>
  Array.from({ length: count }, (_, index) => write(index)).join(separator);

const object = (size: number) => `const t = { ${repeat(size, (index) => `k${index}: 'v${index}'`, ', ')} };`;
const list = `[${repeat(32, (index) => `'${index}'`, ', ')}]`;

/** Each takes a few milliseconds, and took from 5 to 20 seconds when its cost grew with the square. */
const LIMIT = 2000;

const LARGE = [
  {
    title: 'a template with many choices',
    code: `f(\`${repeat(400, (index) => `\${x ? \`k${index}\` : \`j\`}`)}\`);`,
  },
  {
    title: 'many reads of a large object',
    code: `${object(5000)}\n${repeat(5000, (index) => `f(t.k${index} + 'x');`)}`,
  },
  {
    title: 'many lookups in a large object',
    code: `${object(1500)}\n${repeat(1500, (index) => `f(t[z${index}] + 'x');`)}`,
  },
  {
    title: 'loops inside loops',
    code: `f(${list}.map((x) => ${list}.map((y) => ${list}.map((z) => x + y + z).join('')).join('')).join(''));`,
  },
  {
    title: 'many line breaks in one parent',
    code: `const a = <p>${repeat(5000, (index) => `a${index}<br />`)}</p>;`,
  },
  {
    title: 'many comments in CSS',
    code: repeat(15_000, (index) => `/* c${index} */ .a${index} { color: var(--a); }`),
    filename: 'sample.css',
  },
];

describe('large files', () => {
  it.each(LARGE)('lints $title in time', { timeout: 60_000 }, ({ code, filename }) => {
    const start = performance.now();
    const messages = lint(code, { filename });
    expect(performance.now() - start).toBeLessThan(LIMIT);
    expect(messages).toEqual([]);
  });

  it.each([`f('x'${'.repeat(200)'.repeat(6)});`, `f('x'${".replaceAll('x', 'x'.repeat(200))".repeat(6)});`])(
    'survives text that multiplies: %s',
    (code) => {
      expect(lint(code)).toEqual([]);
    },
  );
});

describe('remembered values', () => {
  it('reads a token file again after it changes', () => {
    const path = join(folder, 'tokens.css');
    const code = `const a = 'var(--brand)';`;
    writeFileSync(path, ':root { --other: 1px; }');
    expect(messageIds(lint(code, { tokensFiles: [path] }))).toEqual([MessageId.UnknownToken]);

    writeFileSync(path, ':root { --brand: 1px; }');
    utimesSync(path, new Date(), new Date(Date.now() + 5000));
    expect(lint(code, { tokensFiles: [path] })).toEqual([]);
  });

  it('keeps apart what a function gives back for each argument', () => {
    const code = `const hex = (x) => '#' + x;\nf(hex('add-item'));\nf(hex('ff0000'));\nf(hex('list'));`;
    expect(lint(code).map(({ line }) => line)).toEqual([3]);
  });

  it('still treats a colour from a function as a possible variant name on a second reading', () => {
    const code = `const tone = () => 'green';\nconst picked = tone();\nconst a = { color: picked };\nconst b = { color: picked };`;
    expect(lint(code)).toEqual([]);
  });

  it('places findings after comments on the right line and column', () => {
    const code = `/* a\n b */\n/* eslint-disable-next-line */\na { color: red; }\n/* c */ b { color: red; }`;
    const [message, ...rest] = lint(code, { filename: 'sample.css' });
    expect(rest).toEqual([]);
    expect(message).toMatchObject({ line: 5, column: 13 });
  });
});
