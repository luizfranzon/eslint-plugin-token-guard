# token-guard/no-inline-style

Rejects `style` attributes and styles set from script.

```js
// fails
<p style="display:none" />;
el.style.display = 'none';
el.style.setProperty('--brand', 'tomato');

// passes
<p class="hidden" />;
el.classList.add('is-active');
el.style.color = 'var(--color-text)';
el.style.setProperty('--progress', `${ratio}`);
```

## Indirect writes

Also reported:

```js
const s = el.style; s.color = x; // and const { style } = el
el['sty' + 'le'].color = x;
el.animate([{ opacity: 0 }], 200);
function paint(s) { s.color = x; } paint(el.style); // or a parameter typed CSSStyleDeclaration
(el.style as any).color = x; // types do not hide a write
Reflect.set(el.style, 'color', x);
$(el).css('color', x);
createElement('p', { style: { display: x } }); // and cloneElement
el.attributeStyleMap.set('margin', x);
sheet.insertRule(css); // and replaceSync
document.createElement('style');
el.innerHTML = '<b style="color: red">x</b>'; // any string carrying CSS, data URLs included
const a = <p {...{ style: 'margin: 0' }} />;
```

## Angular

```html
<!-- fails -->
<p style="display: none"></p>
<p [style.color]="tone" [ngStyle]="styles"></p>

<!-- passes -->
<p [class.is-open]="open" [style.--progress]="value"></p>
```

`host: { '[style.color]': '…' }`, `@HostBinding('style.color')` and `renderer.setStyle(el, 'color', x)` are reported too. Setup: [Angular](../stacks/angular.md).

## Options

```js
'token-guard/no-inline-style': ['error', { allowCssVariables: true, messages: {} }]
```

| Option | Meaning |
| --- | --- |
| `allowCssVariables` | On by default. Accepts `style` that only sets custom properties (`style={{ '--progress': value }}`, `style="--x: 1"`, `el.style.setProperty('--x', value)`) and script writes of a token (`el.style.color = 'var(--color-text)'`). A literal value in them, such as `--brand: tomato`, is still reported: only runtime values, tokens, whole multiples of a token (`calc(var(--space-4) * 2)`) and plain numbers or percentages pass. The object may have a type (`{ '--x': value } as CSSProperties`) or come from a `const` used only as an attribute |
| `messages` | Replace a message, by id: `inlineAttribute`, `inlineScript`, `inlineMarkup`. Placeholder: `{{tokensFiles}}` |
