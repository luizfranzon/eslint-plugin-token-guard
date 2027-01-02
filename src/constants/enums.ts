export enum PluginInfo {
  Name = 'eslint-plugin-token-guard',
  Version = '0.4.1',
  Namespace = 'token-guard',
}

export enum RuleName {
  NoLiteralValues = 'no-literal-values',
  NoInlineStyle = 'no-inline-style',
  NoLiteralCss = 'no-literal-css',
  NoRepeatedBr = 'no-repeated-br',
}

export enum RuleId {
  NoLiteralValues = 'token-guard/no-literal-values',
  NoInlineStyle = 'token-guard/no-inline-style',
  NoLiteralCss = 'token-guard/no-literal-css',
  NoRepeatedBr = 'token-guard/no-repeated-br',
}

export enum Severity {
  Error = 'error',
  Warn = 'warn',
}

export enum MessageId {
  Color = 'color',
  Size = 'size',
  Font = 'font',
  InlineAttribute = 'inlineAttribute',
  InlineScript = 'inlineScript',
  InlineMarkup = 'inlineMarkup',
  Shadow = 'shadow',
  ZIndex = 'zIndex',
  Duration = 'duration',
  Breakpoint = 'breakpoint',
  RemoteImport = 'remoteImport',
  SameColor = 'sameColor',
  TokenRole = 'tokenRole',
  TokenMath = 'tokenMath',
  MagicNumber = 'magicNumber',
  Derived = 'derived',
  Scale = 'scale',
  RepeatedBr = 'repeatedBr',
  UnknownToken = 'unknownToken',
  FontFace = 'fontFace',
  ImportedValue = 'importedValue',
  Palette = 'palette',
}

export enum NodeType {
  ArrayExpression = 'ArrayExpression',
  ArrayPattern = 'ArrayPattern',
  ArrowFunctionExpression = 'ArrowFunctionExpression',
  AssignmentPattern = 'AssignmentPattern',
  AstroHTMLComment = 'AstroHTMLComment',
  AstroRawText = 'AstroRawText',
  Block = 'Block',
  AssignmentExpression = 'AssignmentExpression',
  BinaryExpression = 'BinaryExpression',
  CallExpression = 'CallExpression',
  ConditionalExpression = 'ConditionalExpression',
  Decorator = 'Decorator',
  ExportAllDeclaration = 'ExportAllDeclaration',
  ExportNamedDeclaration = 'ExportNamedDeclaration',
  FunctionDeclaration = 'FunctionDeclaration',
  FunctionExpression = 'FunctionExpression',
  Identifier = 'Identifier',
  ImportDeclaration = 'ImportDeclaration',
  ImportExpression = 'ImportExpression',
  JSXAttribute = 'JSXAttribute',
  Line = 'Line',
  JSXElement = 'JSXElement',
  JSXEmptyExpression = 'JSXEmptyExpression',
  JSXFragment = 'JSXFragment',
  JSXExpressionContainer = 'JSXExpressionContainer',
  JSXIdentifier = 'JSXIdentifier',
  JSXNamespacedName = 'JSXNamespacedName',
  JSXOpeningElement = 'JSXOpeningElement',
  JSXSpreadAttribute = 'JSXSpreadAttribute',
  JSXText = 'JSXText',
  Literal = 'Literal',
  LogicalExpression = 'LogicalExpression',
  MemberExpression = 'MemberExpression',
  ObjectExpression = 'ObjectExpression',
  NewExpression = 'NewExpression',
  ObjectPattern = 'ObjectPattern',
  Program = 'Program',
  Property = 'Property',
  PropertyDefinition = 'PropertyDefinition',
  ReturnStatement = 'ReturnStatement',
  SequenceExpression = 'SequenceExpression',
  SpreadElement = 'SpreadElement',
  StyleSheet = 'StyleSheet',
  TaggedTemplateExpression = 'TaggedTemplateExpression',
  SwitchCase = 'SwitchCase',
  TemplateElement = 'TemplateElement',
  TemplateLiteral = 'TemplateLiteral',
  TSAsExpression = 'TSAsExpression',
  TSEnumDeclaration = 'TSEnumDeclaration',
  TSEnumMember = 'TSEnumMember',
  TSLiteralType = 'TSLiteralType',
  TSNonNullExpression = 'TSNonNullExpression',
  TSSatisfiesExpression = 'TSSatisfiesExpression',
  UnaryExpression = 'UnaryExpression',
  UpdateExpression = 'UpdateExpression',
  VariableDeclaration = 'VariableDeclaration',
  VariableDeclarator = 'VariableDeclarator',
}

