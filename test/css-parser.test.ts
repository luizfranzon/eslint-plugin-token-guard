import css from '@eslint/css';
import { ESLint, type Linter } from 'eslint';
import { describe, expect, it } from 'vitest';
import plugin from '../src/index.js';

async function lint(code: string, config: Linter.Config[] = plugin.configs.css) {
  const eslint = new ESLint({ overrideConfigFile: true, overrideConfig: config });
  const [result] = await eslint.lintText(code, { filePath: 'sample.css' });
  return result?.messages ?? [];
}

const lines = async (code: string) => {
  const messages = await lint(code);
  return messages.map((message) => [message.ruleId, message.line]);
};

const RULE = 'token-guard/no-literal-css';

describe('css preset without @eslint/css', () => {
  it('reports on the line of the declaration', async () => {
    expect(await lines('a {\r\n  color: tomato;\r\n}\r\n')).toEqual([[RULE, 2]]);
  });

  it('accepts an empty file and clean CSS', async () => {
    expect(await lines('')).toEqual([]);
    expect(await lines('a { color: var(--color-text); }')).toEqual([]);
  });

  it.each([
    `/* eslint-disable ${RULE} */\na { color: red; }`,
    `a {\n  /* eslint-disable-next-line ${RULE} -- brand asset */\n  color: red;\n}`,
    `a { color: red; } /* eslint-disable-line ${RULE} */`,
    `/* eslint-disable */\na { color: red; }`,
  ])('honours %j', async (code) => {
    expect(await lines(code)).toEqual([]);
  });

  it('reports again after eslint-enable', async () => {
    const code = `/* eslint-disable */\na { color: red; }\n/* eslint-enable */\nb { color: red; }`;
    expect(await lines(code)).toEqual([[RULE, 4]]);
  });

  it('does not take text inside a string or url() for a comment', async () => {
    const code = `a::after { content: "/* eslint-disable */"; }\nb { background: url(/*.png); color: red; }`;
    expect(await lines(code)).toEqual([[RULE, 2]]);
  });

  it('can be told to ignore directives', async () => {
    const config = [...plugin.configs.css, { linterOptions: { noInlineConfig: true } }];
    const messages = await lint('/* eslint-disable */\na { color: red; }', config);
    expect(messages.map((message) => message.ruleId)).toContain(RULE);
  });

  it('fails on CSS it cannot read', async () => {
    const [message] = await lint('a { color: red;');
    expect(message).toMatchObject({ fatal: true, line: 1 });
    expect(message?.message).toContain('Parsing error');
  });

  it('stays out of the way of the JavaScript rules', async () => {
    const config = [...plugin.configs.recommended, ...plugin.configs.css];
    const messages = await lint('a { color: red; }', config);
    expect(messages.map((message) => message.ruleId)).toEqual([RULE]);
  });
});

describe('with @eslint/css', () => {
  it('works by enabling the rule, without the preset', async () => {
    const config: Linter.Config[] = [
      {
        files: ['**/*.css'],
        plugins: { css: css as never, 'token-guard': plugin as never },
        language: 'css/css',
        rules: { [RULE]: 'error' },
      },
    ];
    const messages = await lint('a { color: red; }', config);
    expect(messages.map((message) => message.ruleId)).toEqual([RULE]);
  });
});
