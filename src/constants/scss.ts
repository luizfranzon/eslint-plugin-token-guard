import { DEFAULT_UNITS } from './defaults.js';

/** A pattern for the code of a value, with a form that also matches the strings and addresses to skip. */
export interface CodePattern {
  pattern: RegExp;
  skipping: RegExp;
}

function toCodePattern(source: string): CodePattern {
  const text = `url\\(\\s*[^\\s"')][^)]*\\)|"[^"]*"|'[^']*'`;
  return { pattern: new RegExp(source, 'i'), skipping: new RegExp(`${source}|${text}`, 'gi') };
}

/** `// comment`, a block comment, or something that may hold either without starting one. */
export const SCSS_COMMENT_OR_OPAQUE =
  /\/\*[\s\S]*?\*\/|\/\/[^\n\r]*|"(?:[^"\\\n]|\\[\s\S])*"|'(?:[^'\\\n]|\\[\s\S])*'|url\(\s*[^\s"')][^)]*\)/gi;

/** Flags of a Sass variable, which are not part of its value. */
export const SASS_FLAG = /\s*!(?:default|global)\b/gi;

/** `$space`, or `tokens.$space` from a module. */
export const SASS_VARIABLE = /(?:(?<![\w.-])[a-z_][\w-]*\.)?\$([\w-]+)/gi;

export const INTERPOLATION = /#\{([^{}]*)\}/g;

