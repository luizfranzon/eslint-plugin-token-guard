import * as astroParser from 'astro-eslint-parser';
import { Linter, RuleTester } from 'eslint';
import { describe, expect, it } from 'vitest';
import plugin, { MessageId, RuleName } from '../src/index.js';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } });
const repeated = { messageId: MessageId.RepeatedBr };

tester.run(RuleName.NoRepeatedBr, plugin.rules[RuleName.NoRepeatedBr], {
  valid: [
    'const a = <p>one<br />two<br />three</p>;',
    'const a = <p><br /></p>;',
    'const a = <p><br />&nbsp;text<br /></p>;',
    'const a = <p><Br /><Br /></p>;',
    'const a = <br />;',
  ],
  invalid: [
    { code: 'const a = <p><br /><br /></p>;', errors: [repeated] },
    { code: 'const a = <p><br /> <br /> <br /></p>;', errors: [repeated] },
    { code: 'const a = <p><br />{/* gap */}<br /></p>;', errors: [repeated] },
    { code: 'const a = <><br /><br />x<br /><br /></>;', errors: [repeated, repeated] },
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
        rules: { 'token-guard/no-repeated-br': 'warn' },
      },
    ],
    { filename: 'page.astro' },
  );

describe('no-repeated-br in Astro files', () => {
  it('warns at the first break of a run, also at the top level', () => {
    const messages = lint('<p>a</p>\n<br />\n<br />\n<div>\n  <br /><!-- x -->\n  <br />\n</div>\n');
    expect(messages.map(({ line, severity }) => [line, severity])).toEqual([
      [2, 1],
      [5, 1],
    ]);
  });

  it('accepts the comment the message recommends', () => {
    const directive = '{/* eslint-disable-next-line token-guard/no-repeated-br -- address */}';
    expect(lint(`<div>\n  ${directive}\n  <br />\n  <br />\n</div>\n`)).toEqual([]);
  });

  it('is a warning in the recommended config', () => {
    const [config] = plugin.configs.recommended;
    expect(config?.rules?.['token-guard/no-repeated-br']).toBe('warn');
  });
});
