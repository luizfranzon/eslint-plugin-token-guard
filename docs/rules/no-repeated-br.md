# token-guard/no-repeated-br

Warns when two or more `<br>` follow each other, which usually means spacing made without the spacing scale. It is a warning: some content does need the breaks.

```jsx
// warns, once per run
<p>Title</p>
<br />
<br />

<br />{' '}<br />;
<br /><span /><br />; // an empty tag without attributes shows nothing
el.innerHTML = 'a<br><br>b';

// passes
<p>Line one<br />Line two</p>
```

## Keeping the breaks

When the content requires them, such as a poem or an address, disable the rule on that run and say why. The comment goes above the first `<br>`:

```astro
{/* eslint-disable-next-line token-guard/no-repeated-br -- postal address */}
<br />
<br />
```

In an Angular template, write it as `<!-- eslint-disable-next-line token-guard/no-repeated-br -- postal address -->`.

ESLint ignores this comment when it runs with `--no-inline-config`. A project that uses that flag has to turn the rule off in the config for the files that need it:

```js
{ files: ['src/pages/poem.astro'], rules: { 'token-guard/no-repeated-br': 'off' } }
```

## Turning it off

```js
{ rules: { 'token-guard/no-repeated-br': 'off' } }
```

## Options

`messages.repeatedBr` replaces the message.
