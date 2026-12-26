import tsParser from '@typescript-eslint/parser';
import { RuleTester } from 'eslint';
import { describe, it } from 'vitest';
import plugin, { MessageId, RuleName } from '../src/index.js';

RuleTester.describe = describe;
RuleTester.it = it;

const tester = new RuleTester({
  languageOptions: { parser: tsParser, parserOptions: { ecmaFeatures: { jsx: true } } },
});

const color = { messageId: MessageId.Color };
const size = { messageId: MessageId.Size };
const font = { messageId: MessageId.Font };
const script = { messageId: MessageId.InlineScript };
const attribute = { messageId: MessageId.InlineAttribute };
const markup = { messageId: MessageId.InlineMarkup };

tester.run('no-literal-values: assembled values', plugin.rules[RuleName.NoLiteralValues], {
  valid: [
    "const a = 'Order ' + id;",
    "const a = page + '#' + section;",
    "const a = ['a', 'b'].join('-');",
    "const a = atob('not base64!');",
    "const a = atob('aGVsbG8=');",
    'const a = (255).toString(2);',
    'const a = 13 + 4;',
    'let unit = x; const a = 13 + unit;',
    'const a = b + a; const b = a;',
    "const a = 'Order #1234';",
    "const a = 'see issue #add';",
    'const a = `Ticket #${1234}`;',
  ],
  invalid: [
    { code: "const a = '#' + 'ff6600';", errors: [color] },
    { code: "const hash = '#'; const a = hash + 'ff6600';", errors: [color] },
    { code: "const a = `#${'ff6600'}`;", errors: [color] },
    { code: "const a = ['#', 'ff6600'].join('');", errors: [color] },
    { code: 'const a = String.fromCharCode(35, 102, 54, 48);', errors: [color] },
    { code: "const a = atob('I2ZmNjYwMA==');", errors: [color] },
    { code: 'const a = `#${(0xff6600).toString(16)}`;', errors: [color] },
    { code: 'const space = 13; const a = `${space}px`;', errors: [size] },
    { code: "const unit = 'px'; const a = '13' + unit;", errors: [size] },
    { code: "const a = '13' + 'p' + 'x';", errors: [size] },
    { code: "const a = '#ff6600'; const b = a + '';", errors: [color] },
    { code: "const a = '1px solid #000';", errors: 2 },
    { code: "const a = 'solid #fff';", errors: [color] },
  ],
});

tester.run('no-literal-values: named colours and fonts', plugin.rules[RuleName.NoLiteralValues], {
  valid: [
    "const fruit = 'tomato';",
    "const country = 'Georgia';",
    "const a = { color: 'primary' };",
    "const a = { background: 'var(--color-surface)' };",
    "const fontUrl = '/fonts/brand.woff2';",
    "const a = 'I like Arial a lot';",
    "el.setAttribute('class', 'red');",
    { code: "const brandColor = 'tomato';", options: [{ allowValues: ['tomato'] }] },
    { code: "const brandColor = 'tomato';", options: [{ check: { color: false } }] },
    { code: "const font = 'Arial';", options: [{ check: { font: false } }] },
  ],
  invalid: [
    { code: "const brandColor = 'tomato';", errors: [color] },
    { code: "const a = { color: 'tomato', background: 'rebeccapurple' };", errors: [color, color] },
    { code: "const a = { borderColor: dark ? 'black' : 'white' };", errors: [color, color] },
    { code: "ctx.fillStyle = 'tomato';", errors: [color] },
    { code: "const titleFont = 'Comic Sans MS';", errors: [font] },
    { code: "const a = 'Arial';", errors: [font], name: 'distinct font in a declaration' },
    { code: "const bodyFont = 'Georgia, serif';", errors: [font] },
    { code: "el.setAttribute('bgcolor', 'tomato');", errors: [color] },
    { code: "el.setAttribute('fill', 'red');", errors: [color] },
  ],
});

tester.run('no-inline-style: indirect writes', plugin.rules[RuleName.NoInlineStyle], {
  valid: [
    'const s = el.style; read(s.color);',
    'const { style } = el; read(style);',
    "const { color } = el; color = 'x';",
    'const name = other; el[name].color = x;',
    'text.replace(a, b);',
    'car.animate();',
    'gallery.animate(speed);',
    'map.set(a, b);',
    "document.createElement('div');",
    'const a = <p {...props} />;',
    "const a = <p {...{ title: 'x' }} />;",
    "const a = 'the style = bold';",
    'const a = \'<b class="x">y</b>\';',
    {
      code: "const s = el.style; s.setProperty('--x', y);",
      options: [{ allowCssVariables: true }],
    },
  ],
  invalid: [
    { code: 'const s = el.style; s.color = x;', errors: [script] },
    { code: 'const { style } = el; style.color = x;', errors: [script] },
    { code: 'const s = el.style; Object.assign(s, x);', errors: [script] },
    { code: "el['sty' + 'le'].color = x;", errors: [script] },
    { code: "const p = 'sty'; el[[p, 'le'].join('')].color = x;", errors: [script] },
    { code: "el.setAttribute('st' + 'yle', x);", errors: [script] },
    { code: "el[('sty' + 'le') as 'style'].color = x;", errors: [script] },
    { code: "const k = 'style' as const; el[k!].color = x;", errors: [script] },
    { code: "el[('sty' + 'le') satisfies string].color = x;", errors: [script] },
    { code: "el.attributeStyleMap.set('margin', x);", errors: [script] },
    { code: 'el.animate([{ color: x }], 300);', errors: [script] },
    { code: 'sheet.replaceSync(css);', errors: [script] },
    { code: 'sheet.insertRule(css);', errors: [script] },
    { code: "document.createElement('style');", errors: [script] },
    { code: "const a = <p {...{ style: 'x' }} />;", errors: [attribute] },
    { code: "const k = ['sty', 'le'].join(''); const a = <p {...{ [k]: 'x' }} />;", errors: [attribute] },
    { code: 'el.innerHTML = `<b style="color: ${x}">y</b>`;', errors: [markup] },
    { code: "const a = '<style>h1 {}</style>';", errors: [markup] },
    { code: "const a = <link href='data:text/css,h1{}' />;", errors: [markup] },
  ],
});
