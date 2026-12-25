<div align="center">

<img src="icon-var.png" alt="token-guard logo" width="140" height="140" />

# eslint-plugin-token-guard

**Guardrails that keep AI coding agents on your design system.**

Rejects hardcoded colours, sizes, fonts and inline styles, and tells the agent how to fix each one with your design tokens. Works just as well for people.

![ESLint 9+](https://img.shields.io/badge/ESLint-9%2B-4B32C3?logo=eslint&logoColor=white)
![Written in TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Works with Astro and React](https://img.shields.io/badge/works%20with-Astro%20%C2%B7%20React-3b4cca)
![MIT licence](https://img.shields.io/badge/licence-MIT-green)

[Quick start](#quick-start) · [Setup](#setup-by-project) · [Presets](#presets) · [Configuration](#configuration) · [Agents](#using-it-with-coding-agents) · [Troubleshooting](#troubleshooting) · [Contributing](#contributing)

</div>

---

<table>
<tr>
<th>❌ Rejected</th>
<th>✅ Accepted</th>
</tr>
<tr>
<td>

```jsx
const brand = '#3b4cca';
<path fill="red" />;
<div style={{ padding: 16 }} />;
```

</td>
<td>

```jsx
const brand = 'var(--color-primary)';
<path fill="currentColor" />;
<div className="card" />;
```

</td>
</tr>
</table>

## How it works

1. **You keep design values in token files**, for example CSS custom properties.
2. **The plugin reads your code** as a syntax tree, so it can tell a value from page text: `const gap = '12px'` is reported, `<p>12px</p>` is not.
3. **Each report explains the fix**: what is wrong, why it matters, how to fix it and which shortcut not to take.

```
error  Hardcoded colour "#FFFFFF". Why: a literal colour cannot be themed or changed in
one place. Fix: use var(--color-<role>) from src/styles/tokens.css, choosing the token by
its job (...). Tokens with this value: var(--color-on-primary), var(--color-surface)
                                                        token-guard/no-literal-values
```

There are four rules:

| Rule | Rejects |
| --- | --- |
| [`token-guard/no-literal-values`](docs/rules/no-literal-values.md) | Hex and functional colours, sizes such as `12px`, literal font settings, colour attributes such as `fill="red"` |
| [`token-guard/no-inline-style`](docs/rules/no-inline-style.md) | `style` attributes, writes to `el.style`, `setAttribute('style', …)`, CSS inside strings |
| [`token-guard/no-literal-css`](docs/rules/no-literal-css.md) | Literal values in Astro `<style>` blocks and `.css` files |
| [`token-guard/no-repeated-br`](docs/rules/no-repeated-br.md) | Warns about repeated `<br>` used as spacing |

## Quick start

Requires ESLint 9 or later (flat config).

```sh
npm install --save-dev eslint eslint-plugin-token-guard
```

Create your tokens, if you do not have them yet:

```css
/* src/styles/tokens.css */
:root {
  --color-primary: #3b4cca;
  --space-4: 1rem;
}
```

Add the plugin and tell it where the tokens are:

```js
// eslint.config.mjs
import tokenGuard from 'eslint-plugin-token-guard';

export default [
  ...tokenGuard.configs.recommended,
  { settings: { 'token-guard': { tokensFiles: ['src/styles/tokens.css'] } } },
];
```

Run it:

```sh
npx eslint src
```

`tokensFiles` is optional, and paths are relative to where ESLint runs. With it, the plugin:

- skips those files, since that is where literal values belong;
- names them in the messages;
- suggests the tokens that hold a reported value, from `--name: value` pairs.

## Setup by project

ESLint only reads `.js`, `.mjs` and `.cjs` unless the config says otherwise. Pick the block for your project.

### JavaScript

The quick start is enough.

### React with TypeScript

```sh
npm install --save-dev @typescript-eslint/parser
```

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

The `react` preset accepts `style={{ '--progress': value }}`, the usual way to pass a dynamic value to CSS.

### Astro

```sh
npm install --save-dev eslint-plugin-astro @typescript-eslint/parser
```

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

It checks the template, the frontmatter and client `<script>` blocks.

## Presets

| Preset | Colour, size, font, inline style | Shadow, `z-index`, duration, breakpoint | Extra |
| --- | --- | --- | --- |
| `recommended` | yes | no | |
| `strict` | yes | yes | |
| `react` | yes | no | `style` may set CSS variables |
| `astro` | yes | no | Covers `.astro` and script files; accepts `client:media` |
| `css` | yes | no | Only `no-literal-css`, for `.css` files ([setup](docs/rules/no-literal-css.md#setup)) |

To be strict in an Astro or React project, list `strict` after the other preset. When both presets give options to the same rule, the later one wins: `strict` after `astro` drops the `client:media` exception, so add it back through `ignoreAttributes` if you use it.

## Configuration

Change a rule after the preset. You only write what differs from the default.

```js
export default [
  ...tokenGuard.configs.recommended,
  {
    rules: {
      'token-guard/no-literal-values': [
        'error',
        {
          check: { font: false, zIndex: true },
          units: ['px', 'rem'],
          allowValues: ['1px'],
          ignoreAttributes: ['data-test-id'],
          colorProps: ['tint'],
          messages: { color: 'Use a colour from {{tokensFiles}}.{{suggestion}}' },
        },
      ],
      'token-guard/no-inline-style': ['warn', { allowCssVariables: true }],
    },
  },
];
```

| Option | Use it when |
| --- | --- |
| `check` | A category does not apply to your project, or you want one that is off by default |
| `units` | You accept some units, for example `em` |
| `allowValues` | A specific value is fine everywhere, such as a `1px` border |
| `ignoreAttributes` | An attribute or object key holds text that looks like a value |
| `colorProps` | Your components take colours through props |
| `messages` | You want to point to your own guide or use another language |
| `allowCssVariables` | You pass dynamic values to CSS through custom properties |

Every option and message id is described in the page of each rule: [no-literal-values](docs/rules/no-literal-values.md) and [no-inline-style](docs/rules/no-inline-style.md).

### Adopting it in an existing project

Start with `warn`, fix file by file, then switch to `error`:

```js
{ rules: { 'token-guard/no-literal-values': 'warn', 'token-guard/no-inline-style': 'warn' } }
```

## CSS files

Astro `<style>` blocks are checked out of the box. For `.css` files, add ESLint's CSS language:

```sh
npm install --save-dev @eslint/css
```

```js
// eslint.config.mjs
import css from '@eslint/css';
import tokenGuard from 'eslint-plugin-token-guard';

export default [
  { files: ['**/*.css'], plugins: { css }, language: 'css/css' },
  ...tokenGuard.configs.css,
];
```

SCSS and Less still need another tool, such as [Stylelint](https://stylelint.io).

## Using it with coding agents

Agents fix what a check reports, so make the check part of their loop:

1. Add a script, such as `"lint": "eslint src --no-inline-config"`. The flag ignores `eslint-disable` comments.
2. In your `AGENTS.md` or `CLAUDE.md`, ask the agent to run it before finishing and not to edit the lint config.
3. Run it in CI, where the agent cannot skip it.

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| `.tsx` or `.jsx` files are not checked | The config has no `files` entry for them; see [setup](#setup-by-project) |
| `Parsing error` on a `.ts` file | `@typescript-eslint/parser` is not configured |
| Token files are reported | `tokensFiles` is missing, or the path is not relative to where ESLint runs |
| No token suggestion | The value differs from the token (`16px` and `1rem` are not converted), or the file does not use `--name: value` |
| Text such as `'Order #1234'` is reported as a colour | `#1234` is a valid hex colour; add it to `allowValues` |

## Limits

- SCSS and Less are not checked.
- Vue and Svelte templates and styles are not checked.
- A named colour is caught when the name holding it talks about colour (`brandColor = 'tomato'`, `color: 'red'`); `const x = 'tomato'` passes.
- Values are worked out only from what the source states: literals, `const` bindings and simple string operations. Imports and runtime data are not followed.
- SVG files are not read.
- It does not check that a `var(--token)` you use exists.

## Contributing

Contributions are welcome. You need Node 22 or later.

```sh
git clone https://github.com/luizfranzon/eslint-plugin-token-guard.git
cd eslint-plugin-token-guard
npm install
```

Before committing, run:

```sh
npm run validate
```

It formats the code, then runs the linter, type check, Knip and the tests. Commit whatever the formatter changed, then open a pull request. CI runs `npm run check`, the same list without rewriting files.

Please add a test for every change in behaviour: rule cases go in `test/rules.test.ts` or `test/options.test.ts`, and helper tests in `test/unit/`.

## Licence

MIT