export enum ColorAttribute {
  Fill = 'fill',
  Stroke = 'stroke',
  Color = 'color',
  BgColor = 'bgcolor',
  BgColorCamel = 'bgColor',
  FloodColor = 'flood-color',
  FloodColorCamel = 'floodColor',
  LightingColor = 'lighting-color',
  LightingColorCamel = 'lightingColor',
  StopColor = 'stop-color',
  StopColorCamel = 'stopColor',
}

export enum FontName {
  Family = 'font-family',
  Size = 'font-size',
  Weight = 'font-weight',
  FamilyCamel = 'fontFamily',
  SizeCamel = 'fontSize',
  WeightCamel = 'fontWeight',
}

/** Attributes and keys whose values look like design values but are not. */
export enum IgnoredName {
  Href = 'href',
  XlinkHref = 'xlink:href',
  XlinkHrefCamel = 'xlinkHref',
  Src = 'src',
  SrcSet = 'srcset',
  Sizes = 'sizes',
  Media = 'media',
  Id = 'id',
  ImageSizes = 'imageSizes',
  /** Of `IntersectionObserver`, which does not read CSS variables. */
  RootMargin = 'rootMargin',
}

/** Attributes that hold text for people. */
export enum TextAttribute {
  Alt = 'alt',
  Placeholder = 'placeholder',
  Title = 'title',
  AriaLabel = 'aria-label',
  AriaDescription = 'aria-description',
}

/** Calls that compare the value they are given, and do nothing else with it. */
export enum CompareMethod {
  Includes = 'includes',
  StartsWith = 'startsWith',
  EndsWith = 'endsWith',
  IndexOf = 'indexOf',
  ToBe = 'toBe',
  ToEqual = 'toEqual',
  ToStrictEqual = 'toStrictEqual',
  ToContain = 'toContain',
  ToHaveAttribute = 'toHaveAttribute',
  ToHaveStyle = 'toHaveStyle',
  ToHaveValue = 'toHaveValue',
}

/** Calls that look for a class, or take it away, which never paints it. */
export enum MentionMethod {
  Contains = 'contains',
  Delete = 'delete',
  GetElementsByClassName = 'getElementsByClassName',
  Has = 'has',
  HasClass = 'hasClass',
  Remove = 'remove',
  RemoveClass = 'removeClass',
  ToHaveClass = 'toHaveClass',
  ToHaveClassName = 'toHaveClassName',
}

/** Names that hold a CSS selector. */
export enum SelectorName {
  Selector = 'selector',
  HostSelector = 'hostSelector',
}

/** Names that hold an address, so `#add` under them is an anchor. */
export enum FragmentName {
  To = 'to',
  Url = 'url',
}

export enum BrowserThemeName {
  ThemeColor = 'themeColor',
  Viewport = 'viewport',
  Metadata = 'metadata',
}

/** `#add` in querySelector('#add') is a selector, not a colour. */
export enum SelectorMethod {
  QuerySelector = 'querySelector',
  QuerySelectorAll = 'querySelectorAll',
  GetElementById = 'getElementById',
  Closest = 'closest',
  Matches = 'matches',
  Locator = 'locator',
  // of the test harnesses of Angular
  LocatorFor = 'locatorFor',
  LocatorForAll = 'locatorForAll',
  LocatorForOptional = 'locatorForOptional',
}

