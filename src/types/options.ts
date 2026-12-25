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
  /** Accept `style` when it only sets CSS custom properties. */
  allowCssVariables?: boolean;
  messages?: CustomMessages;
}

export interface AdviceOptions {
  messages?: CustomMessages;
}

export interface PluginSettings {
  /** Skipped by the rules, quoted in messages and read to suggest tokens. */
  tokensFiles?: string[];
}
