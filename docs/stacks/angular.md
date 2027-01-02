# Angular

[← All stacks](../../README.md#pick-your-stack)

Checks templates, in `.html` files or inline, and the component classes: `styles`, `host`, `@HostBinding`, `Renderer2` and everything else the plugin reads in a script. Works with angular-eslint 18 or later.

## 1. Install

```sh
npm install --save-dev eslint eslint-plugin-token-guard angular-eslint typescript-eslint
```

## 2. Configure

```js
// eslint.config.mjs
import angular from 'angular-eslint';
import tokenGuard from 'eslint-plugin-token-guard';
import tseslint from 'typescript-eslint';

export default [
  {
    files: ['**/*.ts'],
    languageOptions: { parser: tseslint.parser },
    processor: angular.processInlineTemplates,
  },
  { files: ['**/*.html'], languageOptions: { parser: angular.templateParser } },
  ...tokenGuard.configs.angular,
  ...tokenGuard.configs.css,
  ...tokenGuard.configs.scss,
  { settings: { 'token-guard': { tokensFiles: ['src/styles/tokens.css'] } } },
];
```

Change `tokensFiles` to the files where your tokens are. Paths are relative to where ESLint runs. Keep only the preset of the stylesheets you use, [`css`](css.md) or [`scss`](scss.md).

**Already use angular-eslint?** Keep your config, and add only the `tokenGuard` and `settings` lines at the end.

**Inline templates need the processor.** The `angular` preset counts on `processor: angular.processInlineTemplates` to read `template` in `@Component`, and skips its text in the class. If you cannot use the processor, add `inlineTemplates: false` to the `token-guard` settings: the text is then searched as a string, which finds less.

## 3. Run

```sh
npx eslint src
```

## What to write instead

| Where | ❌ Rejected | ✅ Accepted |
| --- | --- | --- |
| Template | `<p style="display: none">` | `<p class="hidden">` |
| Template | `<p [style.color]="tone">`, `<p [ngStyle]="styles">` | `<p [class.is-danger]="failed">` |
| Template | `<div [style.width.%]="value">` | `<div class="bar" [style.--progress]="value">` |
| Template | `<path fill="red" />`, `<path [attr.fill]="'red'" />` | `<path fill="currentColor" />` |
| Template | `<p [class]="'text-[#ff6600]'">` | `<p class="text-primary">` |
| `styles`, `<style>` | `p { margin: 13px; }` | `p { margin: var(--space-4); }` |
| `host` | `host: { '[style.color]': 'tone()' }` | `host: { '[class.is-open]': 'open()' }` |
| Class | `renderer.setStyle(el, 'color', 'red')` | `renderer.addClass(el, 'is-danger')` |

The text of the page is left alone, and so is what `{{ … }}` writes in it: `<p>12px</p>` is fine.

## Common cases

### Dynamic values

Pass the value through a custom property, and do the styling in the stylesheet of the component:

```html
<div class="bar" [style.--progress]="value()"></div>
```

```scss
.bar { width: calc(var(--progress) * 1%); }
```

The stylesheet knows the variables set by the template and the class next to it, when the files share a name: `bar.html`, `bar.ts` and `bar.scss`.

### Angular Material and other directives

`color="primary"` on a button or a component is the name of a palette, so it passes. For inputs that do take a colour, list them:

```js
{ rules: { 'token-guard/no-literal-values': ['error', { colorProps: ['tint'] }] } }
```

`<app-chip tint="tomato" />` is then reported. A hex colour such as `tint="#ff6600"` always is.

### Signals, queries and providers

A named colour is found through what holds it, by the name of the field, its alias or the token:

```ts
brandColor = signal('tomato'); // and computed, linkedSignal, input, model, toSignal, resource
tone = input('tomato', { alias: 'fillColor' });
brandColor$ = new BehaviorSubject('tomato');
providers: [{ provide: BRAND_COLOR, useValue: 'tomato' }];
```

So is a style written to an element from `viewChild`, `viewChildren`, `contentChild`, `contentChildren` or their decorators.

### Media queries

`BreakpointObserver` and `matchMedia` cannot use a variable, so `'(max-width: 600px)'` passes, as it does in `@media`. With the `breakpoint` category on, list the widths you allow in the `breakpoints` setting.

### Inline `styles`

They are read by this plugin, as SCSS, which covers CSS too. Do not turn on the `inlineStyles` of `createProcessor` in angular-eslint for these rules, or each problem shows twice.

### Repeated `<br>`

It is a warning. When the content needs the breaks, say why above the first one:

```html
<!-- eslint-disable-next-line token-guard/no-repeated-br -- postal address -->
<br />
<br />
```

## If something goes wrong

| Symptom | Fix |
| --- | --- |
| `.html` files are not checked | Add the `**/*.html` entry with `angular.templateParser` |
| Inline templates are not checked | Add `processor: angular.processInlineTemplates` to the `**/*.ts` entry, or set `inlineTemplates: false` |
| Problems of an inline template show twice | The processor is on without the `angular` preset; add the preset, or set `inlineTemplates: true` |
| `Parsing error` in a `.ts` file | Set `tseslint.parser` for those files |
| `.css` or `.scss` files are not checked | Add the preset for them: [CSS](css.md), [SCSS](scss.md) |

## What is not checked

- What a template reads from its class: `[attr.fill]="tone"` passes. A hex colour or a size in the class is reported where it is written, signals included, but `tone = 'tomato'` is not: nothing in that name says colour, while `toneColor = signal('tomato')` is reported.
- A template built from pieces (`` `<p>${part}</p>` ``) is only read as a string.
- The expressions in `host` are strings, so only the literals they choose between are read.
- `styles` in Less or indented Sass.

## Next

- [Rules](../../README.md#rules), [options](../../README.md#configuration) and [troubleshooting](../../README.md#troubleshooting)
- [Using it with coding agents](../../README.md#using-it-with-coding-agents)
