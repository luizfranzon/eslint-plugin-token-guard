export enum PluginInfo {
  Name = 'eslint-plugin-token-guard',
  Version = '0.2.0',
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
}

export enum NodeType {
  ArrayExpression = 'ArrayExpression',
  AstroHTMLComment = 'AstroHTMLComment',
  AstroRawText = 'AstroRawText',
  Block = 'Block',
  AssignmentExpression = 'AssignmentExpression',
  BinaryExpression = 'BinaryExpression',
  CallExpression = 'CallExpression',
  ConditionalExpression = 'ConditionalExpression',
  Identifier = 'Identifier',
  ImportDeclaration = 'ImportDeclaration',
  ImportExpression = 'ImportExpression',
  JSXAttribute = 'JSXAttribute',
  JSXElement = 'JSXElement',
  JSXEmptyExpression = 'JSXEmptyExpression',
  JSXExpressionContainer = 'JSXExpressionContainer',
  JSXIdentifier = 'JSXIdentifier',
  JSXNamespacedName = 'JSXNamespacedName',
  JSXSpreadAttribute = 'JSXSpreadAttribute',
  JSXText = 'JSXText',
  Literal = 'Literal',
  LogicalExpression = 'LogicalExpression',
  MemberExpression = 'MemberExpression',
  ObjectExpression = 'ObjectExpression',
  ObjectPattern = 'ObjectPattern',
  Program = 'Program',
  Property = 'Property',
  StyleSheet = 'StyleSheet',
  TemplateElement = 'TemplateElement',
  TemplateLiteral = 'TemplateLiteral',
  TSAsExpression = 'TSAsExpression',
  TSNonNullExpression = 'TSNonNullExpression',
  TSSatisfiesExpression = 'TSSatisfiesExpression',
  UnaryExpression = 'UnaryExpression',
  UpdateExpression = 'UpdateExpression',
  VariableDeclarator = 'VariableDeclarator',
}

export enum ColorAttribute {
  Fill = 'fill',
  Stroke = 'stroke',
  Color = 'color',
  BgColor = 'bgcolor',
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
  Src = 'src',
  SrcSet = 'srcset',
  Sizes = 'sizes',
  Media = 'media',
  Id = 'id',
}

/** `#add` in querySelector('#add') is a selector, not a colour. */
export enum SelectorMethod {
  QuerySelector = 'querySelector',
  QuerySelectorAll = 'querySelectorAll',
  GetElementById = 'getElementById',
  Closest = 'closest',
  Matches = 'matches',
}

export enum StyleName {
  Style = 'style',
  AttributeStyleMap = 'attributeStyleMap',
  Animate = 'animate',
  CreateElement = 'createElement',
}

export enum StylesheetMethod {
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
}

export enum SetAttributeMethod {
  SetAttribute = 'setAttribute',
  SetAttributeNS = 'setAttributeNS',
}

export enum GlobalName {
  Object = 'Object',
  Assign = 'assign',
  Hash = 'hash',
  String = 'String',
  Atob = 'atob',
  Eval = 'eval',
  Require = 'require',
  Math = 'Math',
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
}

export enum ParserName {
  Css = 'css-parser',
}

export enum CssProperty {
  Color = 'color',
  InitialValue = 'initial-value',
  FontFamily = 'font-family',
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
  FontFace = 'font-face',
  Keyframes = 'keyframes',
}

export enum Preset {
  Recommended = 'recommended',
  Strict = 'strict',
  React = 'react',
  Astro = 'astro',
  Css = 'css',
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
  ToUpperCase = 'toUpperCase',
  ToLowerCase = 'toLowerCase',
}

export enum ArrayMethod {
  Split = 'split',
  Reverse = 'reverse',
  Push = 'push',
  Pop = 'pop',
  Shift = 'shift',
  Unshift = 'unshift',
  Splice = 'splice',
  Sort = 'sort',
  Fill = 'fill',
}

export enum NumberFunction {
  Number = 'Number',
  ParseInt = 'parseInt',
  ParseFloat = 'parseFloat',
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
