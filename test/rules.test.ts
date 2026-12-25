import { RuleTester } from 'eslint';
import { describe, it } from 'vitest';
import plugin, { MessageId, RuleName } from '../src/index.js';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({ languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } });

tester.run(RuleName.NoLiteralValues, plugin.rules[RuleName.NoLiteralValues], {
  valid: [
    "const a = 'var(--color-text)';",
    "const a = <a href='#add'>x</a>;",
    "document.querySelector('#add');",
    "const a = <img sizes='(min-width: 768px) 50vw' />;",
    "const a = <path fill='currentColor' />;",
    "const a = <path fill='url(#gradient)' />;",
    'const a = <p>10px of #fff is plain text</p>;',
    "const a = { fontSize: 'var(--text-body)' };",
    "const a = 'issue &#123; and /page#abc';",
  ],
  invalid: [
    { code: "const brand = '#ff0000';", errors: [{ messageId: MessageId.Color }] },
    { code: "const c = 'rgb(0 0 0)';", errors: [{ messageId: MessageId.Color }] },
    { code: "const gap = '12px';", errors: [{ messageId: MessageId.Size }] },
    { code: 'const gap = `${n} 2rem`;', errors: [{ messageId: MessageId.Size }] },
    { code: "const border = '1px solid #000';", errors: 2 },
    { code: "const a = <path fill='red' />;", errors: [{ messageId: MessageId.Color }] },
    { code: "const a = <text font-size='14' />;", errors: [{ messageId: MessageId.Font }] },
    { code: 'const a = { fontWeight: 700 };', errors: [{ messageId: MessageId.Font }] },
    { code: "const a = { 'font-family': 'Arial' };", errors: [{ messageId: MessageId.Font }] },
  ],
});

tester.run(RuleName.NoInlineStyle, plugin.rules[RuleName.NoInlineStyle], {
  valid: [
    "el.classList.add('open');",
    "const a = <p class='x' />;",
    'const s = theme.style;',
    "el.setAttribute('class', x);",
  ],
  invalid: [
    { code: "const a = <p style='display:none' />;", errors: [{ messageId: MessageId.InlineAttribute }] },
    { code: 'el.style.color = x;', errors: [{ messageId: MessageId.InlineScript }] },
    { code: "el.style.setProperty('a', b);", errors: [{ messageId: MessageId.InlineScript }] },
    { code: 'el.style = x;', errors: [{ messageId: MessageId.InlineScript }] },
    { code: "el.setAttribute('style', x);", errors: [{ messageId: MessageId.InlineScript }] },
  ],
});

const color = { messageId: MessageId.Color };
const size = { messageId: MessageId.Size };
const font = { messageId: MessageId.Font };
const inline = { messageId: MessageId.InlineScript };

tester.run('no-literal-values: review regressions', plugin.rules[RuleName.NoLiteralValues], {
  valid: [
    "const a = <Button color='primary' />;",
    "const a = { href: '#add' };",
    "const a = <a href={'#add'}>x</a>;",
    "const a = location.hash === '#add';",
    'document.querySelector(`#add`);',
    "const a = <path fill='context-fill' />;",
    "const a = { fontWeight: 'unset' };",
    'const a = { [fontSize]: 1 };',
  ],
  invalid: [
    { code: "const a = <path fill={'red'} />;", errors: [color] },
    { code: "const a = <path fill={dark ? 'red' : 'blue'} />;", errors: [color, color] },
    { code: 'const a = <text fontSize={14} />;', errors: [font] },
    { code: 'const a = { fontWeight: bold ? 700 : 400 };', errors: [font, font] },
    { code: 'const a = { fontFamily: `Arial` };', errors: [font] },
    { code: "const offset = '-12px';", errors: [size] },
    { code: "const a = <path fill='var(--brand, #ff0000)' />;", errors: [color] },
    { code: "const a = { fontSize: 'var(--x, 12px)' };", errors: [size] },
    { code: "const a = <Button color='#fff' />;", errors: [color] },
    { code: "const c = 'color(display-p3 1 0 0)';", errors: [color] },
  ],
});

tester.run('no-inline-style: review regressions', plugin.rules[RuleName.NoInlineStyle], {
  valid: [
    'const c = theme.style.primary;',
    "if (el.style.display === 'none') hide();",
    'props.style.toString();',
    'variants[style] = x;',
    'Object.assign(target, el.style);',
  ],
  invalid: [
    { code: 'Object.assign(el.style, values);', errors: [inline] },
    { code: "el.setAttributeNS(null, 'style', x);", errors: [inline] },
    { code: "el['style'].color = x;", errors: [inline] },
    { code: "el.style.removeProperty('color');", errors: [inline] },
  ],
});
