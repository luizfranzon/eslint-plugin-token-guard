# React

[← All stacks](../../README.md#pick-your-stack)

Checks components, hooks and scripts in `.tsx`, `.ts`, `.jsx` and `.js` files.

## 1. Install

With TypeScript:

```sh
npm install --save-dev eslint eslint-plugin-token-guard @typescript-eslint/parser
```

With JavaScript only, leave `@typescript-eslint/parser` out.

## 2. Configure

With TypeScript:

```js
// eslint.config.mjs
import tsParser from '@typescript-eslint/parser';
import tokenGuard from 'eslint-plugin-token-guard';

export default [
  { files: ['**/*.{ts,tsx}'], languageOptions: { parser: tsParser } },
  { files: ['**/*.jsx'], languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } },
  ...tokenGuard.configs.react,
  { settings: { 'token-guard': { tokensFiles: ['src/styles/tokens.css'] } } },
];
```

With JavaScript only:

```js
// eslint.config.mjs
import tokenGuard from 'eslint-plugin-token-guard';

export default [
  { files: ['**/*.{js,jsx}'], languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } },
  ...tokenGuard.configs.react,
  { settings: { 'token-guard': { tokensFiles: ['src/styles/tokens.css'] } } },
];
```

Change `tokensFiles` to the files where your tokens are. Paths are relative to where ESLint runs.

**Already have an ESLint config that reads your components?** Keep it, and add only the `tokenGuard` and `settings` lines at the end.

## 3. Run

```sh
npx eslint src
```

## What to write instead

| ❌ Rejected | ✅ Accepted |
| --- | --- |
| `<div style={{ padding: 16 }} />` | `<div className="card" />` |
| `<path fill="red" />` | `<path fill="currentColor" />` |
| `<p className="text-[#ff6600]" />` | `<p className="text-primary" />` |
| `` styled.div`color: tomato;` `` | `` styled.div`color: var(--color-danger);` `` |
| `<div style={{ '--brand': 'tomato' }} />` | `<div style={{ '--progress': value }} />` |

## Common cases

### Dynamic values

Pass the value through a custom property, and do the styling in CSS:

```tsx
<div className="bar" style={{ '--progress': value } as React.CSSProperties} />
```

```css
.bar { width: calc(var(--progress) * 1%); }
```

To forbid this too, set `allowCssVariables: false` on `no-inline-style`.

### Props that take a colour

Colour attributes on HTML and SVG elements are always checked. For your own components, list the props that hold a colour:

```js
{ rules: { 'token-guard/no-literal-values': ['error', { colorProps: ['tint'] }] } }
```

`<Chip tint="tomato" />` is then reported.

### Tailwind

Arbitrary values such as `text-[#ff6600]` are always reported. To also reject the palette that comes with Tailwind, turn on `palette`:

```js
{ rules: { 'token-guard/no-literal-values': ['error', { check: { palette: true } }] } }
```

| ❌ Rejected | ✅ Accepted |
| --- | --- |
| `<p className="text-red-500" />` | `<p className="text-danger" />` |
| `<div className="bg-white/50" />` | `<div className="bg-surface/50" />` |

List the file with your `@theme` in `tokensFiles`: a colour it declares, such as `--color-red-500`, is yours and passes. Colours set in `tailwind.config.js` are not read; list them in `allowValues`, as in `['red-500', 'white']`. For `@apply`, give the same option to `no-literal-css`.

### CSS Modules and other stylesheets

Add the [CSS](css.md) preset for `.css` and `.module.css`, or the [SCSS](scss.md) preset for `.scss`.

## If something goes wrong

| Symptom | Fix |
| --- | --- |
| `.tsx` or `.jsx` files are not checked | Add the `files` entry for them, as in the config above |
| `Parsing error` in a `.ts` or `.tsx` file | Set `@typescript-eslint/parser` for those files |

## Next

- [Rules](../../README.md#rules), [options](../../README.md#configuration) and [troubleshooting](../../README.md#troubleshooting)
- [Using it with coding agents](../../README.md#using-it-with-coding-agents)
