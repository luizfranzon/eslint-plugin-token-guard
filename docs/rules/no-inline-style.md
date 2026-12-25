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

## Options

```js
'token-guard/no-inline-style': ['error', { allowCssVariables: false, messages: {} }]
```

| Option | Meaning |
| --- | --- |
| `allowCssVariables` | Accept `style` that only sets custom properties: `style={{ '--progress': value }}`, `style="--x: 1"`, `el.style.setProperty('--x', value)` |
| `messages` | Replace a message, by id: `inlineAttribute`, `inlineScript`. Placeholder: `{{tokensFiles}}` |
