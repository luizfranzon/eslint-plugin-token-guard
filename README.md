<div align="center">

<img src="icon-var.png" alt="token-guard logo" width="140" height="140" />

# eslint-plugin-token-guard

**Guardrails that keep AI coding agents on your design system.**

Rejects hardcoded colours, sizes, fonts and inline styles, in markup, scripts, CSS and SCSS, and tells the agent how to fix each one with your design tokens. Works just as well for people.

![ESLint 9+](https://img.shields.io/badge/ESLint-9%2B-4B32C3?logo=eslint&logoColor=white)
![Written in TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Works with Astro and React](https://img.shields.io/badge/works%20with-Astro%20%C2%B7%20React-3b4cca)
![MIT licence](https://img.shields.io/badge/licence-MIT-green)

[Rules](#rules) · [Quick start](#quick-start) · [Setup](#setup-by-project) · [Presets](#presets) · [Configuration](#configuration) · [Agents](#using-it-with-coding-agents) · [Troubleshooting](#troubleshooting) · [Contributing](#contributing)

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

## Rules

| Rule | In `recommended` | What it reports |
| --- | --- | --- |
| [`no-literal-values`](docs/rules/no-literal-values.md) | error | Literal colours, sizes and fonts in scripts, markup and imported JSON, and invented tokens |
| [`no-literal-css`](docs/rules/no-literal-css.md) | error | The same in Astro `<style>` blocks, `.css` and `.scss` files |
| [`no-inline-style`](docs/rules/no-inline-style.md) | error | Styles written in markup, from script or inside strings |
| [`no-repeated-br`](docs/rules/no-repeated-br.md) | warn | `<br>` repeated to make space |

All names start with `token-guard/`.

### Shortcuts it catches

Agents under pressure to pass a check sometimes disguise a value instead of using a token. These are reported:

```js
const a = '#' + 'ff6600'; // also templates, join(), String.fromCharCode() and atob()
const brandColor = 'tomato';
const titleFont = 'Comic Sans MS';
const b = '0000ff'.padStart(7, '#'); // also concat(), slice(), replace(), +=, push() and eval of literals
const card = { padding: 10 + 3 }; // a bare number under a spacing or radius name
import palette from './palette.json'; // a JSON file holding design values

const c = '#' + (dark ? '000000' : 'ffffff');
const border = 'thin solid tomato';
styled.div`color: tomato;`;
<p className="shadow-[0_0_0_#ff0000]" />;
function Badge({ color = 'tomato' }) {}

const s = el.style;
s.color = x; // alias of el.style
el['sty' + 'le'].color = x;
el.animate([{ opacity: 0 }], 200);
el.innerHTML = '<b style="color: red">x</b>';
el.innerHTML = '<font color="tomato">x</font>';
sheet.replace('a{color:tomato}');
```

```css
a { background: url("data:image/svg+xml,%3Csvg fill='%23ff0000'/%3E"); }
a { color: var(--color-surface); background: var(--color-surface); } /* invisible text */
a { padding: var(--text-display); } /* a type token used as spacing */
a { color: var(--color-nope); } /* a token that does not exist */
a { color: color-mix(in srgb, var(--color-primary) 37%, white); } /* a shade of its own */
@font-face { font-family: Mine; src: url(mine.woff2); } /* a new typeface */
```

```scss
.a { color: #{'tom' + 'ato'}; } // also string.unquote(), string.slice() and nth()
.a { color: color.adjust($brand, $lightness: -7%); } // a shade of its own
.a { margin: $space-4 + 3px; padding: rem(14); }
.a { @include card($background: tomato); }
$colors: map.merge($colors, (primary: #ff6600));
```

### Repeated `<br>`

This one is a warning, because a poem or an address does need its line breaks. The message asks whether the space is really needed, and shows how to keep it when it is. The comment goes above the first `<br>`:

```astro
{/* eslint-disable-next-line token-guard/no-repeated-br -- postal address */}
<br />
<br />
```

To turn the rule off everywhere:

```js
{ rules: { 'token-guard/no-repeated-br': 'off' } }
```

## Quick start

Requires Node 22 or later and ESLint 9 or later (flat config).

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
- suggests the tokens that hold a reported value, from `--name: value` pairs and, in SCSS, from `$name: value`;
- reports a `var(--name)` that none of them declares.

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

`style={{ '--progress': value }}`, the usual way to pass a dynamic value to CSS, is accepted. A literal such as `'--brand': 'tomato'` is not.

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

| Preset | Rules | Categories | Extra |
| --- | --- | --- | --- |
| `recommended` | all four | default | |
| `strict` | all four | every category | |
| `react` | all four | default | Same as `recommended`, named for React projects |
| `astro` | all four | default | Covers `.astro` and script files; accepts `client:media` |
| `css` | `no-literal-css` | default | For `.css` files ([setup](#css-files)) |
| `scss` | `no-literal-css` | default | For `.scss` files ([setup](#scss)) |

In every preset `no-repeated-br` is a warning and the other rules are errors.

To be strict in an Astro or React project, list `strict` after the other preset. When both presets give options to the same rule, the later one wins: `strict` after `astro` drops the `client:media` exception, so add it back through `ignoreAttributes` if you use it.

## Configuration

Change a rule after the preset. You only write what differs from the default.

`no-literal-values` and `no-literal-css` take the same options, but **each rule is configured on its own**. Share an object to keep them equal:

```js
// eslint.config.mjs
const values = {
  check: { effects: true, breakpoint: true },
  units: ['px', 'rem'],
  allowValues: ['1px'],
};

export default [
  ...tokenGuard.configs.recommended,
  {
    rules: {
      'token-guard/no-literal-values': ['error', { ...values, colorProps: ['tint'] }],
      'token-guard/no-literal-css': ['error', values],
      'token-guard/no-inline-style': ['error', { allowCssVariables: false }],
      'token-guard/no-repeated-br': 'off',
    },
  },
];
```

### Categories

Switch them with `check`.

| Category | Default | Reports | Rules |
| --- | --- | --- | --- |
| `color` | on | Hex, colour functions, named colours; in CSS also system colours, data URLs, invisible text and `color-mix()` with uneven amounts (not a step of 5%) | both |
| `size` | on | Numbers with a fixed unit, such as `12px` | both |
| `font` | on | Literal family, size and weight; in CSS also the `font` shorthand, remote `@import` and `@font-face` outside a token file | both |
| `tokenRole` | on | A token used against its name | CSS |
| `unknownToken` | on | `var(--name)` that neither a token file nor the current file declares. Needs CSS token files | both |
| `shadow` | off | Literal shadows | both |
| `zIndex` | off | Literal stacking numbers | both |
| `duration` | off | Literal timings | both |
| `breakpoint` | off | Literal breakpoints | both |
| `tokenMath` | off | A token times a fraction, fractional viewport and container units, `fr` above 12 | CSS |
| `effects` | off | Colour filters such as `hue-rotate`, `brightness`, `contrast` and `invert`, partial `opacity`, `scale`, `zoom` | CSS |

The `strict` preset turns all of them on.

### Options

| Option | Rules | Default | Use it when |
| --- | --- | --- | --- |
| `check` | both | see above | A category does not apply to your project, or you want one that is off |
| `units` | both | `px`, `rem`, `em`, `pt`, `pc`, `cm`, `mm`, `in`, `Q`, `ch`, `ex`, `cap`, `ic`, `rch`, `rex`, `rcap`, `ric` | You accept some units, for example `em` |
| `allowValues` | both | none | A specific value is fine everywhere, such as a `1px` border |
| `ignoreAttributes` | `no-literal-values` | none | An attribute or object key holds text that looks like a value |
| `colorProps` | `no-literal-values` | none | Your components take colours through props |
| `allowCssVariables` | `no-inline-style` | `true` | Set `false` to reject custom properties and `var(--token)` writes too |
| `messages` | all | built in | You want to point to your own guide or use another language |

`messages` replaces a message by id, and accepts `{{value}}`, `{{tokensFiles}}` and `{{suggestion}}`:

| Rule | Message ids |
| --- | --- |
| `no-literal-values` | `color`, `size`, `font`, `shadow`, `zIndex`, `duration`, `breakpoint`, `unknownToken`, `importedValue` |
| `no-literal-css` | the ids above, plus `fontFace`, `remoteImport`, `sameColor`, `tokenRole`, `tokenMath`, `magicNumber`, `derived`, `scale` |
| `no-inline-style` | `inlineAttribute`, `inlineScript`, `inlineMarkup` |
| `no-repeated-br` | `repeatedBr` |

Three settings are shared by all rules: `tokensFiles`, `breakpoints` and `externalVariables`.

```js
{
  settings: {
    'token-guard': {
      tokensFiles: ['src/styles/colors.css', 'src/styles/space.css'],
      // widths that media and container queries may use, since they cannot be CSS variables
      breakpoints: ['48rem', '64rem'],
      // variables a library declares; a trailing * matches a prefix
      externalVariables: ['--sl-*'],
    },
  },
}
```

### Adopting it in an existing project

Start with `warn`, fix file by file, then switch to `error`:

```js
{
  rules: {
    'token-guard/no-literal-values': 'warn',
    'token-guard/no-literal-css': 'warn',
    'token-guard/no-inline-style': 'warn',
  },
}
```

## CSS files

Astro `<style>` blocks are checked out of the box. For `.css` files, add the `css` preset. There is nothing else to install:

```js
// eslint.config.mjs
import tokenGuard from 'eslint-plugin-token-guard';

export default [...tokenGuard.configs.recommended, ...tokenGuard.configs.css];
```

Then run ESLint on them too, for example `eslint src`. `eslint-disable` comments work as in any other file, and CSS that cannot be parsed fails the run.

If you already use [`@eslint/css`](https://github.com/eslint/css) for general CSS rules, leave the preset out and turn the rule on in your own block:

```js
{
  files: ['**/*.css'],
  plugins: { css, 'token-guard': tokenGuard },
  language: 'css/css',
  rules: { 'token-guard/no-literal-css': 'error' },
}
```

### SCSS

For `.scss` files, add the `scss` preset, again with nothing else to install. `<style lang="scss">` in Astro works without it:

```js
export default [
  ...tokenGuard.configs.recommended,
  ...tokenGuard.configs.css,
  ...tokenGuard.configs.scss,
  { settings: { 'token-guard': { tokensFiles: ['src/styles/_tokens.scss'] } } },
];
```

| ❌ Rejected | ✅ Accepted |
| --- | --- |
| `$brand: tomato;` outside a token file | `color: $brand;`, `color: tokens.$brand;` |
| `margin: $space-4 + 3px;` | `margin: $space-4 * 2;` |
| `darken($brand, 7%)` | `darken($brand, 10%)`, `rgba($brand, 0.5)` |
| `@include card(13px);` | `@include card($space-4);` |
| `@include text-color(red);` | `@include badge(red);`, `map.get($colors, red)` |

Token files may be `.scss`. The built-in Sass functions and the arguments of mixins are read too: [the rule](docs/rules/no-literal-css.md#scss) lists what is reported and what passes.

To turn on every category in SCSS, add `...tokenGuard.configs.strict` to the list.

Indented Sass and Less still need another tool, such as [Stylelint](https://stylelint.io).

## Using it with coding agents

Agents fix what a check reports, so make the check part of their loop:

1. Add a script, such as `"lint": "eslint src --no-inline-config"`. The flag ignores `eslint-disable` comments, so an agent cannot silence a rule.
2. In your `AGENTS.md` or `CLAUDE.md`, ask the agent to run it before finishing and not to edit the lint config.
3. Run it in CI, where the agent cannot skip it.

With `--no-inline-config` the comment that keeps a repeated `<br>` is ignored too. The warning still shows but does not fail the run, unless you also pass `--max-warnings 0`. In that case, turn the rule off for the files that need the breaks:

```js
{ files: ['src/pages/contact.astro'], rules: { 'token-guard/no-repeated-br': 'off' } }
```

## Troubleshooting

| Symptom | Cause |
| --- | --- |
| `.tsx` or `.jsx` files are not checked | The config has no `files` entry for them; see [setup](#setup-by-project) |
| `Parsing error` on a `.ts` file | `@typescript-eslint/parser` is not configured |
| Token files are reported | `tokensFiles` is missing, or the path is not relative to where ESLint runs |
| No token suggestion | The value differs from the token (`16px` and `1rem` are not converted), or the file does not use `--name: value`. A `$name` is only suggested in SCSS |
| `.css` or `.scss` files are not checked | The `css` or `scss` preset is missing; see [CSS files](#css-files) |
| `red` is reported in a mixin that takes a variant | The mixin or its parameter is named like a colour; write the name in quotes (`'red'`) |
| `Key "languageOptions": Unexpected key "parser"` | The `css` preset and `@eslint/css` cover the same files; keep one, see [CSS files](#css-files) |
| A variable set by another file or a library is reported as unknown | Only token files and the current file are read; list it in `externalVariables` |
| A size in a sentence is reported | Text is told apart from CSS by a capital first letter (`'Lens 50mm'`); for lower-case text use `ignoreAttributes` or `allowValues` |
| `65ch` is reported | `ch` counts as a fixed size; leave it out of `units` |
| Data such as `{ color: 'red' }` is reported | A named colour under a colour name counts; add it to `allowValues` |
| An option works in scripts but not in CSS | `no-literal-css` has its own options |

## Limits

- Indented Sass (`.sass`) and Less are not checked.
- In SCSS, a literal that goes through a function of the project can pass, as in `same(tomato)`, and so can `red` given to a mixin whose name says nothing about colour.
- Vue and Svelte templates and styles are not checked.
- A named colour is caught where it is used as one (`brandColor = 'tomato'`, `border: 'thin solid tomato'`, `styled.div` templates); `const x = 'tomato'` passes until `x` reaches such a name.
- Common colour names such as `green` often name a variant, so as a default value, in a palette or returned from a function they pass until the same file paints with them: `<circle fill={color} />` is reported, `<Chip color={color} />` is not. A class field such as `color = 'green'` always passes. `tomato` never does.
- Values are worked out only from what the source states: literals, constants and their members, both sides of a choice, `let` built with `+=`, string and array methods, every value of a constant object read with an unknown key, and short functions of the same file. Functions from other files and runtime data are not followed.
- Of the imports, only JSON files with a relative path are read: path aliases and other formats are not.
- `font-family: var(--font-body), Lobster` passes: the second family only shows when the font of the token cannot. `Lobster, var(--font-body)` is reported.
- SVG files are not read.
- Unknown tokens are only found when a CSS token file is configured.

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

Please add a test for every change in behaviour: rule cases go in the files under `test/`: what must be reported in `gaps.test.ts` or `evasion.test.ts`, and what must stay accepted in `legitimate.test.ts`, and helper tests in `test/unit/`.

`evasion-corpus.test.ts` and `false-positives.test.ts` hold larger sets of real cases. Their `gaps` lists are known failures, run with `it.fails`: when a change fixes one, its test fails until you move the case out of `gaps`.

## Licence

MIT
