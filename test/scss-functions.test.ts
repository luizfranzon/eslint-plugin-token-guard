import { Preset } from '../src/index.js';
import { describeEvasions, describeLegitimate } from './support.js';

/** The built-in modules, loaded under their usual names. */
const uses = ['color', 'list', 'map', 'math', 'meta', 'string']
  .map((name) => `@use 'sass:${name}';`)
  .join(' ');
const withModules = (code: string) => `${uses} ${code}`;
const evade = (id: string, code: string): [string, string] => [id, withModules(code)];

describeEvasions({
  title: 'Sass functions: sass:color',
  ext: 'scss',
  reported: [
    evade('color', '.a { color: color.invert(tomato); }'),
    evade('color', '.a { color: color.grayscale(tomato); }'),
    evade('color', '.a { color: color.complement(tomato); }'),
    evade('color', '.a { color: color.hwb(9 28% 0%); }'),
    evade('color', '.a { color: color.to-space(tomato, oklch); }'),
    evade('color', '.a { color: color.to-gamut(tomato, $method: clip); }'),
    evade('color', '.a { color: color.change(tomato, $alpha: 1); }'),
    evade('color', '.a { color: complement(tomato); }'),
    evade('derived', '.a { color: color.invert($brand, 37%); }'),
    evade('derived', '.a { color: color.adjust($brand, $hue: 137deg); }'),
    evade('derived', '.a { color: color.change($brand, $hue: 137); }'),
    evade('derived', '.a { color: color.change($brand, $red: 255, $green: 99, $blue: 71); }'),
    evade('derived', '.a { color: color.change($brand, $alpha: 0.53); }'),
    evade('derived', '.a { color: transparentize($brand, 0.37); }'),
  ],
  gaps: [],
});

describeEvasions({
  title: 'Sass functions: sass:string, sass:list, sass:map and sass:meta',
  ext: 'scss',
  reported: [
    evade('color', '.a { color: tom + ato; }'),
    evade('color', ".a { color: tom + 'ato'; }"),
    evade('color', ".a { color: string.unquote('#' + 123456); }"),
    evade('color', '.a { color: string.slice(xtomato, 2); }'),
    evade('color', ".a { color: string.unquote(string.to-lower-case('TOMATO')); }"),
    evade('color', ".a { color: string.unquote(string.slice('xxtomato', 3)); }"),
    evade('color', ".a { color: string.unquote(string.slice('xtomatox', 2, -2)); }"),
    evade('color', ".a { color: string.unquote(string.insert('toto', 'ma', 3)); }"),
    evade('color', ".a { color: #{str-slice('xtomato', 2)}; }"),
    evade('color', '.a { color: list.nth(tomato teal, 1); }'),
    evade('color', '.a { color: nth((tomato, teal), 2); }'),
    evade('color', '$list: list.append($list, #ff6600);'),
    evade('color', '$colors: map.merge($colors, (primary: tomato));'),
    evade('color', '$colors: map.set($colors, primary, tomato);'),
    evade('color', '$colors: map.deep-merge($colors, (dark: (text: tomato)));'),
    evade('size', '$spaces: map-merge($spaces, (md: 13px));'),
    evade('color', '.a { color: meta.inspect(tomato); }'),
    evade('color', "@include meta.load-css('library', $with: (primary: tomato));"),
    evade('color', '.a { color: if(sass($dark): tomato; else: $color-text); }'),
    evade('color', '.a { color: if(sass($dark): $color-text; else: #fff); }'),
    evade('size', '.a { width: if(sass($wide): 437px; else: 100%); }'),
  ],
  gaps: [
    evade('color', ".a { color: meta.call(meta.get-function('same'), tomato); }"),
    evade('size', '@function unit($n) { @return $n * 1px; } .a { width: unit(13); }'),
  ],
});

describeEvasions({
  title: 'SCSS: images that carry a colour',
  ext: 'scss',
  reported: [
    [
      'color',
      ".a { background: url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxwYXRoIGZpbGw9IiNmZjY2MDAiLz48L3N2Zz4='); }",
    ],
    [
      'color',
      '.a { background: url(data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPjxwYXRoIGZpbGw9IiNmZjY2MDAiLz48L3N2Zz4=); }',
    ],
    ['color', `.a { background: url("data:image/svg+xml,%3Csvg fill='%23ff6600'/%3E"); }`],
    ['color', "$head: 'data:image/svg+xml'; .a { background: url('#{$head},<svg fill=%23ff6600 />'); }"],
  ],
  gaps: [],
});

