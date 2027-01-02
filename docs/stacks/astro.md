# Astro

[← All stacks](../../README.md#pick-your-stack)

Checks every part of an `.astro` file: the frontmatter, the template, client `<script>` blocks and `<style>` blocks, including `<style lang="scss">`. Also checks `.ts`, `.tsx`, `.js` and `.jsx` files.

## 1. Install

```sh
npm install --save-dev eslint eslint-plugin-token-guard eslint-plugin-astro @typescript-eslint/parser
```

## 2. Configure

```js
// eslint.config.mjs
import tsParser from '@typescript-eslint/parser';
import astro from 'eslint-plugin-astro';
import tokenGuard from 'eslint-plugin-token-guard';

export default [
  ...astro.configs.recommended,
  { files: ['**/*.astro'], languageOptions: { parserOptions: { parser: tsParser } } },
  { files: ['**/*.{ts,tsx}'], languageOptions: { parser: tsParser } },
  ...tokenGuard.configs.astro,
  { settings: { 'token-guard': { tokensFiles: ['src/styles/tokens.css'] } } },
];
```

Change `tokensFiles` to the files where your tokens are. Paths are relative to where ESLint runs.

If you have `.jsx` islands, add this line before the `astro` preset:

```js
{ files: ['**/*.jsx'], languageOptions: { parserOptions: { ecmaFeatures: { jsx: true } } } },
```

## 3. Run

```sh
npx eslint src
```

## What to write instead

| Where | ❌ Rejected | ✅ Accepted |
| --- | --- | --- |
| Frontmatter | `const brand = '#3b4cca';` | `const brand = 'var(--color-primary)';` |
| Template | `<p style="display:none">` | `<p class="hidden">` |
| Template | `<path fill="red" />` | `<path fill="currentColor" />` |
| `<script>` | `el.style.display = 'none';` | `el.classList.add('is-hidden');` |
| `<style>` | `a { color: #fff; }` | `a { color: var(--color-surface); }` |

Page text is left alone: `<p>12px</p>` is fine.

## Common cases

### Dynamic values

Pass the value through a custom property, and do the styling in `<style>`:

```astro
---
const { value } = Astro.props;
---
<div class="bar" style={{ '--progress': value }}></div>

<style>
  .bar { width: calc(var(--progress) * 1%); }
</style>
```

### `client:media`

The `astro` preset accepts a literal width there, as in `<Menu client:media="(max-width: 50em)" />`, because a media query cannot use a CSS variable.

### Repeated `<br>`

It is a warning. When the content needs the breaks, say why above the first one:

```astro
{/* eslint-disable-next-line token-guard/no-repeated-br -- postal address */}
<br />
<br />
```

### Global stylesheets

`<style>` blocks need nothing else. For separate files, add the [CSS](css.md) or [SCSS](scss.md) preset.

## If something goes wrong

| Symptom | Fix |
| --- | --- |
| `Parsing error` on TypeScript in the frontmatter | Add the `**/*.astro` entry with `parserOptions.parser`, as in the config above |
| `Parsing error` in a `.ts` or `.tsx` file | Add the `**/*.{ts,tsx}` entry |
| `.css` or `.scss` files are not checked | Add the preset for them: [CSS](css.md), [SCSS](scss.md) |

## Next

- [Rules](../../README.md#rules), [options](../../README.md#configuration) and [troubleshooting](../../README.md#troubleshooting)
- [Using it with coding agents](../../README.md#using-it-with-coding-agents)
