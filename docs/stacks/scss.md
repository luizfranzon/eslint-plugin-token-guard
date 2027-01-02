# SCSS

[← All stacks](../../README.md#pick-your-stack)

Checks `.scss` files, including what only Sass has: variables, maps, mixins and the built-in functions. The preset brings its own parser, so there is nothing else to install.

## 1. Install

```sh
npm install --save-dev eslint eslint-plugin-token-guard
```

## 2. Configure

Add the `scss` preset to your config. The `recommended` preset covers your scripts; if you use [React](react.md) or [Astro](astro.md), keep the preset from that guide instead.

```js
// eslint.config.mjs
import tokenGuard from 'eslint-plugin-token-guard';

export default [
  ...tokenGuard.configs.recommended,
  ...tokenGuard.configs.scss,
  { settings: { 'token-guard': { tokensFiles: ['src/styles/_tokens.scss'] } } },
];
```

Have `.css` files too? Add `...tokenGuard.configs.css` ([guide](css.md)). `<style lang="scss">` in Astro works without the `scss` preset.

## 3. Run

```sh
npx eslint src
```

## Where tokens live

Keep the literals in a file listed in `tokensFiles`. Sass variables and custom properties both count:

```scss
// src/styles/_tokens.scss
$color-primary: #3b4cca;
$space-4: 1rem;

:root {
  --color-primary: #{$color-primary};
}
```

Anywhere else, `$brand: tomato;` is reported on the line that declares it.

## What to write instead

| ❌ Rejected | ✅ Accepted |
| --- | --- |
| `$brand: tomato;` outside a token file | `color: $color-primary;`, `color: tokens.$color-primary;` |
| `margin: $space-4 + 3px;` | `margin: $space-4 * 2;` |
| `darken($color-primary, 7%)` | `darken($color-primary, 10%)`, `rgba($color-primary, 0.5)` |
| `@include card(13px);` | `@include card($space-4);` |
| `@include text-color(red);` | `@include badge(red);`, `map.get($colors, red)` |

Amounts given to colour functions must be a multiple of 5%.

## Common cases

### `red` is the name of a variant

A bare colour name is reported when the mixin or its parameter is named like a colour. Write it in quotes:

```scss
@include text-color('red');
```

### One exception

```scss
// eslint-disable-next-line token-guard/no-literal-css -- hairline, the same at every scale
.divider { border-width: 1px; }
```

To accept a value everywhere, use `allowValues: ['1px']` on `no-literal-css`.

### Every category

Add `...tokenGuard.configs.strict` after the `scss` preset to check shadows, stacking, timings, breakpoints and effects as well. It applies to your scripts too.

## What is not checked

- Indented Sass (`.sass`) and Less. Use another tool for them, such as [Stylelint](https://stylelint.io).
- A literal that goes through a function of the project can pass, as in `same(tomato)`.

## Next

- [`no-literal-css`](../rules/no-literal-css.md#scss), with every Sass function and at-rule that is read
- [Options](../../README.md#configuration) and [troubleshooting](../../README.md#troubleshooting)
- [Using it with coding agents](../../README.md#using-it-with-coding-agents)
