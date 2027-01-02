# CSS

[← All stacks](../../README.md#pick-your-stack)

Checks `.css` files, including CSS Modules. The preset brings its own parser, so there is nothing else to install.

## 1. Install

```sh
npm install --save-dev eslint eslint-plugin-token-guard
```

## 2. Configure

Add the `css` preset to your config. The `recommended` preset covers your scripts; if you use [React](react.md) or [Astro](astro.md), keep the preset from that guide instead.

```js
// eslint.config.mjs
import tokenGuard from 'eslint-plugin-token-guard';

export default [
  ...tokenGuard.configs.recommended,
  ...tokenGuard.configs.css,
  { settings: { 'token-guard': { tokensFiles: ['src/styles/tokens.css'] } } },
];
```

Token files are not checked, since that is where literal values belong.

## 3. Run

```sh
npx eslint src
```

CSS that cannot be parsed fails the run.

## What to write instead

| ❌ Rejected | ✅ Accepted |
| --- | --- |
| `color: tomato;` | `color: var(--color-danger);` |
| `margin: 13px;` | `margin: var(--space-3);` |
| `font-family: Lobster;` | `font-family: var(--font-body);` |
| `padding: var(--text-display);` (a type token as spacing) | `padding: var(--space-4);` |
| `color: var(--color-nope);` (not declared anywhere) | A token from your token file |

## Common cases

### Breakpoints

Media queries cannot use CSS variables. The `breakpoint` category is off by default; if you turn it on, list the widths you allow:

```js
{
  settings: { 'token-guard': { tokensFiles: ['src/styles/tokens.css'], breakpoints: ['48rem', '64rem'] } },
  rules: { 'token-guard/no-literal-css': ['error', { check: { breakpoint: true } }] },
}
```

### Variables from a library

Declare them, so they are not reported as unknown. A trailing `*` matches a prefix:

```js
{ settings: { 'token-guard': { externalVariables: ['--sl-*'] } } }
```

### One exception

```css
/* eslint-disable-next-line token-guard/no-literal-css -- hairline, the same at every scale */
.divider { border-width: 1px; }
```

To accept a value everywhere, use `allowValues: ['1px']` on `no-literal-css`.

### Every category

Add `...tokenGuard.configs.strict` after the `css` preset to check shadows, stacking, timings, breakpoints and effects as well. It applies to your scripts too.

### With `@eslint/css`

If you already use [`@eslint/css`](https://github.com/eslint/css), leave the `css` preset out and turn the rule on in your own block:

```js
// eslint.config.mjs
import css from '@eslint/css';
import tokenGuard from 'eslint-plugin-token-guard';

export default [
  {
    files: ['**/*.css'],
    plugins: { css, 'token-guard': tokenGuard },
    language: 'css/css',
    rules: { 'token-guard/no-literal-css': 'error' },
  },
  { settings: { 'token-guard': { tokensFiles: ['src/styles/tokens.css'] } } },
];
```

To check your scripts too, add `...tokenGuard.configs.recommended` at the start of the list.

## If something goes wrong

| Symptom | Fix |
| --- | --- |
| `.css` files are not checked | Add the `css` preset |
| `Key "languageOptions": Unexpected key "parser"` | The `css` preset and `@eslint/css` cover the same files; keep one |
| A variable is reported as unknown | Add its file to `tokensFiles`, or its name to `externalVariables` |
| An option works in scripts but not in CSS | Set it on `no-literal-css` too: each rule has its own options |

## Next

- [`no-literal-css`](../rules/no-literal-css.md), the rule in full
- [Options](../../README.md#configuration) and [troubleshooting](../../README.md#troubleshooting)
- [Using it with coding agents](../../README.md#using-it-with-coding-agents)