describeEvasions({
  title: 'Sass functions: modules under another name',
  ext: 'scss',
  reported: [
    ['color', "@use 'sass:color' as c; .a { color: c.invert(tomato); }"],
    ['derived', "@use 'sass:color' as c; .a { color: c.adjust($brand, $lightness: -7%); }"],
    ['derived', "@use 'sass:color' as *; .a { color: adjust($brand, $lightness: -7%); }"],
    ['color', '@use "sass:string" as s; .a { color: s.unquote("tom" + "ato"); }'],
    ['color', "@use 'sass:string' as *; .a { color: unquote(to-lower-case('TOMATO')); }"],
    ['size', "@use 'sass:math' as m; .a { width: m.div(13px, 1); }"],
  ],
  gaps: [],
});

describeEvasions({
  title: 'Sass mixins with parameters',
  ext: 'scss',
  reported: [
    ['color', "@use 'theme' with ($primary: teal);"],
    ['color', '.a { @include button($primary: teal); }'],
    ['color', '@mixin button($accent) { color: $accent; } .a { @include button(teal); }'],
    ['color', '.a { @include text-color(tomato); }'],
    ['color', '.a { @include text-color(red); }'],
    ['color', '.a { @include card($space-4, tomato); }'],
    ['color', '.a { @include frame(1px solid red); }'],
    ['color', '.a { @include card($border-color: red); }'],
    ['color', '.a { @include card((background: tomato)...); }'],
    ['font', '.a { @include font-weight(600); }'],
    ['font', '@mixin title($font) { font-family: $font; } .a { @include title(Lobster); }'],
    ['color', '@mixin paint($color) { color: $color; } .a { @include paint(red); }'],
    ['size', '@mixin card { @content(13px); }'],
    ['size', '.a { @include card($space-4...) { margin: 13px; } }'],
  ],
  gaps: [],
});

describeEvasions({
  title: 'Sass functions: strict',
  ext: 'scss',
  preset: Preset.Strict,
  reported: [
    ['duration', '.a { @include transition(opacity 0.2s); }'],
    evade('tokenMath', '.a { margin: ($space-4 * 1.37) auto; }'),
    evade('tokenMath', '.a { margin: math.round($space-4 * 1.37); }'),
    evade('tokenMath', '.a { margin: round($space-4 * 1.37); }'),
    evade('tokenMath', '.a { margin: -($space-4 * 1.37); }'),
    evade('tokenMath', '@function wide($x) { @return $x * 1.37; }'),
    evade('font', '.a { font-size: math.max($text-body, 13px); }'),
  ],
  gaps: [],
});

