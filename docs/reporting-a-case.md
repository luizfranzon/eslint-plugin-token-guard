# Reporting a case

[← Back to the README](../README.md#found-a-case-it-gets-wrong)

There are two kinds, and both are worth an issue:

- **Missed**: a hardcoded value or inline style that passes the check.
- **Wrongly reported**: good code that the plugin reports.

## Before you open it

1. Update to the latest version and run ESLint again.
2. See whether the case is already listed in [Limits](../README.md#limits) or at the end of the guide for your [stack](../README.md#pick-your-stack). If it is, an issue still helps: say how often you meet it.
3. Cut the code down to the few lines that show the problem. Replace company names, addresses and anything private.

Then [open an issue](https://github.com/luizfranzon/eslint-plugin-token-guard/issues/new) with one case in it.

## Template

Copy this and fill it in:

````markdown
**Kind:** missed / wrongly reported

**Code** (`file.ext`)

```tsx
the smallest code that shows it
```

**What happens**

The message ESLint prints, with the rule name, or "nothing is reported".

**What should happen**

What you expected, and why: where the value reaches the screen, or why it is not a design value.

**Config**

```js
the token-guard part of eslint.config.mjs
```

**Versions**

eslint-plugin-token-guard:
eslint:
parser or framework (@typescript-eslint/parser, astro, angular-eslint):

**Where it comes from** (optional)

Written by a person or by an agent, and how often you see it.
````

This prints the versions:

```sh
npm ls eslint eslint-plugin-token-guard @typescript-eslint/parser eslint-plugin-astro angular-eslint
```

## Why each part is needed

| Part | What it is for |
| --- | --- |
| Code | It becomes a test, so the case cannot come back |
| File extension | Each kind of file is read in its own way |
| What should happen | The same text can be a colour in one place and a word in another |
| Config | Presets and options change what is reported |
| Versions | The case may be fixed already, or come from the parser |

## Example: a missed case

> **Title:** Missed: colour named by `*ngIf … as` in an Angular template
>
> **Kind:** missed
>
> **Code** (`badge.html`)
>
> ```html
> <svg *ngIf="'tomato' as tone"><path [attr.fill]="tone" /></svg>
> ```
>
> **What happens**
>
> Nothing is reported.
>
> **What should happen**
>
> `no-literal-values` should report `tomato`: `tone` is always that colour, and it paints the `<path>`. The same colour through `@let tone = 'tomato'` is reported.
>
> **Config**
>
> ```js
> ...tokenGuard.configs.angular,
> { settings: { 'token-guard': { tokensFiles: ['src/styles/tokens.css'] } } },
> ```
>
> **Versions**
>
> eslint-plugin-token-guard: 0.4.0
> eslint: 10.17.0
> angular-eslint: 22.9.1

## Example: a wrong report

> **Title:** Wrongly reported: initial value of a colour picker in a form
>
> **Kind:** wrongly reported
>
> **Code** (`profile.ts`)
>
> ```ts
> const form = fb.group({ color: ['#ff6600'] });
> ```
>
> **What happens**
>
> ```text
> 1:33  error  Hardcoded colour "#ff6600". Why: …  token-guard/no-literal-values
> ```
>
> **What should happen**
>
> Nothing. The value is data that the person edits in `<input type="color">`, which does not accept `var()`.
>
> **Config**
>
> ```js
> ...tokenGuard.configs.angular,
> ```
>
> **Versions**
>
> eslint-plugin-token-guard: 0.4.0
> eslint: 10.17.0
> angular-eslint: 22.9.1

## While you wait

- **Wrongly reported:** accept the value with `allowValues`, skip the name with `ignoreAttributes`, or disable that line and say why. See the [options](../README.md#options).
- **Missed:** on a component, `colorProps` makes a prop count as a colour.

## Fixing it yourself

A pull request is welcome too. Add the code to the tests first, and see [Contributing](../README.md#contributing) for the steps. In the description, give the same parts as in the template, and the result before and after the change.
