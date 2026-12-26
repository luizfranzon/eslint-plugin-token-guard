/** Colours the operating system picks, which ignore the project's theme. */
export const SYSTEM_COLORS: ReadonlySet<string> = new Set([
  'accentcolor',
  'accentcolortext',
  'activetext',
  'buttonborder',
  'buttonface',
  'buttontext',
  'canvas',
  'canvastext',
  'field',
  'fieldtext',
  'graytext',
  'highlight',
  'highlighttext',
  'linktext',
  'mark',
  'marktext',
  'selecteditem',
  'selecteditemtext',
  'visitedtext',
]);

/** Properties where a bare word can be a colour; elsewhere `gold` may be an animation or a grid area. */
export const COLOR_PROPERTY =
  /^(?:--.*|color|fill|stroke|background(?:-image)?|.*-color|border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?|border-image(?:-source)?|outline|(?:box|text)-shadow|column-rule|text-decoration|text-emphasis|-webkit-text-stroke|result)$/;

/** Properties that only paint through a function: `content: counter(gold)` does not. */
export const PAINTED_BY_FUNCTION = /^(?:content|list-style(?:-image)?|(?:-webkit-)?(?:backdrop-)?filter)$/;

export const PAINT_FUNCTION = /(?:gradient|drop-shadow|image|color-mix|light-dark)\(/i;

/** Only the transparency of a mask is used, so its colours never show. */
export const MASK_PROPERTY = /^(?:-webkit-)?mask(?:-image|-border(?:-source)?)?$/;

/** An escaped character, such as the `\74 ` of `\74 omato`. */
export const CSS_ESCAPE = /\\([0-9a-f]{1,6})\s?/gi;

/** A custom property named after a typeface: `--font-body` or `--title-font`, not `--font-size-lg`. */
export const FONT_VARIABLE =
  /^--(?:font-(?!(?:size|weight|scale|display|feature|variation|style|stretch|smoothing|line|leading|tracking)\b)[\w-]+|(?:[\w-]+-)?(?:font|typeface|font-family))$/;

/** Families every system resolves, used as the end of a stack. */
export const GENERIC_FAMILY =
  /^(?:sans-serif|serif|monospace|cursive|fantasy|system-ui|math|emoji|ui-(?:sans-serif|serif|monospace|rounded)|inherit|initial|unset|revert|normal|none)$/i;

/** The value `var()` falls back to. */
export const TOKEN_FALLBACK = /var\(\s*--[\w-]+\s*,\s*((?:[^()]|\([^()]*\))+)\)/gi;

export const TIMED_SHORTHAND = /^(?:-webkit-)?(?:transition|animation)$/;

export const TIME = /(?<![\w.-])\d*\.?\d+m?s(?![\w-])/gi;

/** The slant that may open a `font` shorthand; it has no token form. */
export const FONT_SLANT = /^\s*(?:italic|oblique|normal)\s+(?=var\()/i;

export const STRICT_FONT_PROPERTY = /^(?:font|font-family|font-size|font-weight)$/;

/** Strings and `url()` hold addresses and text; token names may contain colour words. */
export const OPAQUE_CSS = /url\((?:"[^"]*"|'[^']*'|[^)]*)\)|"[^"]*"|'[^']*'|--[\w-]+/gi;

export const CSS_WORD = /(?<![\w.$-])[a-z]+(?![\w(-])/gi;

export const NAMED_PAINT = /(?:fill|stroke|stop-color|color)\s*[=:]\s*["']?([a-z]+)/gi;

/** A token and nothing that shows beside it. */
export const LONE_TOKEN = /^\s*var\(\s*(--[\w-]+)\s*\)\s*(?:none)?\s*$/i;

export const REMOTE_IMPORT = /^(?:url\()?\s*["']?(?:https?:)?\/\/[^"')\s]+/i;

/** A hue turned by an angle, or a channel set to a number, inside a mix of colours. */
export const COLOR_CHANNEL =
  /\$[a-z]+: \d*\.?\d+(?:deg)?|(?<![\w.-])\d*\.?\d+(?:deg|grad|rad|turn)(?![\w-])/i;

/** A comment, or something that may hold `/*` without starting one. */
export const CSS_COMMENT_OR_OPAQUE =
  /\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\[\s\S])*"|'(?:[^'\\\n]|\\[\s\S])*'|url\(\s*[^\s"')][^)]*\)/gi;

/** A token scaled by a fraction lands between the steps of the scale. */
export const FRACTIONAL_FACTOR = /[*/]\s*-?\d*\.\d+|(?<![\w-])\d*\.\d+\s*\*|(?<!%\s*)\*\s*\d+\s*\/\s*\d+/i;

export const SCALED_TOKEN = /(?:calc|min|max|clamp)\(.*var\(/is;

export const FRACTIONAL_VIEWPORT = /(?<![\w.-])\d*\.\d+(?:[dsl]?v|cq)(?:w|h|i|b|min|max)(?![\w-])/i;

export const LARGE_FRACTION = /(?<![\w.-])(?:1[3-9]|[2-9]\d|\d{3,})(?:\.\d+)?fr(?![\w-])/i;

export const RECOLOR_FILTER =
  /(?:hue-rotate|saturate|brightness|sepia|invert|contrast|grayscale|opacity)\(\s*(?!(?:0|1|100%|var\(\s*--[\w-]+\s*\))\s*\))[^)]*\)/i;

export const SCALE_FUNCTION =
  /scale(?:3d|x|y|z)?\(\s*(?!(?:-?[01]|-?100%|var\(\s*--[\w-]+\s*\))(?:\s*,\s*(?:-?[01]|-?100%|var\(\s*--[\w-]+\s*\)))*\s*\))[^)]*\)/i;

/** Values that leave size and visibility as they are. */
/** The horizontal and vertical scale of a matrix. */
export const MATRIX = /matrix\(\s*(-?[\d.]+)\s*,[^,]+,[^,]+,\s*(-?[\d.]+)/i;

export const NEUTRAL_AMOUNT = /^(?:0|1|100%|normal|auto|none|reset|inherit|initial|unset|revert|var\(.*)$/i;

/** A token used where its name says it does not belong. `--shadow-color` is a colour all the same. */
export const TOKEN_ROLES = [
  // the shorthand also takes a position, so only a lone token is judged
  {
    property: /^background$/,
    foreign: /^\s*var\(\s*(--(?:space|spacing|radius|font|duration)-(?![\w-]*colou?r)[\w-]+)\s*\)\s*$/i,
  },
  { property: /^font-size$/, foreign: /var\(\s*(--(?:space|spacing|radius|color)-[\w-]+)/i },
  { property: /^(?:margin|padding|gap)(?:-[a-z-]+)?$/, foreign: /var\(\s*(--(?:text|font|color)-[\w-]+)/i },
  {
    property: /^(?:color|background-color|border-color|fill|stroke)$/,
    foreign: /var\(\s*(--(?:space|spacing|radius|font|duration|shadow)-(?![\w-]*colou?r)[\w-]+)/i,
  },
];
