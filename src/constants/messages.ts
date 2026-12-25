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
  [MessageId.Breakpoint]:
    'Hardcoded breakpoint "{{value}}". Why: scattered breakpoints make layouts change at different widths. ' +
    'Fix: import the breakpoint from {{tokensFiles}}, or use one of the values allowed by the project.{{suggestion}}',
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
