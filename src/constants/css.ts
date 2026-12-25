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
  /^(?:--.*|color|fill|stroke|background|.*-color|border(?:-(?:top|right|bottom|left|block|inline)(?:-(?:start|end))?)?|outline|(?:box|text)-shadow)$/;

export const STRICT_FONT_PROPERTY = /^(?:font|font-family|font-size|font-weight)$/;

/** Strings and `url()` hold addresses and text; token names may contain colour words. */
export const OPAQUE_CSS = /url\((?:"[^"]*"|'[^']*'|[^)]*)\)|"[^"]*"|'[^']*'|--[\w-]+/gi;

export const CSS_WORD = /(?<![\w.-])[a-z]+(?![\w(-])/gi;

export const DATA_URL = /url\(\s*(["']?)(data:(?:(?!\1\)).)+)\1\)/i;

export const NAMED_PAINT = /(?:fill|stroke|stop-color|color)\s*[=:]\s*["']?([a-z]+)/gi;

export const REMOTE_IMPORT = /^(?:url\()?\s*["']?(?:https?:)?\/\/[^"')\s]+/i;

/** A comment, or something that may hold `/*` without starting one. */
export const CSS_COMMENT_OR_OPAQUE =
  /\/\*[\s\S]*?\*\/|"(?:[^"\\\n]|\\[\s\S])*"|'(?:[^'\\\n]|\\[\s\S])*'|url\(\s*[^\s"')][^)]*\)/gi;

/** A token scaled by a fraction lands between the steps of the scale. */
export const FRACTIONAL_FACTOR = /var\([^()]*\)\s*[*/]\s*-?\d*\.\d+|-?\d*\.\d+\s*\*\s*var\([^()]*\)/i;

export const FRACTIONAL_VIEWPORT = /(?<![\w.-])\d*\.\d+[dsl]?v(?:w|h|i|b|min|max)(?![\w-])/i;

export const LARGE_FRACTION = /(?<![\w.-])(?:1[3-9]|[2-9]\d|\d{3,})(?:\.\d+)?fr(?![\w-])/i;

export const RECOLOR_FILTER = /(?:hue-rotate|saturate|brightness|sepia)\(\s*(?!(?:0|1|100%)\s*\))[^)]*\)/i;

export const SCALE_FUNCTION = /scale(?:3d|x|y|z)?\(\s*(?!(?:-?[01])(?:\s*,\s*-?[01])*\s*\))[^)]*\)/i;

/** Values that leave size and visibility as they are. */
export const NEUTRAL_AMOUNT = /^(?:0|1|100%|normal|none|reset|inherit|initial|unset|revert|var\(.*)$/i;

/** A token used where its name says it does not belong. */
export const TOKEN_ROLES = [
  { property: /^font-size$/, foreign: /var\(\s*(--(?:space|spacing|radius|color)-[\w-]+)/i },
  { property: /^(?:margin|padding|gap)(?:-[a-z-]+)?$/, foreign: /var\(\s*(--(?:text|font|color)-[\w-]+)/i },
  {
    property: /^(?:color|background-color|border-color|fill|stroke)$/,
    foreign: /var\(\s*(--(?:space|spacing|radius|font|duration|shadow)-[\w-]+)/i,
  },
];
