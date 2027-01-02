import { MessageId } from './enums.js';

/*
 * Written to be acted on by a person or a coding agent: what is wrong, why it matters,
 * how to fix it and which shortcut not to take.
 * Placeholders: {{value}}, {{tokensFiles}} and {{suggestion}}.
 */
export const LITERAL_VALUE_MESSAGES = {
  [MessageId.Color]:
    'Hardcoded colour "{{value}}". Why: a literal colour cannot be themed or changed in one place. ' +
    'Fix: use var(--color-<role>) from {{tokensFiles}}, choosing the token by its job (text, surface, border, primary, danger), not by how it looks. ' +
    'If no role fits, ask before adding a token. Do not hide the value in a variable, a var() fallback or a disable comment.{{suggestion}}',
  [MessageId.Size]:
    'Hardcoded size "{{value}}". Why: one-off sizes break the spacing and type scales and drift apart between components. ' +
    'Fix: use the closest token from {{tokensFiles}} (space, radius, text or width) through var(), in a class or <style> block. ' +
    'If the scale lacks a step, ask before adding one. Do not rebuild the value with calc() or string concatenation.{{suggestion}}',
  [MessageId.Font]:
    'Hardcoded "{{value}}". Why: typography set per element cannot stay consistent across the site. ' +
    'Fix: use the font, text size or weight token from {{tokensFiles}} through var(), and prefer styling the element or a shared class ' +
    'over repeating it in each component. Do not add a local custom property to get around this.{{suggestion}}',
  [MessageId.Shadow]:
    'Hardcoded "{{value}}". Why: shadows express elevation, and one-off values flatten that hierarchy. ' +
    'Fix: use a shadow token from {{tokensFiles}} through var().{{suggestion}}',
  [MessageId.ZIndex]:
    'Hardcoded "{{value}}". Why: unnamed stacking numbers end in z-index wars. ' +
    'Fix: use a layer token from {{tokensFiles}} (dropdown, dialog, toast) through var().{{suggestion}}',
  [MessageId.Duration]:
    'Hardcoded duration "{{value}}". Why: different timings make the interface feel inconsistent. ' +
    'Fix: use a motion token from {{tokensFiles}} through var().{{suggestion}}',
  [MessageId.UnknownToken]:
    'Unknown token "{{value}}". Why: a variable that nothing declares renders as nothing, and inventing names splits the design system. ' +
    'Fix: use a token that {{tokensFiles}} declares, or ask before adding one. A variable owned by a library goes in the externalVariables setting.',
  [MessageId.ImportedValue]:
    'Design value imported: "{{value}}". Why: moving a literal to a data file does not make it a token. ' +
    'Fix: use var(--<role>) from {{tokensFiles}}, or list the file in tokensFiles if it is a real token source.',
  [MessageId.Breakpoint]:
    'Hardcoded breakpoint "{{value}}". Why: scattered breakpoints make layouts change at different widths. ' +
    'Fix: import the breakpoint from {{tokensFiles}}, or use one of the values allowed by the project.{{suggestion}}',
  [MessageId.Palette]:
    'Tailwind palette class "{{value}}". Why: the palette that comes with Tailwind is not your design system, and it names a look instead of a job. ' +
    'Fix: use the class of a colour token from {{tokensFiles}}, such as text-primary or bg-surface, choosing the token by its job. ' +
    'If no role fits, ask before adding a token. Do not swap it for an arbitrary value such as bg-[#fff].',
};

export const CSS_MESSAGES = {
  ...LITERAL_VALUE_MESSAGES,
  [MessageId.FontFace]:
    'Font declared here: "{{value}}". Why: a new typeface outside the token files is not part of the design system. ' +
    'Fix: use a font token from {{tokensFiles}}, or ask before adding the font and declare it in a token file.',
  [MessageId.RemoteImport]:
    'Remote stylesheet "{{value}}". Why: fonts and styles loaded from another host are not part of the design system and nobody reviews them. ' +
    'Fix: use a font that {{tokensFiles}} already declares, or ask before adding one and host it with the project.',
  [MessageId.SameColor]:
    'Text and background both "{{value}}". Why: the text is invisible. ' +
    'Fix: pair the background token with its text token from {{tokensFiles}}, such as a surface with a text colour.',
  [MessageId.TokenRole]:
    'Token "{{value}}" used for the wrong job. Why: a token named for one purpose changes with that purpose, not with this property. ' +
    'Fix: pick the token from {{tokensFiles}} whose role matches the property (space for spacing, text for type, color for paint).',
  [MessageId.TokenMath]:
    'Token scaled by a fraction: "{{value}}". Why: it invents a step the scale does not have. ' +
    'Fix: use an existing step from {{tokensFiles}} through var(), or ask before adding one.',
  [MessageId.MagicNumber]:
    'Magic number "{{value}}". Why: a precise one-off proportion is a fixed size in disguise. ' +
    'Fix: use a layout token from {{tokensFiles}}, or a simple ratio such as 1fr 2fr or 100vw.',
  [MessageId.Derived]:
    'Derived look "{{value}}". Why: filters and opacity create colours that no token names. ' +
    'Fix: use the colour token from {{tokensFiles}} for that state (muted, disabled, hover), or ask before adding one.',
  [MessageId.Scale]:
    'Resized with "{{value}}". Why: scaling bypasses the type and spacing scales. ' +
    'Fix: set the size with tokens from {{tokensFiles}} instead.',
};

export const ADVICE_MESSAGES = {
  [MessageId.RepeatedBr]:
    'Repeated <br>. Why: line breaks used as spacing ignore the spacing scale and break on other screen sizes. ' +
    'Fix: check whether the gap is really needed; if it is, use margin, padding or gap with a spacing token from {{tokensFiles}}. ' +
    'Only when the content itself requires these breaks (a poem, an address), keep them and add above the first one: ' +
    '{/* eslint-disable-next-line token-guard/no-repeated-br -- reason */}',
};

export const INLINE_STYLE_MESSAGES = {
  [MessageId.InlineMarkup]:
    'Style written inside a string. Why: CSS carried by markup, a data URL or injected HTML escapes every design token check. ' +
    'Fix: write real elements in the template, give them classes and style those in a <style> block with tokens from {{tokensFiles}}.',
  [MessageId.InlineAttribute]:
    'Inline style attribute. Why: it mixes presentation into markup, cannot be reused, overridden or checked against design tokens. ' +
    'Fix: give the element a class and style it in the component <style> block with tokens from {{tokensFiles}}. ' +
    'For variants, use a modifier class or a data attribute.',
  [MessageId.InlineScript]:
    'Style set from script. Why: it splits presentation between CSS and JavaScript and bypasses design tokens. ' +
    'Fix: toggle state with classList or a data attribute (el.dataset.state) and describe each state in CSS, ' +
    'using tokens from {{tokensFiles}}.',
};
