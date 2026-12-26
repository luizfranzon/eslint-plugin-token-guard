const NAMED_COLOR_LIST = `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue
  blueviolet brown burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan
  darkblue darkcyan darkgoldenrod darkgray darkgreen darkgrey darkkhaki darkmagenta darkolivegreen
  darkorange darkorchid darkred darksalmon darkseagreen darkslateblue darkslategray darkslategrey
  darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite
  forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink
  indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral
  lightcyan lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen
  lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime limegreen linen magenta
  maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue
  mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin
  navajowhite navy oldlace olive olivedrab orange orangered orchid palegoldenrod palegreen
  paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple rebeccapurple red
  rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue
  slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white
  whitesmoke yellow yellowgreen`;

export const NAMED_COLORS: ReadonlySet<string> = new Set(NAMED_COLOR_LIST.split(/\s+/));

/** Colours that component libraries also use as the name of a variant. */
export const VARIANT_COLORS: ReadonlySet<string> = new Set(
  'red orange yellow lime green teal cyan blue indigo violet purple pink brown gray grey black white'.split(
    ' ',
  ),
);

/** Names that can only mean a font, so they are rejected wherever they appear alone. */
export const DISTINCT_FONTS: ReadonlySet<string> = new Set([
  'arial',
  'comic sans ms',
  'courier new',
  'helvetica',
  'helvetica neue',
  'times new roman',
  'trebuchet ms',
  'verdana',
]);

/** Also ordinary words or places, so they count only under a name that talks about fonts. */
export const AMBIGUOUS_FONTS: ReadonlySet<string> = new Set([
  'cursive',
  'fantasy',
  'futura',
  'garamond',
  'georgia',
  'impact',
  'inter',
  'lato',
  'lobster',
  'montserrat',
  'monospace',
  'open sans',
  'poppins',
  'roboto',
  'sans-serif',
  'serif',
  'system-ui',
  'tahoma',
]);
