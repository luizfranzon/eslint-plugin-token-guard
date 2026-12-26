# token-guard/no-literal-values

Rejects design values written directly in JavaScript, TypeScript, JSX and Astro templates.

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
const brandColor = 'tomato'; // named colour under a name that talks about colour
const titleFont = 'Comic Sans MS'; // font family
el.setAttribute('bgcolor', 'tomato');
```

A reference inside a sentence, such as `'Order #1234'` or `'see #404'`, is not read as a colour.

## Options

```js
'token-guard/no-literal-values': ['error', {
  check: { color: true, size: true, font: true, shadow: false, zIndex: false, duration: false, breakpoint: false, tokenRole: true, unknownToken: true },
  units: ['px', 'rem', 'em', 'pt', 'pc', 'cm', 'mm', 'in', 'Q', 'ch', 'ex'],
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
| `ignoreAttributes` | Extra attributes and object keys to skip, besides `href`, `src`, `srcset`, `sizes`, `media`, `id` and `xlink:href` |
| `colorProps` | Component props that hold a colour. Colour attributes on HTML and SVG elements are always checked |
| `messages` | Replace any message, by id: `color`, `size`, `font`, `shadow`, `zIndex`, `duration`, `breakpoint`, `unknownToken`, `importedValue`. Placeholders: `{{value}}`, `{{tokensFiles}}`, `{{suggestion}}` |

`shadow`, `zIndex` and `duration` check properties such as `boxShadow`, `zIndex` and `transitionDuration`. `duration` also finds `200ms` inside strings.

## Token suggestions

When `settings['token-guard'].tokensFiles` points to files with `--name: value` declarations, a message names the tokens that hold the reported value. Values are compared as written: `16px` does not suggest a `1rem` token.

## Also reported

- A bare number under a spacing, radius, border width or letter spacing name: `{ padding: 13 }`. Width and height are left alone, since they often describe data.
- Named colours in HTML attributes written in a string, and design values in CSS written in a string.
- Values assembled with string methods, `+=`, `push` or `eval` of literals.
- Design values in a JSON file imported by a relative path, unless that file is listed in `tokensFiles`.
- `var(--name)` that neither a CSS token file nor the current file declares (`unknownToken`). Declare library variables in `settings['token-guard'].externalVariables`.
