export const HEX_COLOR = /(?<![\w&/-])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/i;

export const COLOR_FUNCTION = /(?<![\w.-])(?:rgba?|hsla?|hwb|oklab|oklch|lab|lch|color)\(/i;

/** `ms` only: a bare `s` would match text such as "1990s". */
export const FIXED_DURATION = /(?<![\w.-])\d*\.?\d+ms(?![\w-])/i;

export const BREAKPOINT = /\(\s*(?:(?:min|max)-)?width\s*[:<>]=?\s*(\d*\.?\d+(?:px|rem|em))/i;

/** Markup or a URL that carries its own CSS. */
export const STYLE_MARKUP = /<style[\s>]|<[a-z][^<>]*\sstyle\s*=|^\s*data:text\/css/i;

export const COLOR_NAME_HINT = /colou?r|background|fill|stroke|tint|accent|brand|palette/i;

export const FONT_NAME_HINT = /font|typeface|family/i;

/** `Order #1234` or `issue #add`: a reference in a sentence, not a colour. */
export const PROSE_REFERENCE =
  /(?:\b[A-Z][a-z]+|\b(?:order|issue|ticket|item|number|pr|bug))\s+#[0-9a-f]{3,4}(?![\w-])/g;

/** A `--name: value` pair, in CSS or as quoted keys in a script. */
export const TOKEN_DECLARATION = /["']?(--[\w-]+)["']?\s*:\s*["']?([^;"'\n}]+)/g;

/** Values that do not hardcode a design decision. A `var()` may still hide a literal fallback. */
export const ALLOWED_VALUE =
  /^\s*(?:$|var\(|url\(|(?:none|inherit|initial|unset|revert|currentColor|transparent|context-fill|context-stroke)(?![\w-]))/i;

/** HTML and SVG elements start in lower case; components do not. */
export const INTRINSIC_ELEMENT = /^[a-z]/;