export enum StyleName {
  Style = 'style',
  AttributeStyleMap = 'attributeStyleMap',
  Animate = 'animate',
  CreateElement = 'createElement',
  KeyframeEffect = 'KeyframeEffect',
  NgStyle = 'ngStyle',
  Sanitize = 'sanitize',
  /** `SecurityContext.STYLE`. */
  StyleContext = 'STYLE',
}

/** Functions that build an element from a tag or component and its props. */
export enum ElementFactory {
  CreateElement = 'createElement',
  CloneElement = 'cloneElement',
  Jsx = 'jsx',
  Jsxs = 'jsxs',
  JsxDev = 'jsxDEV',
}

export enum StylesheetMethod {
  /** Of Angular's `DomSanitizer`: what it returns can only become a style. */
  TrustStyle = 'bypassSecurityTrustStyle',
  InsertRule = 'insertRule',
  ReplaceSync = 'replaceSync',
}

export enum StyleMapMethod {
  Set = 'set',
  Append = 'append',
  Delete = 'delete',
}

/** Calls whose result can be worked out from their literal arguments. */
export enum JoinMethod {
  Join = 'join',
  ToString = 'toString',
  FromCharCode = 'fromCharCode',
  FromCodePoint = 'fromCodePoint',
  ToFixed = 'toFixed',
  Reduce = 'reduce',
}

export enum Operator {
  Assign = '=',
  Plus = '+',
  Minus = '-',
  Times = '*',
  Divide = '/',
  Remainder = '%',
  Power = '**',
  Append = '+=',
}

export enum VariableKind {
  Const = 'const',
  Let = 'let',
}

export enum StyleWriteMethod {
  SetProperty = 'setProperty',
  RemoveProperty = 'removeProperty',
  /** Of Angular's `Renderer2`, which takes the element first. */
  SetStyle = 'setStyle',
  RemoveStyle = 'removeStyle',
}

export enum SetAttributeMethod {
  SetAttribute = 'setAttribute',
  SetAttributeNS = 'setAttributeNS',
}

export enum GlobalName {
  Object = 'Object',
  Assign = 'assign',
  DefineProperty = 'defineProperty',
  Undefined = 'undefined',
  Hash = 'hash',
  Reflect = 'Reflect',
  String = 'String',
  Atob = 'atob',
  Array = 'Array',
  Buffer = 'Buffer',
  Console = 'console',
  FontFace = 'FontFace',
  Eval = 'eval',
  Require = 'require',
  Math = 'Math',
  Map = 'Map',
  FromEntries = 'fromEntries',
  StyleDeclaration = 'CSSStyleDeclaration',
}

/** What `no-literal-values` can look for; each one is switched on or off through `check`. */
export enum Category {
  Color = 'color',
  Size = 'size',
  Font = 'font',
  Shadow = 'shadow',
  ZIndex = 'zIndex',
  Duration = 'duration',
  Breakpoint = 'breakpoint',
  TokenMath = 'tokenMath',
  Effects = 'effects',
  TokenRole = 'tokenRole',
  UnknownToken = 'unknownToken',
  Palette = 'palette',
}

export enum ShadowName {
  Box = 'box-shadow',
  Text = 'text-shadow',
  BoxCamel = 'boxShadow',
  TextCamel = 'textShadow',
}

export enum ZIndexName {
  ZIndex = 'z-index',
  ZIndexCamel = 'zIndex',
}

export enum DurationName {
  Transition = 'transition-duration',
  TransitionDelay = 'transition-delay',
  Animation = 'animation-duration',
  AnimationDelay = 'animation-delay',
  TransitionCamel = 'transitionDuration',
  TransitionDelayCamel = 'transitionDelay',
  AnimationCamel = 'animationDuration',
  AnimationDelayCamel = 'animationDelay',
}

export enum ElementName {
  Br = 'br',
  NgTemplate = 'ng-template',
}

export enum ParserName {
  Css = 'css-parser',
  Scss = 'scss-parser',
}

export enum StyleSyntax {
  Css = 'css',
  Scss = 'scss',
}

