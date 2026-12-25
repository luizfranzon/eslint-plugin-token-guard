export enum PluginInfo {
  Name = 'eslint-plugin-token-guard',
  Version = '0.1.0',
  Namespace = 'token-guard',
}

export enum RuleName {
  NoLiteralValues = 'no-literal-values',
  NoInlineStyle = 'no-inline-style',
}

export enum RuleId {
  NoLiteralValues = 'token-guard/no-literal-values',
  NoInlineStyle = 'token-guard/no-inline-style',
}

export enum Severity {
  Error = 'error',
}

export enum MessageId {
  Color = 'color',
  Size = 'size',
  Font = 'font',
  InlineAttribute = 'inlineAttribute',
  InlineScript = 'inlineScript',
  Shadow = 'shadow',
  ZIndex = 'zIndex',
  Duration = 'duration',
  Breakpoint = 'breakpoint',
}

export enum NodeType {
  AssignmentExpression = 'AssignmentExpression',
  BinaryExpression = 'BinaryExpression',
  CallExpression = 'CallExpression',
  ConditionalExpression = 'ConditionalExpression',
  JSXAttribute = 'JSXAttribute',
  JSXExpressionContainer = 'JSXExpressionContainer',
  JSXIdentifier = 'JSXIdentifier',
  JSXNamespacedName = 'JSXNamespacedName',
  Literal = 'Literal',
  LogicalExpression = 'LogicalExpression',
  MemberExpression = 'MemberExpression',
  ObjectExpression = 'ObjectExpression',
  Property = 'Property',
  TemplateElement = 'TemplateElement',
  TemplateLiteral = 'TemplateLiteral',
  UnaryExpression = 'UnaryExpression',
  UpdateExpression = 'UpdateExpression',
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

export enum Preset {
  Recommended = 'recommended',
  Strict = 'strict',
  React = 'react',
  Astro = 'astro',
}
