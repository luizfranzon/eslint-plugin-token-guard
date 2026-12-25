import tsParser from '@typescript-eslint/parser';
import { ESLint } from 'eslint';
import astro from 'eslint-plugin-astro';
import { describe, expect, it } from 'vitest';
import plugin, { RuleId } from '../src/index.js';

// The recommended config, next to eslint-plugin-astro, as a consumer would set it up.
const eslint = new ESLint({
  overrideConfigFile: true,
  overrideConfig: [
    ...astro.configs.recommended,
    { files: ['**/*.astro'], languageOptions: { parserOptions: { parser: tsParser } } },
    ...plugin.configs.recommended,
    { settings: { 'token-guard': { tokensFiles: ['src/styles/tokens.css'] } } },
  ],
});

async function reportedRules(code: string) {
  const [result] = await eslint.lintText(code, { filePath: 'Sample.astro' });
  expect(result?.fatalErrorCount).toBe(0);
  return result?.messages.map((message) => message.ruleId);
}

describe('Astro files', () => {
  it.each([
    ['inline style in the template', '<p style="display:none">x</p>', RuleId.NoInlineStyle],
    ['colour attribute', '<svg><path fill="red" /></svg>', RuleId.NoLiteralValues],
    [
      'literal in the frontmatter',
      "---\nconst brand = '#ff0000';\n---\n<p>{brand}</p>",
      RuleId.NoLiteralValues,
    ],
    [
      'literal in a client script',
      "<script>\n  const gap = '12px';\n  console.log(gap);\n</script>",
      RuleId.NoLiteralValues,
    ],
  ])('reports %s', async (_name, code, rule) => {
    expect(await reportedRules(code)).toContain(rule);
  });

  it('tells the reader what to do and where the tokens are', async () => {
    const [result] = await eslint.lintText('<p style="display:none">x</p>', { filePath: 'Sample.astro' });
    const message = result?.messages[0]?.message;
    expect(message).toContain('Why:');
    expect(message).toContain('Fix:');
    expect(message).toContain('src/styles/tokens.css');
  });

  it('leaves page text and anchors alone', async () => {
    const code = '<a href="#add">10px of #fff</a>';
    expect(await reportedRules(code)).toEqual([]);
  });

  it('checks <style> blocks with the CSS rule', async () => {
    const code = '<style>\n  a { color: #fff; }\n</style>';
    expect(await reportedRules(code)).toEqual(['token-guard/no-literal-css']);
  });
});