export enum SassRuleName {
  Include = 'include',
  Mixin = 'mixin',
  Function = 'function',
  Return = 'return',
  Each = 'each',
  Use = 'use',
  Forward = 'forward',
  Content = 'content',
}

export enum CssProperty {
  Color = 'color',
  InitialValue = 'initial-value',
  Font = 'font',
  FontFamily = 'font-family',
  FontWeight = 'font-weight',
  Background = 'background',
  BackgroundColor = 'background-color',
  Filter = 'filter',
  BackdropFilter = 'backdrop-filter',
  Opacity = 'opacity',
  Transform = 'transform',
  Scale = 'scale',
  Zoom = 'zoom',
}

export enum AtRuleName {
  Media = 'media',
  Container = 'container',
  Import = 'import',
  Apply = 'apply',
  CustomMedia = 'custom-media',
  FontFace = 'font-face',
  Keyframes = 'keyframes',
}

export enum Preset {
  Recommended = 'recommended',
  Strict = 'strict',
  React = 'react',
  Astro = 'astro',
  Angular = 'angular',
  Css = 'css',
  Scss = 'scss',
}

export enum StringMethod {
  PadStart = 'padStart',
  PadEnd = 'padEnd',
  Concat = 'concat',
  Slice = 'slice',
  Substring = 'substring',
  Replace = 'replace',
  ReplaceAll = 'replaceAll',
  Repeat = 'repeat',
  Substr = 'substr',
  CharAt = 'charAt',
  At = 'at',
  Trim = 'trim',
  TrimStart = 'trimStart',
  TrimEnd = 'trimEnd',
  ToUpperCase = 'toUpperCase',
  ToLowerCase = 'toLowerCase',
}

export enum ArrayMethod {
  Split = 'split',
  Concat = 'concat',
  From = 'from',
  Values = 'values',
  Reverse = 'reverse',
  Push = 'push',
  Pop = 'pop',
  Shift = 'shift',
  Unshift = 'unshift',
  Splice = 'splice',
  Sort = 'sort',
  Fill = 'fill',
  Map = 'map',
}

/** Calls that take the name of a style and its value, in jQuery and D3. */
export enum StyleSetter {
  Css = 'css',
  Attr = 'attr',
  Style = 'style',
}

export enum CanvasMethod {
  AddColorStop = 'addColorStop',
}

export enum NumberFunction {
  Number = 'Number',
  ParseInt = 'parseInt',
  ParseFloat = 'parseFloat',
}

export enum DecodeFunction {
  Component = 'decodeURIComponent',
  Uri = 'decodeURI',
  Unescape = 'unescape',
}

export enum MathMethod {
  Round = 'round',
  Floor = 'floor',
  Ceil = 'ceil',
  Trunc = 'trunc',
  Abs = 'abs',
  Max = 'max',
  Min = 'min',
}

export enum ScriptName {
  InitialValue = 'initialValue',
  RegisterProperty = 'registerProperty',
}

/** Functions and classes that hold a value for others to read: `color = signal('tomato')`. */
export enum HolderName {
  Signal = 'signal',
  Model = 'model',
  Input = 'input',
  Computed = 'computed',
  LinkedSignal = 'linkedSignal',
  ToSignal = 'toSignal',
  Resource = 'resource',
  RxResource = 'rxResource',
  HttpResource = 'httpResource',
  InjectionToken = 'InjectionToken',
  BehaviorSubject = 'BehaviorSubject',
  Of = 'of',
}

/** Methods that give back the same value, only to be read. */
export enum ReadOnlyMethod {
  AsReadonly = 'asReadonly',
  AsObservable = 'asObservable',
}

/** Where a provider of Angular keeps the value of its token. */
export enum ProviderKey {
  UseValue = 'useValue',
  UseFactory = 'useFactory',
}

export enum SignalMethod {
  Next = 'next',
  Set = 'set',
  Update = 'update',
}

/** Calls that give an input its value from a script: `ref.setInput('tint', x)`, `inputBinding('tint', () => x)`. */
export enum InputSetter {
  SetInput = 'setInput',
  InputBinding = 'inputBinding',
}
