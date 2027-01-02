# token-guard/no-literal-css

Rejects literal design values in the `<style>` blocks of Astro files and Angular templates, in the `styles` of Angular components and in `.css` and `.scss` files.

```css
/* fails */
.card { color: tomato; margin: 13px; font-size: 87%; }

/* passes */
.card { color: var(--color-text); margin: var(--space-3) 0; width: 100%; }
```

## Setup

`<style>` in `.astro` files works with the `recommended`, `strict` and `astro` presets, and Angular templates and `styles` with the `angular` preset. For `.css` and `.scss` files, add the `css` and `scss` presets:

```js
import tokenGuard from 'eslint-plugin-token-guard';

export default [...tokenGuard.configs.recommended, ...tokenGuard.configs.css, ...tokenGuard.configs.scss];
```

Full setup, step by step: [CSS](../stacks/css.md), [SCSS](../stacks/scss.md), [Astro](../stacks/astro.md) and [Angular](../stacks/angular.md).

The presets bring their own small parser, so no other package is needed, and `/* eslint-disable */` comments work, as does `// eslint-disable-next-line` in SCSS. With [`@eslint/css`](https://github.com/eslint/css), turn the rule on in your own `language: 'css/css'` block instead of using the preset.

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
| `palette` | Tailwind palette classes in `@apply`, such as `text-red-500`, unless a token file declares `--color-red-500` |
| `tokenMath` | Tokens scaled by a fraction, fractional viewport and container units, `fr` above 12 |
| `effects` | `hue-rotate`, `saturate`, `brightness`, `sepia`, `invert`, `contrast`, `grayscale`, partial `opacity`, `scale` and `zoom` |

It takes `check`, `units`, `allowValues` and `messages`, set on this rule: options given to [no-literal-values](no-literal-values.md) do not carry over. Message ids: `color`, `size`, `font`, `shadow`, `zIndex`, `duration`, `breakpoint`, `unknownToken`, `palette`, `fontFace`, `remoteImport`, `sameColor`, `tokenRole`, `tokenMath`, `magicNumber`, `derived`, `scale`.

## SCSS

The `scss` preset reads `.scss` files, and `<style lang="scss">` in Astro is read as SCSS too, without the preset. Every category above applies, to nested rules and to what only Sass has:

```scss
/* fails */
$brand: tomato;
$colors: (primary: #ff6600);
.card {
  margin: $space-4 + 3px;
  color: #{'tom' + 'ato'};
  background: darken($color-surface, 7%); // not a step of 5%
  padding: rem(14); // a size without its unit
  @include button($background: #ff6600);
}
```

```scss
/* passes */
.card {
  margin: $space-4 * 2;
  color: tokens.$color-text;
  background: rgba($color-surface, 0.5);
  padding: map.get($spaces, md);
  @include button($background: $color-primary);
}
```

### Tokens

A Sass variable or a function of the project, such as `$space-4`, `tokens.$space-4` or `space(4)`, counts as a token. Its literal is reported where it is written, so declare it in a file listed in `tokensFiles`, which may be `.scss`:

- in SCSS, the suggestions include the variables of that file (`$color-brand`);
- a custom property built by Sass, such as `--color-#{$name}`, declares every name that starts with `--color-`;
- a Sass variable that does not exist is not reported: Sass itself fails on it.

### Mixins and other at-rules

| Where | Reported | Accepted |
| --- | --- | --- |
| `@include` | `card(13px)`, `card($background: tomato)`, `font-weight(600)` | `card($space-4, $color-text)`, `font-size(lg)` |
| `@mixin` and `@function` | A literal default: `@mixin card($gap: 13px)` | `@mixin card($gap, $color: $color-text)` |
| `@return` | `@return tomato` | `@return map.get($spaces, $step)` |
| `@each` | `@each $name, $color in (a: tomato)` | `@each $name in red, green` |
| `@use` and `@forward` | `with ($primary: tomato)` | `with ($primary: $brand)` |
| `@content` | `@content(13px)` | `@content($space-4)` |

When the mixin is in the same file, an argument given by position is judged by the name of its parameter: after `@mixin title($font)`, `@include title(Lobster)` is a font.

A width given to a mixin such as `respond-to(768px)`, or kept under a name such as `$breakpoints` or `$tablet`, belongs to `breakpoint`, which is off by default. `$tablet - 1px`, the end of a range, is accepted.

### Built-in functions

They are read in every form: `color.adjust()`, under another name (`@use 'sass:color' as c`), with `as *`, and as the old global functions.

| Module | Reported |
| --- | --- |
| `sass:color` | A literal in any of them, such as `color.invert(tomato)`. From a token: an amount that is not a multiple of 5% (`color.adjust($brand, $lightness: -7%)`), a turned hue (`$hue: 137deg`) or a channel set to a number (`$red: 255`) |
| `sass:string` | A value put together: `string.unquote('#' + 'ff6600')`, `string.unquote(string.slice('xtomato', 2))`, `tom + ato` |
| `sass:list`, `sass:map` | Literals put in or taken out: `list.nth(tomato teal, 1)`, `map.merge($colors, (primary: tomato))` |
| `sass:math` | Literal sizes: `math.div(13px, 1)` |
| `if()` | Every branch, in the old form and in `if(sass($dark): tomato; else: $color-text)` |

A unit converter (`rem()`, `px-to-rem()`) may name its units, and any function may end in `* 1rem` or `* 1px`.

### When a word is not a colour

In Sass, `red` may be a colour or a name, so where it stands decides:

| Accepted | Reported |
| --- | --- |
| `map.get($colors, red)`, `color(red, 500)` | `mix(red, $brand)` |
| `$name == red` | `$brand: red` |
| `$variants: red, green`, `$variant: red` | `$colors: (danger: red)` |
| `@include badge(red)` | `@include text-color(red)`, `@include badge(tomato)` |

Names that are seldom a variant, such as `tomato`, are reported as the argument of any mixin, except those named after an animation, an icon or a theme. A name in quotes is never taken for a colour.

### What passes

- `@include card($space-4, red)`: nothing says that `red` paints there.
- `same(tomato)`: given to a function of the project, a bare word may be the name of a token.
- `unit(13)`, when that function returns `13px`.
- `$font: Lobster` given by position to a mixin of another file.
- Conditions of `@if`.

## Not covered

Indented Sass (`.sass`) and Less are skipped when they are not valid CSS. `<style>` in Vue and Svelte files is not read. `forced-colors` system colours are accepted, as are colours in a mask (only their transparency counts), `hsl(var(--primary))` with transparency in steps of 5%, expressions made only of tokens, durations of 1ms or less, and scale inside `@keyframes`. Token files are not checked.