describeLegitimate({
  title: 'Sass functions: everyday code',
  ext: 'scss',
  accepted: [
    // colours made from tokens
    '.a { color: color.complement($brand); background: color.grayscale($brand); fill: color.invert($brand); }',
    '.a { color: color.change($brand, $alpha: 0.5); background: color.scale($brand, $lightness: 20%); }',
    '.a { color: color.mix($brand, $color-text, $weight: 50%, $method: oklch shorter hue); }',
    '.a { color: color.to-space($brand, oklch); background: transparentize($brand, 0.5); }',
    '.a { color: color.adjust($brand, $hue: 180deg); }',
    '.a { background: rgba(red($brand), green($brand), blue($brand), 0.5); }',
    '$hue: color.channel($brand, "hue", $space: hsl); $light: color.lightness($brand) > 50%;',
    '.a { filter: grayscale(1) invert(1); }',
    // comparisons and names, where a colour word paints nothing
    '$is-red: $name == red;',
    '$is-plain: $name != red and $name != blue;',
    '@function is-red($name) { @return $name == red; }',
    "$class: 'btn-' + red;",
    '$class: $prefix + red;',
    '$color-names: red, green, blue;',
    '$variants: (red, green, blue);',
    '$variant: red;',
    '$text: "red + blue"; $note: "$name == red";',
    '.a { width: round(up, $space-4, $space-2); }',
    '$position: list.index($names, red);',
    '$rest: map.remove($colors, red, blue);',
    '$has: map.has-key($colors, red);',
    '.a { color: map.get((red: $color-red, blue: $color-blue), red); }',
    '.a { color: map.get($themes, dark, red); background: map.get($colors, white); }',
    ".a { color: map.get($colors, 'x') or $color-text; }",
    '$colors: map.merge($colors, (red: $color-red, "white": $surface));',
    '$colors: map.set($colors, red, $color-red);',
    // text and lists
    "$name: string.slice($selector, 2); $id: string.unique-id(); $up: string.to-upper-case('red');",
    ".#{string.slice('.red', 2)} { margin: 0; }",
    '.a { margin: list.nth($spaces, 2); padding: nth($spaces, 1) nth($spaces, 2); }',
    "$path: string.unquote('../img/red.png');",
    '.a { content: string.quote(red); }',
    // the unit of a number, and the end of a range
    '@function strip-unit($n) { @return math.div($n, $n * 0 + 1); }',
    '@function fluid($size) { @return math.div($size, 16px) * 1rem; }',
    '@function to-length($n) { @return $n * 1px; }',
    '@function breakpoint-max($name) { $max: map.get($widths, $name); @return if($max, $max - 0.02px, null); }',
    '$tablet: 768px; $desktop: 1024px; $tablet-max: $desktop - 1px;',
    '@each $breakpoint, $width in (sm: 576px, md: 768px) { .x-#{$breakpoint} { margin: 0; } }',
    // choices between tokens
    '.a { color: if(sass($dark): $color-text; else: $surface); }',
    '.a { color: if(sass($name == red): $color-text; else: $surface); }',
    '.a { font-size: if(sass($big): $text-title; else: $text-body); }',
    '.a { font-size: math.max($text-body, $text-small); font-weight: meta.call($weight, bold); }',
    // a module of the project that shares a name
    "@use 'theme/color' as c; .a { color: c.get(red); background: c.shade(white, 500); }",
    "@use 'theme/color'; .a { color: color.get(red); }",
  ].map((code) => (code.startsWith('@use') ? code : withModules(code))),
  gaps: [],
});

describeLegitimate({
  title: 'Sass mixins with parameters: everyday code',
  ext: 'scss',
  accepted: [
    '.a { @include badge(red); }',
    '.a { @include badge($variant: red); }',
    '.a { @include button-theme(blue, large); }',
    '@mixin badge($variant) { @extend .badge-#{$variant}; } .a { @include badge(red); }',
    '@mixin badge($variant: red) { @extend .badge-#{$variant}; }',
    '@include keyframes(gold) { from { margin: 0; } }',
    '.a { @include animation-name(gold); }',
    ".a { @include icon('red'); }",
    '.a { @include font-weight(bold); @include font-size(lg); @include font-size(3); }',
    '.a { @include size(100%, auto); @include line-clamp(3); @include aspect-ratio(16, 9); }',
    '.a { @include triangle(down, $space-2, $color-text); }',
    '.a { @include card($args...); @include card($space-4, $rest...); }',
    '.a { @include media-up(tablet) { margin: 0; } @include tablet { margin: 0; } }',
    ".a { @include theme.typography('body'); @include m.elevation(2); }",
    '@mixin card { @content($space-4, red); }',
    '.a { @include loop using ($name, $color) { color: $color; } }',
    '.a { @include title($font: body); }',
    '@mixin title($font) { @extend .#{$font}; } .a { @include title(body); }',
    '.a { @include transition(color); @include transition(color $duration-fast ease); }',
    "@include meta.load-css('theme', $with: (primary: $brand));",
  ],
  gaps: [],
});

describeLegitimate({
  title: 'Sass functions: strict',
  ext: 'scss',
  preset: Preset.Strict,
  accepted: [
    '.a { font-size: math.max($text-body, $text-small); z-index: math.max($layer-a, $layer-b); }',
    '.a { margin: ($space-4 * 2) auto; padding: math.div($space-4, 2) math.round($space-4); }',
    '.a { transition-duration: map.get($durations, fast); @include transition(opacity $duration-fast); }',
    '@function luminance($c) { @return 0.2126 * color.channel($c, "red") + 0.7152 * color.channel($c, "green"); }',
    '.a { z-index: if(sass($top): $layer-dialog; else: $layer-page); }',
  ].map(withModules),
  gaps: [],
});