/** `--bs-#{$name}`: a custom property whose name is built. */
export const BUILT_PROPERTY = /--[\w-]*(?:#\{[^{}]*\}[\w-]*)+/g;

/** An unquoted address that is built, such as `url(#{$path}/red.png)`. An image in it is still read. */
export const BUILT_URL = /url\((?!\s*["']?data:)(?:[^()"']|\([^()]*\))*#\{(?:[^()"']|\([^()]*\))*\)/gi;

const NAME = '(?<![\\w.$#-])([a-z_][\\w-]*)';

/** `'tom' + 'ato'`, `'#' + 123456` and `'btn-' + red`: the first string decides that the result is quoted. */
export const JOINED_STRINGS = /(["'])([^"'\\]*)\1\s*\+\s*(?:(["'])([^"'\\]*)\3|([\w-]+)(?![\w(.]))/g;

/** `tom + ato` and `tom + 'ato'`. */
export const JOINED_NAMES = toCodePattern(
  `${NAME}\\s*\\+\\s*(?:(["'])([^"'\\\\]*)\\2|([a-z_][\\w-]*)(?![\\w(.]))`,
);

/** `$prefix + red`. */
export const ADDED_NAME = toCodePattern('(\\$[\\w-]+|\\))\\s*\\+\\s*[a-z_][\\w-]*(?![\\w(.])');

/** A function of `sass:string` given only literals. */
export const STRING_CALL =
  /string\.(to-lower-case|to-upper-case|quote|slice|insert)\(\s*("[^"\\]*"|'[^'\\]*'|[a-z_][\w-]*)\s*((?:,\s*(?:"[^",\\]*"|'[^',\\]*'|[\w-]+)\s*)*)\)/gi;

/** The address and the alias in `@use 'sass:color' as c`. */
export const USE_RULE = /^\s*["']([^"']+)["'](?:\s+as\s+(\*|[\w-]+))?/;

/** The name of a function, before its parenthesis. */
export const CALL_NAME = /(?<![\w.$-])(?:[a-z_][\w-]*\.)?[a-z_][\w-]*(?=\()/gi;

/** Functions that `as *` makes available without a namespace, when they matter here. */
export const MODULE_FUNCTIONS: Record<string, RegExp> = {
  color:
    /^(?:adjust|change|mix|hwb|invert|grayscale|complement|to-space|to-gamut|channel|same|alpha|is-[a-z-]+)$/,
  list: /^(?:nth|append|join|set-nth|zip|slash|index)$/,
  map: /^(?:get|set|merge|deep-merge|remove|deep-remove|keys|values|has-key)$/,
  math: /^(?:div|percentage|round|ceil|floor|abs|min|max|clamp)$/,
  meta: /^inspect$/,
  string: /^(?:unquote|quote|slice|insert|to-lower-case|to-upper-case|index|length)$/,
};

/** The functions Sass had before its modules. Those that share a name with CSS are left out. */
export const LEGACY_FUNCTIONS: Record<string, string> = {
  'adjust-color': 'color.adjust',
  'change-color': 'color.change',
  'scale-color': 'color.scale',
  mix: 'color.mix',
  complement: 'color.complement',
  nth: 'list.nth',
  append: 'list.append',
  join: 'list.join',
  'set-nth': 'list.set-nth',
  zip: 'list.zip',
  index: 'list.index',
  'map-get': 'map.get',
  'map-merge': 'map.merge',
  'map-remove': 'map.remove',
  'map-keys': 'map.keys',
  'map-values': 'map.values',
  'map-has-key': 'map.has-key',
  inspect: 'meta.inspect',
  unquote: 'string.unquote',
  quote: 'string.quote',
  'str-slice': 'string.slice',
  'str-insert': 'string.insert',
  'str-index': 'string.index',
  'str-length': 'string.length',
  'to-lower-case': 'string.to-lower-case',
  'to-upper-case': 'string.to-upper-case',
  percentage: 'math.percentage',
  round: 'math.round',
  abs: 'math.abs',
  ceil: 'math.ceil',
  floor: 'math.floor',
};

/** `$name == red`: what is compared is not used. */
export const COMPARISON = toCodePattern(`(?:[\\w$.-]+\\s*)?[!=]=\\s*(?:"[^"]*"|'[^']*'|[\\w$.#-]+)`);

export const QUOTED_TEXT = /^\s*(["'])([^"'\\]*)\1\s*$/;

/** A value a variable can lend to a text: `'px'` or `13`. */
export const PLAIN_LITERAL = /^\s*(?:"[^"\\#]*"|'[^'\\#]*'|["']#[\da-f]*["']|-?\d*\.?\d+)\s*$/i;

export const UNQUOTE = /string\.unquote\(\s*(["'])([^"'\\]*)\1\s*\)/gi;

const UNITS = DEFAULT_UNITS.join('|');

/** `13 + px` and `13 + 'px'`. */
export const ADDED_UNIT = toCodePattern(`(\\d)\\s*\\+\\s*(["']?)(${UNITS})\\2(?![\\w-])`);

/** `$color: ` before an argument, once its name reads as a custom property. */
export const ARGUMENT_LABEL = /^\s*var\(--([\w-]+)\)\s*:([\s\S]*)$/;

/** `primary: ` before the value of a map. */

export const MAP_KEY = /([(,]\s*)[a-z_-][\w-]*\s*:/gi;

/** Strings and addresses, which the steps that rewrite names leave alone. */
export const OPAQUE_SCSS = /(url\((?:"[^"]*"|'[^']*'|[^)]*)\)|"[^"]*"|'[^']*')/i;

export const FUNCTION_CALL = /"[^"]*"|'[^']*'|(?<![\w.$-])((?:[a-z_][\w-]*\.)?-?[a-z_][\w-]*)\(/gi;

/** Something that decides a value inside the arguments of a function. */
export const LITERAL_ARGUMENT = new RegExp(
  `#[\\da-f]{3,8}(?![\\w-])|(?<![\\w.-])\\d*\\.?\\d+(?:${UNITS})(?![\\w-])|(?<![\\w.-])(?:rgba?|hsla?|hwb|oklab|oklch|lab|lch)\\(`,
  'i',
);

/** `rem(14)` and `px-to-rem(14)`: a size with its unit left out. */
export const UNIT_CONVERTER =
  /^(?:(?:to-?)?(?:rem|em|px)|(?:px|rem|em)-?(?:to|2)-?(?:rem|em|px)|rem-?calc)$/i;

export const BARE_NUMBER = /^\s*-?(\d*\.?\d+)\s*(?:$|,)/;

/** Sass functions that make a colour out of another one. */
export const COLOR_MAKER =
  /^(?:color\.(?:adjust|scale|change|mix|invert|complement|grayscale)|darken|lighten|saturate|desaturate|adjust-hue|invert|grayscale|opacify|transparentize|fade-in|fade-out)$/i;

/** Their second argument is a transparency. */
export const ALPHA_FUNCTION = /^(?:opacify|transparentize|fade-in|fade-out)$/i;

/** Functions that return a number or an answer about a colour. */
export const COLOR_FACT =
  /^(?:color\.(?:channel|red|green|blue|hue|saturation|lightness|whiteness|blackness|alpha|opacity|space|same|is-[a-z-]+)|red|green|blue|hue|saturation|lightness|alpha|list\.index|string\.(?:index|length)|meta\.type-of|type-of)$/i;

/** Functions that look something up by name. */
export const MAP_READER = /^map\.(?:get|has-key|remove|deep-remove|keys|values)$/;

export const ROUNDING = /^math\.(?:round|ceil|floor|abs)$/;

export const LONE_REFERENCE = /^\s*var\(--[\w-]+\)\s*(?:\.\.\.)?\s*$/;

/** The first argument of the CSS `color()`; with any other it is a function of the project. */
export const COLOR_SPACE = /^\s*(?:from\s|srgb|display-p3|a98-rgb|prophoto-rgb|rec2020|xyz)/i;

/** Functions of CSS and Sass whose arguments are values. In any other one, `red` is a name. */
export const VALUE_FUNCTION =
  /^(?:calc(?:-size)?|min|max|clamp|round|abs|mod|rgba?|hsla?|hwb|oklab|oklch|lab|lch|color-mix|light-dark|(?:-webkit-|-moz-)?(?:repeating-)?(?:linear|radial|conic)-gradient|image|(?:-webkit-)?image-set|cross-fade|drop-shadow|blur|brightness|contrast|grayscale|hue-rotate|invert|opacity|saturate|sepia|env|attr|counters?|cubic-bezier|steps|linear|(?:scale|rotate|translate|skew)(?:3d|x|y|z)?|matrix(?:3d)?|perspective|repeat|minmax|fit-content|anchor(?:-size)?|path|polygon|circle|ellipse|inset|rect|xywh|shape|format|local|math\.[\w-]+|meta\.inspect)$/i;

/** Names of variables and maps that hold the widths where a layout changes. */
export const BREAKPOINT_NAME =
  /^(?:[\w-]+-)?(?:breakpoints?|bps?|mq|media-quer(?:y|ies)|screen-(?:xs|sm|md|lg|xl|xxl))(?:-[\w-]+)?$|^(?:screen-)?(?:phone|mobile|tablet|laptop|desktop|widescreen)(?:-(?:min|max|up|down|start|end|small|large|sm|lg|portrait|landscape|width))*$/i;

/** Mixins that wrap a media query, such as `respond-to(768px)`. */
export const QUERY_MIXIN =
  /(?:^|[.-])(?:media|mq|bp|breakpoint|respond|responsive|screen|query|viewport|tablet|desktop|mobile|phone|up|down|between|until|from|(?:min|max)-width)(?:$|-(?!object))/i;

/** `$tablet - 1px`: the usual way to end a range just before the next one. */
export const RANGE_END = /([\w)}])\s*[-+]\s*(?:1|0?\.\d+)px(?![\w-])/gi;

/** `$font-path` talks about files, not about a typeface. */
export const FILE_NAME = /(?:^|-)(?:path|paths|dir|directory|folder|url|file|files|src|version)$/i;

export const SASS_CONSTANT = /^\s*(?:true|false|null)\s*(?:!(?:default|global)\s*)*$/i;

/** An operator between two values, once the arguments of the calls are gone. */
export const ARITHMETIC = /\s[*/+-]\s|\*|^\s*-var|var\/|\/var/;

/** Names of variables that hold names. */
export const VARIANT_NAME =
  /(?:^|-)(?:names?|keys?|variants?|class(?:es)?|themes?|tones?|kinds?|types?|status(?:es)?|states?|severit(?:y|ies)|intents?|modifiers?|skins?|labels?)$/i;

/** Words and commas, with nothing that only a value would have. */
export const NAME_LIST = /^[\s(]*[a-z][\w-]*(?:[\s,]+[a-z][\w-]*)*[\s,)]*(?:!default\s*)?$/i;

/** Mixins that take the name of something, which may be any word. */
export const NAME_MIXIN =
  /(?:^|-)(?:keyframes?|animation|icon|sprite|svg|class|name|area|variant|theme)(?:-|$)/i;

/** Names that say a word is a colour. */
export const PAINT_NAME =
  /colou?r|background|(?:^|-)(?:bg|fill|stroke|border|shadow|paint|gradient|tint|text|outline|primary|secondary|tertiary|accent|brand)(?:-|$)/i;

/** `* 1rem` and `/ 16px` in a function give a number its unit or take it away. */
export const UNIT_CHANGE =
  /\*\s*1(?:px|rem|em)(?![\w-])|(?<![\w.-])1(?:px|rem|em)\s*\*|[/,]\s*16px(?=\s*(?:\)|\*|$))/gi;

/** Functions that weigh the channels of a colour with the factors of a standard. */
export const LUMINANCE_FUNCTION = /lumin|contrast|brightness|yiq|gamma|linear|srgb/i;
