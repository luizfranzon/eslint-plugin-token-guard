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

## Options

```js
'token-guard/no-literal-values': ['error', {
  check: { color: true, size: true, font: true, shadow: false, zIndex: false, duration: false, breakpoint: false },
  units: ['px', 'rem', 'em', 'pt'],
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
| `messages` | Replace any message, by id: `color`, `size`, `font`, `shadow`, `zIndex`, `duration`, `breakpoint`. Placeholders: `{{value}}`, `{{tokensFiles}}`, `{{suggestion}}` |

`shadow`, `zIndex` and `duration` check properties such as `boxShadow`, `zIndex` and `transitionDuration`. `duration` also finds `200ms` inside strings.

## Token suggestions

When `settings['token-guard'].tokensFiles` points to files with `--name: value` declarations, a message names the tokens that hold the reported value. Values are compared as written: `16px` does not suggest a `1rem` token.
