# JavaScript

[← All stacks](../../README.md#pick-your-stack)

Checks `.js`, `.mjs` and `.cjs` files. ESLint reads them by default, so no parser is needed. For `.jsx`, follow the [React guide](react.md).

## 1. Install

```sh
npm install --save-dev eslint eslint-plugin-token-guard
```

## 2. Configure

```js
// eslint.config.mjs
import tokenGuard from 'eslint-plugin-token-guard';

export default [
  ...tokenGuard.configs.recommended,
  { settings: { 'token-guard': { tokensFiles: ['src/styles/tokens.css'] } } },
];
```

Change `tokensFiles` to the files where your tokens are. Paths are relative to where ESLint runs.

## 3. Run

```sh
npx eslint src
```

## What to write instead

| ❌ Rejected | ✅ Accepted |
| --- | --- |
| `const brand = '#3b4cca';` | `const brand = 'var(--color-primary)';` |
| `const title = { fontSize: 14 };` | `const title = { fontSize: 'var(--text-title)' };` |
| `el.style.display = 'none';` | `el.classList.add('is-hidden');` |
| `el.style.color = 'tomato';` | `el.style.color = 'var(--color-danger)';` |

## Common cases

### Passing a runtime value to CSS

Set a custom property and use it in the stylesheet:

```js
el.style.setProperty('--progress', `${ratio}`);
```

### Canvas and chart libraries

They need the real value, not `var()`. Read it from the token:

```js
const styles = getComputedStyle(document.documentElement);
ctx.fillStyle = styles.getPropertyValue('--color-primary');
```

### Stylesheets

Add the [CSS](css.md) or [SCSS](scss.md) preset to check those files too.

## Next

- [Rules](../../README.md#rules), [options](../../README.md#configuration) and [troubleshooting](../../README.md#troubleshooting)
- [Using it with coding agents](../../README.md#using-it-with-coding-agents)
