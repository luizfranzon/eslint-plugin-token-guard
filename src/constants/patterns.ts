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

/** Words that stand next to a colour in CSS, so the digits after or before them are one. */
const CSS_NEIGHBOUR =
  'solid|dashed|dotted|double|groove|ridge|inset|outset|thin|medium|thick|none|auto|transparent|center|top|bottom|left|right|scroll|fixed|local|repeat|cover|contain';

/** `see #404` or `#404 not found`: digits only, among ordinary words. */
export const NUMERIC_REFERENCE = new RegExp(
  `(?<![\\w-])(?!(?:${CSS_NEIGHBOUR})\\b)[a-z]{2,}:?\\s+#\\d{3,4}(?![\\w-])|^\\s*#\\d{3,4}(?=\\s+(?!(?:${CSS_NEIGHBOUR})\\b)[a-z]{2,})`,
  'gi',
);

/** A width query with its parentheses, to drop the ones the project allows. */
export const WIDTH_QUERY = /\(\s*(?:(?:min|max)-)?width\s*[:<>]=?\s*(\d*\.?\d+(?:px|rem|em))\s*\)/gi;

/** A token reference with nothing hardcoded beside it. */
export const TOKEN_REFERENCE = /^\s*var\(\s*--[\w-]+\s*\)\s*$/;

/** A unitless amount or a percentage, such as a progress ratio. */
export const PLAIN_AMOUNT = /^\s*(?:-?\d*\.?\d+%?)?\s*$/;

/** A `--name: value` pair, in CSS or as quoted keys in a script. */
export const TOKEN_DECLARATION = /["']?(--[\w-]+)["']?\s*:\s*["']?([^;"'\n}]+)/g;

/** Values that do not hardcode a design decision. A `var()` may still hide a literal fallback. */
export const ALLOWED_VALUE =
  /^\s*(?:$|var\(|url\(|(?:none|inherit|initial|unset|revert|currentColor|transparent|context-fill|context-stroke)(?![\w-]))/i;

/** HTML and SVG elements start in lower case; components do not. */
export const INTRINSIC_ELEMENT = /^[a-z]/;

/** The custom property a line declares, in CSS, style attributes and objects. */
export const VARIABLE_DECLARATION = /(--[\w-]+)["']?\s*:/g;

/** A custom property declared by a script or by `@property`. */
export const VARIABLE_REGISTRATION = /(?:setProperty\(\s*["'`]|@property\s+)(--[\w-]+)/g;

/** Astro's `define:vars={{ accent }}` declares `--accent`. */
export const DEFINE_VARS = /define:vars=\{\{([\s\S]*?)\}\}/g;

export const VARIABLE_USE = /var\(\s*(--[\w-]+)\s*(?=[,)])/g;

export const CSS_COMMENT = /\/\*[\s\S]*?\*\//g;

export const MARKUP_TAG = /<[a-z][\w-]*\s[^<>]*>/gi;

export const PAINT_ATTRIBUTE =
  /(?<![\w-])(color|bgcolor|fill|stroke|stop-color|face)\s*=\s*["']?([a-z][a-z -]*?)(?=["'\s/>])/gi;

/** A string that is a CSS rule, possibly inside an at-rule. */
export const CSS_SNIPPET = /^\s*(?:@[\w-]+[^{}]*\{\s*)?[^{}<;=]*\{\s*[\w-]+\s*:[^{}]+\}/;

/** Properties whose bare number is a size. Width and height also describe data, so they are left out. */
export const SPACING_PROPERTY =
  /^(?:(?:padding|margin)(?:-?(?:top|right|bottom|left|inline|block)(?:-?(?:start|end))?)?|(?:row-?|column-?)?gap|border(?:-?(?:top|bottom)-?(?:left|right))?-?radius|border-?width|letter-?spacing)$/i;

export const QUOTED_PIECE = /(["'`])((?:(?!\1)[^\\])*)\1/g;

/** Only quoted pieces joined by `+`, which `eval` would concatenate. */
export const LITERAL_CONCATENATION =
  /^\s*(["'`])(?:(?!\1)[^\\])*\1(?:\s*\+\s*(["'`])(?:(?!\2)[^\\])*\2)*\s*;?\s*$/;

export const RELATIVE_JSON = /^\.{1,2}\/.*\.json$/;

export const COLOR_MIX = /color-mix\(/i;

export const PERCENTAGE = /(?<![\w.-])(\d*\.?\d+)%/g;
