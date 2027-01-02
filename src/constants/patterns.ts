export const HEX_COLOR = /(?<![\w&/-])#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})(?![\w-])/gi;

export const COLOR_FUNCTION = /(?<![\w.-])(?:rgba?|hsla?|hwb|oklab|oklch|lab|lch|color(?!\(s\)))\(/gi;

/** Every value the rules look for in a text has a digit or one of these. */
export const VALUE_HINT = /[#(\d<{[]|data:|-(?:black|white)/i;

/** `ms` only: a bare `s` would match text such as "1990s". */
export const FIXED_DURATION = /(?<![\w.-])\d*\.?\d+ms(?![\w-])/i;

export const BREAKPOINT = /\(\s*(?:(?:min|max)-)?width\s*[:<>]=?\s*(\d*\.?\d+(?:px|rem|em))/i;

/** Markup or a URL that carries its own CSS. */
export const STYLE_MARKUP =
  /<style[\s>]|<[a-z][^<>]*\sstyle\s*=|<[a-z](?:[^<>"']|"[^"]*"|'[^']*')*?(?<=["'\s])style\s*=|^\s*data:text\/css/i;

/** `onclick="this.style.color = …"`, except for the custom properties a script may set. */
export const HANDLER_STYLE_WRITE =
  /\.style(?:\.\w+|\[[^\]]+\])*\s*[+]?=(?!=)|\.style\.setProperty\(\s*(?!["']--)/;

export const EVENT_HANDLER = /^on[a-z]+$/;

/** `$(el)`, `jQuery(el)` or a variable named `$card`. */
export const JQUERY_NAME = /^(?:\$\w*|jQuery)$/;

export const REPEATED_BREAK = /<br\s*\/?>(?:\s|&nbsp;)*<br\b/i;

export const STYLE_ELEMENT = /<style[\s>][\s\S]*?<\/style>/gi;

/** An SVG image written into an address: its encoding and its content. */
export const SVG_DATA_URL = /data:image\/svg\+xml([^,]*),([\s\S]*)/i;

/** Tags of the CSS-in-JS libraries. */
export const STYLE_TAG = /^(?:styled|css|keyframes|createGlobalStyle|injectGlobal)$/;

export const LINE_COMMENT = /^\s*\/\/.*$/gm;

/** Text in brackets without spaces, where utility classes write a space as an underscore. */
export const BRACKETED = /\[[^[\]\s]*\]/g;

/** `bg-[tomato]`: utilities that take a colour or a font. */
export const ARBITRARY_VALUE =
  /(?<![\w-])(bg|text|border(?:-[xytrblse])?|fill|stroke|ring|ring-offset|outline|shadow|from|via|to|accent|caret|decoration|divide|placeholder|font)-\[([^[\]\s]+)\]/g;

/** `[color:tomato]`. */
export const ARBITRARY_PROPERTY = /(?<![\w\]-])\[([a-z-]+):([^[\]\s]+)\]/g;

const PALETTE_UTILITY =
  'bg|text|border(?:-(?:[xytrblse]|b[se]))?|fill|stroke|ring|ring-offset|inset-ring|outline|shadow|inset-shadow|drop-shadow|text-shadow|from|via|to|accent|caret|decoration|divide|placeholder|scrollbar-thumb|scrollbar-track';
const PALETTE_HUE =
  'red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose|slate|gray|zinc|neutral|stone|mauve|olive|mist|taupe';
const PALETTE_COLOR = `(?:${PALETTE_HUE})-(?:50|[1-9]00|950)|black|white`;
/** The `/50`, `/[.3]` or `/(--alpha)` after the colour. */
const UTILITY_ALPHA = String.raw`\/(?:[\d.]+|\[[^\]\s]+\]|\([^)\s]+\))`;

/** `text-red-500` and `bg-white/50`: the palette that comes with Tailwind. A path such as `img/bg-white.png`
 * and a selector such as `.bg-white` are not one, but the `class.bg-white` Angular binds is. */
export const PALETTE_CLASS = new RegExp(
  String.raw`(?<![\w/-])(?<!(?<!\bclass)\.)(?:${PALETTE_UTILITY})-(${PALETTE_COLOR})(?:${UTILITY_ALPHA})?(?![\w./-])`,
  'g',
);

/** Attributes and keys that name a thing, such as `data-testid`; `data-class` may still be a class. */
export const MENTION_NAME =
  /^(?:data-(?!.*class).+|for|htmlFor|name|key|path|redirectTo|routerLink|testI[dD])$/;

/** `kind() === 'bg-white'`, either way round. */
export const QUOTED_COMPARISON =
  /[!=]==?\s*(?:'[^']*'|"[^"]*"|`[^`]*`)|(?:'[^']*'|"[^"]*"|`[^`]*`)\s*[!=]==?/g;

export const CLASS_ATTRIBUTE = /class/i;

export const REPLACE_METHOD = /^replace(?:All)?$/;

export const ERROR_CLASS = /(?:Error|Exception)$/;

export const FONT_WEIGHT_NUMBER = /^\d{1,4}$/;

export const COLOR_NAME_HINT = /colou?r|background|fill|stroke|tint|accent|brand|palette/i;

/** `brand: 'Coral'` is the name of a company. */
export const PRODUCT_NAME = /^brand(?:_?name)?$/i;

export const PROPER_NOUN = /^[A-Z]/;

export const FONT_NAME_HINT = /font|typeface|family(?!_?name)/i;

/** `Order #1234`, `issue #add` or `Tickets #123, #456`: references in a sentence, not colours. */
export const PROSE_REFERENCE =
  /(?:\b[A-Z][a-z]+|\b(?:order|issue|ticket|item|number|pr|bug))\s+#[0-9a-f]{3,4}(?![\w-])(?:(?:,|\s+(?:and|e|&))\s*#\d{3,8}(?![\w-]))*/g;

/** `Pedido #123456`: digits only, after a capitalised word or a usual name for a record. */
export const LONG_REFERENCE =
  /(?<![\w-])([A-Z][a-zà-ÿ]+|[A-Z]{2,}|order|issue|ticket|item|number|pr|bug)\s+#(?:\d{6}|\d{8})(?![\w-])/g;

/** `Fix the header (#123)`. */
export const PARENTHESIZED_REFERENCE = /(?<![\w-])\(#\d+\)/g;

/** Words that stand next to a colour in CSS, so the digits after or before them are one. */
const CSS_NEIGHBOUR =
  'solid|dashed|dotted|double|groove|ridge|inset|outset|thin|medium|thick|none|auto|transparent|center|top|bottom|left|right|scroll|fixed|local|repeat|cover|contain';

/** Words that may open a CSS value, in any case. */
export const CSS_KEYWORD = new RegExp(
  `^(?:${CSS_NEIGHBOUR}|normal|bold|bolder|lighter|italic|oblique|small|large|all|row|column|dense|inline|block|stretch|over|under|underline|content|span|to|from|at|in)$`,
  'i',
);

/** A capitalised word followed by a space. */
export const SENTENCE_START = /^([A-ZÀ-Ý][a-zà-ÿ]*)\s/;

export const CSS_SYNTAX = /[[\]{}();]/;

/** Rules, tags, class names and function calls. A bracket after a space belongs to the sentence. */
export const CODE_SYNTAX = /[[\]{}<>;]|[\w-]\(/;

/** Commas between the items of a list, not between the arguments of a function. */
export const LIST_COMMA = /,(?![^()]*\))/;

/** An address with a folder or an extension, such as `/img/24px/home.svg`. */
export const FILE_PATH = /^(?:https?:\/|\.{1,2})?\/[^\s()]*(?:\/|\.[a-z])[^\s()]*$/i;

/** `30cm x 20cm`: CSS never separates two sizes with an x. */
export const OBJECT_DIMENSIONS =
  /(?<![\w.-])\d+(?:[.,]\d+)?(?:\s?(?:px|cm|mm|in|m))?(?:\s*[x×]\s*\d+(?:[.,]\d+)?(?:\s?(?:px|cm|mm|in|m))?)+(?![\w-])/gi;

/** `url(#fade)`: a gradient, mask or filter defined in the same document. */
export const LOCAL_REFERENCE = /url\(\s*["']?#[\w-]+["']?\s*\)/gi;

export const URL_FRAGMENT = /^#[\w-]+$/;

export const PATH_START = /^(?:https?:\/\/|\.{0,2}\/)/i;

export const LINK_COMPONENT = /link|navigate/i;

export const SELECTOR_FUNCTION = /^(?:\$|jQuery)$/;

export const NAVIGATOR = /^(?:router|navigation|history|navigate)$/i;

export const NAVIGATION_METHOD = /^(?:push|replace|navigate)$/;

/** `see #404` or `#404 not found`: digits only, among ordinary words. */
export const NUMERIC_REFERENCE = new RegExp(
  `(?<![\\w-])(?!(?:${CSS_NEIGHBOUR})\\b)[a-z]{2,}:?\\s+#\\d{3,4}(?![\\w-])|^\\s*#\\d{3,4}(?=\\s+(?!(?:${CSS_NEIGHBOUR})\\b)[a-z]{2,})`,
  'gi',
);

/** A width query with its parentheses and up to two sizes, to drop the ones the project allows. */
export const WIDTH_QUERY =
  /\(\s*(?:(\d*\.?\d+(?:px|rem|em))\s*[<>]=?\s*)?(?:(?:min|max)-)?(?:width|inline-size)\s*(?:[:<>=]=?\s*(\d*\.?\d+(?:px|rem|em))\s*)?\)/gi;

/** A token reference with nothing hardcoded beside it. */
export const TOKEN_REFERENCE = /^\s*var\(\s*--[\w-]+\s*\)\s*$/;

/** A token without a fallback, anywhere in a value. */
export const TOKEN_USE = /var\(\s*--[\w-]+\s*\)/gi;

export const MATH_EXPRESSION = /^\s*(?:calc|min|max|clamp)\(.*\)\s*$/is;

export const MATH_FUNCTION = /(?<![\w-])(?:calc|min|max|clamp)\(/gi;

export const WHOLE_NUMBER = /(?<![\w.])\d+(?![\w.%])/g;

export const EXPRESSION_SYMBOLS = /^[\s()+*/,-]*$/;

/** `hsl(var(--primary))`, with an optional transparency, which is the only number it may hold. */
export const TOKEN_CHANNELS =
  /(?<![\w-])(?:rgba?|hsla?|hwb|oklab|oklch|lab|lch)\(\s*var\(\s*--[\w-]+\s*\)(?:[\s,]+var\(\s*--[\w-]+\s*\))*\s*(?:[,/]\s*(\d*\.?\d+%?|var\(\s*--[\w-]+\s*\))\s*)?\)/gi;

/** Values that decide nothing: a reset, or an animation too short to be seen. */
export const HARMLESS_VALUE = /^\s*(?:0|normal|auto|null|true|false|0(?:\.0+)?s|(?:0?\.\d+|[01])ms)\s*$/i;

/** Attributes of `<animate>` and `<set>` that hold the animated value. */
export const ANIMATED_VALUE = /^(?:from|to|by|values)$/;

/** Props that take the name of a step in the scale of a component library. */
export const STEP_PROP = /^font(?:Size|Weight)$/;

/** `lg` or `body-md`, but not a size or weight CSS knows by name. */
export const STEP_NAME =
  /^(?!(?:(?:x{1,3}-)?(?:small|large)|medium|smaller|larger|bold|bolder|lighter)$)[a-z][\w-]*(?:\.[\w-]+)*$/i;

/** A unitless amount or a percentage, such as a progress ratio. */
export const PLAIN_AMOUNT = /^\s*(?:-?\d*\.?\d+%?)?\s*$/;

/** A `--name: value` pair, in CSS or as quoted keys in a script. */
export const TOKEN_DECLARATION = /["']?(--[\w-]+)["']?\s*:\s*["']?([^;"'\n}]+)/g;

/** A `$name: value` statement of Sass. */
export const SASS_DECLARATION = /(?:^|[;{}])\s*(\$[\w-]+)\s*:\s*([^;{}]+)/g;

/** Values that do not hardcode a design decision. A `var()` may still hide a literal fallback. */
export const ALLOWED_VALUE =
  /^\s*(?:$|var\(|url\(|(?:none|inherit|initial|unset|revert|currentColor|transparent|context-fill|context-stroke)(?![\w-]))/i;

/** HTML and SVG elements start in lower case; components do not. */
export const INTRINSIC_ELEMENT = /^[a-z]/;

/** `(max-width: 600px)` alone, as `matchMedia` takes it. Like `@media`, it cannot use a variable. */
export const MEDIA_QUERY =
  /^\s*(?:(?:only|not|and|or|screen|print|all)\b\s*|,\s*|\((?:\s*[\d.]+[a-z]+\s*[<>]=?)?\s*(?:(?:min|max)-)?(?:width|height|orientation|hover|pointer|prefers-[a-z-]+)\b[^()]*\)\s*)+$/i;

/** The colour of the browser around the page, in `{ name: 'theme-color', content: '#ff6600' }`. */
export const BROWSER_COLOR_NAME = /^(?:theme-color|msapplication-\w*color)$/i;

/** Elements with a size of their own, where `width="24px"` is `width="24"`. */
export const DRAWN_ELEMENT =
  /^(?:svg|rect|circle|ellipse|line|image|use|pattern|mask|filter|marker|symbol|foreignObject|img|canvas|video|iframe)$/;

/** What is drawn inside these only cuts a shape out: its colour is never seen. */
export const CUTTING_ELEMENT = /^(?:clipPath|mask)$/;

/** The attributes that place and size them. */
export const GEOMETRY_ATTRIBUTE = /^(?:width|height|[xy][12]?|c[xy]|r[xy]?)$/;

/** `<option>` and `<mat-option>`, whose value is offered to the person. */
export const OPTION_ELEMENT = /(?:^|-)option$/;

export const COMPARISON = /^[!=]==?$/;

/** The custom property a line declares, in CSS, style attributes and objects. */
export const VARIABLE_DECLARATION = /(--[\w-]+)["']?\s*:/g;

/** `--color-#{$name}: …`: Sass declares every name that starts this way. */
export const BUILT_DECLARATION = /(--[\w-]*)#\{[^{}]*\}(?:[\w-]|#\{[^{}]*\})*\s*:/g;

/** A custom property declared by a script, `setStyle` being the one of Angular, or by `@property`. */
export const VARIABLE_REGISTRATION =
  /(?:setProperty\(\s*["'`]|setStyle\([^,()]*(?:\([^()]*\))?[^,()]*,\s*["'`]|@property\s+)(--[\w-]+)/g;

/** The parameters of a custom function: `@function --double(--x)`. */
export const FUNCTION_PARAMETERS = /@function\s+--[\w-]+\(([^)]*)\)/g;

export const VARIABLE_NAME = /(--[\w-]+)/g;

/** Astro's `define:vars={{ accent }}` declares `--accent`. */
export const DEFINE_VARS = /define:vars=\{\{([\s\S]*?)\}\}/g;

export const VARIABLE_USE = /var\(\s*(--[\w-]+)\s*(?=[,)])/gi;

export const CSS_COMMENT = /\/\*[\s\S]*?\*\//g;

export const MARKUP_TAG = /<[a-z][\w-]*\s[^<>]*>/gi;

export const PAINT_ATTRIBUTE =
  /(?<![\w-])(color|bgcolor|fill|stroke|stop-color|face)\s*=\s*["']?([a-z][a-z -]*?)(?=["'\s/>])/gi;

/** A string that is a CSS rule, possibly inside an at-rule. */
export const CSS_SNIPPET =
  /^\s*(?:@[\w-]+[^{};]*;\s*)*(?:@[\w-]+[^{}]*\{\s*)?(?:[^{}<;=[]|\[[^\]]*\])*\{\s*[\w-]+\s*:[^{}]+\}/;

/** Properties whose bare number is a size. Width and height also describe data, so they are left out. */
export const SPACING_PROPERTY =
  /^(?:(?:(?:scroll-?)?(?:padding|margin))(?:-?(?:top|right|bottom|left|inline|block)(?:-?(?:start|end))?)?|(?:row-?|column-?)?gap|border(?:-?(?:top|bottom|start|end)-?(?:left|right|start|end))?-?radius|(?:border(?:-?(?:top|right|bottom|left|inline|block)(?:-?(?:start|end))?)?|outline|column-?rule)-?width|outline-?offset|text-?indent|letter-?spacing)$/i;

export const QUOTED_PIECE = /(["'`])((?:(?!\1)[^\\])*)\1/g;

/** Only quoted pieces joined by `+`, which `eval` would concatenate. */
export const LITERAL_CONCATENATION =
  /^\s*(["'`])(?:(?!\1)[^\\])*\1(?:\s*\+\s*(["'`])(?:(?!\2)[^\\])*\2)*\s*;?\s*$/;

/** `#1234` made from a number is as likely an issue as a colour. */
export const ISSUE_NUMBER = /^#\d+$/;

/** Tags that show nothing when empty and without attributes. */
export const TEXT_WRAPPER = /^(?:span|div|p|b|i|em|strong|small)$/;

export const PAINT_STYLE = /^(?:fill|stroke)Style$/;

export const RELATIVE_JSON = /^\.{1,2}\/.*\.json$/;

export const COLOR_MIX = /color-mix\(/i;

export const PERCENTAGE = /(?<![\w.-])(\d*\.?\d+)%/g;
