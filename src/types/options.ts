import type { Category, MessageId } from '../constants/enums.js';

export type CustomMessages = Partial<Record<MessageId, string>>;

export interface LiteralValueOptions {
  /** Switch categories on or off. Colour, size and font are on by default. */
  check?: Partial<Record<Category, boolean>>;
  /** Units that make a number a hardcoded size. */
  units?: string[];
  /** Values that are always accepted, such as `1px`. */
  allowValues?: string[];
  /** Extra attributes and object keys that never hold design values. */
  ignoreAttributes?: string[];
  /** Component props that hold a colour, such as `tint`. */
  colorProps?: string[];
  messages?: CustomMessages;
}

export interface InlineStyleOptions {
  /** Accept `style` that only sets custom properties, and script writes of `var(--token)`. On by default. */
  allowCssVariables?: boolean;
  messages?: CustomMessages;
}

export interface AdviceOptions {
  messages?: CustomMessages;
}

export interface PluginSettings {
  /** Skipped by the rules, quoted in messages and read to suggest tokens. */
  tokensFiles?: string[];
  /** Custom properties declared outside the project, such as a library theme. A trailing `*` matches a prefix. */
  externalVariables?: string[];
  /** Widths that media and container queries may use, since they cannot be variables. */
  breakpoints?: string[];
  /**
   * The inline templates of Angular are linted as files, by the processor of angular-eslint, so their text
   * is skipped in the class. On in the `angular` preset.
   */
  inlineTemplates?: boolean;
}
