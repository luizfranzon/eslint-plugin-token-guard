# token-guard/no-literal-values

Rejects design values written directly in JavaScript, TypeScript, JSX, Astro and Angular templates.

```js
// fails
const brand = '#3b4cca';
<path fill="red" />;
const title = { fontSize: 14 };

// passes
const brand = 'var(--color-primary)';
<path fill="currentColor" />;
const title = { fontSize: 'var(--text-title)' };
```

## Disguised values

The rule works out what an expression evaluates to when the source alone says it, so splitting a value does not hide it:

```js
const a = '#' + 'ff6600'; // also templates, `const` bindings and ['#', 'ff6600'].join('')
const b = String.fromCharCode(35, 102, 54, 48); // also atob() and toString(16)
const c = `#${tones[tone]}`; // any value of a constant object
const gap = px(13); // functions of the same file, and map() and reduce() with one
const brandColor = 'tomato'; // named colour under a name that talks about colour
const titleFont = 'Comic Sans MS'; // font family
el.setAttribute('bgcolor', 'tomato');
```

## Not reported

- References in text: `'Order #1234'`, `'see #404'`, `'Fix the header (#123)'`, `'Tickets #123, #456'`.
- Measurements in text that starts with a capital letter (`'The image must be 1200px wide'`), object dimensions (`'30cm x 20cm'`), file paths, and the `alt`, `placeholder`, `title`, `aria-label` and `aria-description` attributes.
- A number after `#` that comes from a function or a lookup, such as `issue(1234)`: it is as likely an issue as a colour.
- Anchors and selectors: `<Link to="#add">`, `{ url: '#add' }`, `location.hash = '#add'`, `router.push('#add')`, `$('#add')`, `page.locator('#add')`, `url(#fade)`.
- Values the browser reads outside CSS: `rootMargin`, `<meta content>`, `<link color>`, the value of `<input type="color">`, and `themeColor` in a `viewport` or `metadata` constant.
- Colours whose channels are a token: `'hsl(var(--primary))'` and `'rgb(var(--primary) / 50%)'`, with transparency in steps of 5%.
- Expressions made only of tokens, such as `'calc(var(--text-body) * var(--ratio))'`.
- The name of a step on a component: `<Text fontSize="lg">`. A CSS keyword such as `small` or `bold` is still reported.
- A capitalised product name: `{ brand: 'Coral' }`.

A value that is compared, quoted or never seen is not reported either:

```jsx
if (tone === '#ff6600') show(); // also `case`, `includes` and `expect(tone).toBe(…)`
throw new Error('Please type a hex colour such as #ff6600');
matchMedia('(max-width: 600px)'); // as in `@media`, unless the `breakpoint` category is on
<svg width="24px" height="24px" />;
<clipPath id="a"><path fill="#fff" /></clipPath>;
<option value="12px">12px</option>;
```

## Options

```js
'token-guard/no-literal-values': ['error', {
  check: { color: true, size: true, font: true, shadow: false, zIndex: false, duration: false, breakpoint: false, palette: false, tokenRole: true, unknownToken: true },
  units: ['px', 'rem', 'em', 'pt', 'pc', 'cm', 'mm', 'in', 'Q', 'ch', 'ex', 'cap', 'ic', 'rch', 'rex', 'rcap', 'ric'],
  allowValues: [],
  ignoreAttributes: [],
  colorProps: [],
  messages: {},
}]
```

| Option | Meaning |
| --- | --- |
| `check` | Categories to look for. The values above are the defaults; you only write what you change |
| `units` | Units that make a number a hardcoded size |
| `allowValues` | Values always accepted, such as `1px`. `#fff` and `#ffffff` are the same |
| `ignoreAttributes` | Extra attributes and object keys to skip, besides `href`, `src`, `srcset`, `sizes`, `imageSizes`, `media`, `id`, `rootMargin`, `xlink:href` and `xlinkHref` |
| `colorProps` | Component props that hold a colour. Colour attributes on HTML and SVG elements are always checked |
| `messages` | Replace any message, by id: `color`, `size`, `font`, `shadow`, `zIndex`, `duration`, `breakpoint`, `unknownToken`, `importedValue`, `palette`. Placeholders: `{{value}}`, `{{tokensFiles}}`, `{{suggestion}}` |

`shadow`, `zIndex` and `duration` check properties such as `boxShadow`, `zIndex` and `transitionDuration`. `duration` also finds `200ms` inside strings. `palette` finds the colours that come with Tailwind, such as `text-red-500`, `hover:bg-white/50` and `border-zinc-200`; a colour passes when a token file declares it (`--color-red-500`) or `allowValues` lists it (`red-500`, `white`).

`palette` leaves alone a class that is only mentioned, not applied:

```js
el.classList.remove('text-red-500'); // also contains(), and the first argument of replace()
expect(el).toHaveClass('bg-white');
if (tone === 'bg-white') show();
const routes = [{ path: 'bg-white' }]; // also name, key, for, routerLink and data-* attributes
throw new Error('bg-white is not allowed');
const help = 'Use text-primary instead of text-red-500'; // a sentence, which opens with a capital letter
```

## Token suggestions

When `settings['token-guard'].tokensFiles` points to files with `--name: value` declarations, a message names the tokens that hold the reported value. Values are compared as written: `16px` does not suggest a `1rem` token.

## Also reported

- A bare number under a spacing, radius, border width or letter spacing name: `{ padding: 13 }`. Width and height are left alone, since they often describe data.
- Named colours in HTML attributes written in a string, and design values in CSS written in a string.
- Values assembled with string methods, `+=`, `push` or `eval` of literals, read from a constant object or array, or chosen by a condition.
- Named colours inside a longer value (`border: 'thin solid tomato'`), in defaults, class fields, enums and palettes. A common name such as `green` passes in those last four, since it may name a variant, unless the file paints with it: `fill={color}` on a tag, `style={{ color }}` or `ctx.fillStyle = color`.
- Pairs that stand for an object: `new Map([['color', 'tomato']])` and `Object.fromEntries`.
- CSS in tagged templates (`styled`, `css`, `keyframes`, `createGlobalStyle`, `injectGlobal`), arbitrary values of utility classes (`bg-[tomato]`), and colours in SVG data URLs, even in `src`.
- A literal behind a token: `var(--weight-bold, 700)`.
- The rest of a value when only part of it is in `allowValues`.
- Design values in a JSON file imported by a relative path, unless that file is listed in `tokensFiles`.
- `var(--name)` that neither a CSS token file nor the current file declares (`unknownToken`). A token file may be `.css` or `.scss`. Declare library variables in `settings['token-guard'].externalVariables`.
