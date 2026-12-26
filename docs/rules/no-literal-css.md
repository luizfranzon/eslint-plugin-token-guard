# token-guard/no-literal-css

Rejects literal design values in the `<style>` blocks of Astro files and in `.css` files.

```css
/* fails */
.card { color: tomato; margin: 13px; font-size: 87%; }

/* passes */
.card { color: var(--color-text); margin: var(--space-3) 0; width: 100%; }
```

## Setup

`<style>` in `.astro` files works with the `recommended`, `strict` and `astro` presets. For `.css` files, add the `css` preset:

```js
import tokenGuard from 'eslint-plugin-token-guard';

export default [...tokenGuard.configs.recommended, ...tokenGuard.configs.css];
```

The preset brings its own small parser, so no other package is needed, and `/* eslint-disable */` comments work. With [`@eslint/css`](https://github.com/eslint/css), turn the rule on in your own `language: 'css/css'` block instead of using the preset.

## What it checks

On by default:

| Category | Reports |
| --- | --- |
| `color` | Hex, colour functions, named and system colours, colours inside data URLs, text in the colour of its own background, `color-mix()` with amounts that are not a step of 5% |
| `size` | Numbers with `px`, `rem`, `em`, `pt`, `pc`, `cm`, `mm`, `in`, `Q`, `ch`, `ex`, `cap`, `ic`, `rch`, `rex`, `rcap`, `ric` (see `units`) |
| `font` | Literal font family, size and weight, the `font` shorthand, remote `@import`, `@font-face` |
| `tokenRole` | A token used against its name, such as a `--text-*` token as padding |
| `unknownToken` | `var(--name)` that neither a CSS token file nor the current file declares. Variables from elsewhere go in `settings['token-guard'].externalVariables` |

Off by default, on in the `strict` preset:

| Category | Reports |
| --- | --- |
| `shadow`, `zIndex`, `duration` | Literal shadows, stacking numbers and timings |
| `breakpoint` | Sizes in `@media` and `@container` queries, except the widths listed in `settings['token-guard'].breakpoints` |
| `tokenMath` | Tokens scaled by a fraction, fractional viewport and container units, `fr` above 12 |
| `effects` | `hue-rotate`, `saturate`, `brightness`, `sepia`, `invert`, `contrast`, `grayscale`, partial `opacity`, `scale` and `zoom` |

It takes `check`, `units`, `allowValues` and `messages`, set on this rule: options given to [no-literal-values](no-literal-values.md) do not carry over. Message ids: `color`, `size`, `font`, `shadow`, `zIndex`, `duration`, `breakpoint`, `unknownToken`, `fontFace`, `remoteImport`, `sameColor`, `tokenRole`, `tokenMath`, `magicNumber`, `derived`, `scale`.

## Not covered

SCSS, Sass and Less are skipped when they are not valid CSS. `<style>` in Vue and Svelte files is not read. `forced-colors` system colours are accepted, as are colours in a mask (only their transparency counts), `hsl(var(--primary))` with transparency in steps of 5%, expressions made only of tokens, durations of 1ms or less, and scale inside `@keyframes`. Token files are not checked.
