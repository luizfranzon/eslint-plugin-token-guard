# token-guard/no-inline-style

Rejects `style` attributes and styles set from script.

```js
// fails
<p style="display:none" />;
el.style.color = 'var(--color-text)';

// passes
<p class="hidden" />;
el.classList.add('is-active');
```

## Indirect writes

Also reported:

```js
const s = el.style; s.color = x; // and const { style } = el
el['sty' + 'le'].color = x;
el.animate([{ opacity: 0 }], 200);
el.attributeStyleMap.set('margin', x);
sheet.insertRule(css); // and replaceSync
document.createElement('style');
el.innerHTML = '<b style="color: red">x</b>'; // any string carrying CSS, data URLs included
const a = <p {...{ style: 'margin: 0' }} />;
```

## Options

```js
'token-guard/no-inline-style': ['error', { allowCssVariables: false, messages: {} }]
```

| Option | Meaning |
| --- | --- |
| `allowCssVariables` | Accept `style` that only sets custom properties: `style={{ '--progress': value }}`, `style="--x: 1"`, `el.style.setProperty('--x', value)` |
| `messages` | Replace a message, by id: `inlineAttribute`, `inlineScript`, `inlineMarkup`. Placeholder: `{{tokensFiles}}` |
