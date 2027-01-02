/** Nodes of the Angular compiler, as `@angular-eslint/template-parser` names them. */
export enum AngularType {
  // template
  BoundText = 'BoundText',
  Content = 'Content',
  SwitchBlockCase = 'SwitchBlockCase',
  LetDeclaration = 'LetDeclaration',
  Template = 'Template',
  Text = 'Text',
  // expressions
  ArrowFunction = 'ArrowFunction',
  ASTWithSource = 'ASTWithSource',
  Binary = 'Binary',
  BindingPipe = 'BindingPipe',
  Call = 'Call',
  Chain = 'Chain',
  Conditional = 'Conditional',
  ImplicitReceiver = 'ImplicitReceiver',
  Interpolation = 'Interpolation',
  KeyedRead = 'KeyedRead',
  KeyedWrite = 'KeyedWrite',
  LiteralArray = 'LiteralArray',
  LiteralMap = 'LiteralMap',
  LiteralPrimitive = 'LiteralPrimitive',
  NonNullAssert = 'NonNullAssert',
  ParenthesizedExpression = 'ParenthesizedExpression',
  PrefixNot = 'PrefixNot',
  PropertyRead = 'PropertyRead',
  PropertyWrite = 'PropertyWrite',
  SafeCall = 'SafeCall',
  SafeKeyedRead = 'SafeKeyedRead',
  SafePropertyRead = 'SafePropertyRead',
  SpreadElement = 'SpreadElement',
  TaggedTemplateLiteral = 'TaggedTemplateLiteral',
  TemplateLiteral = 'TemplateLiteral',
  TypeofExpression = 'TypeofExpression',
  Unary = 'Unary',
  VoidExpression = 'VoidExpression',
}

/** Where the parser leaves the `type` of the compiler, which it replaces with the name of the class. */
export const ORIGINAL_TYPE = '__originalType';

/** `BindingType` of the compiler: the bindings with a syntax of their own, `[class.…]` and `[style.…]`. */
export enum BindingKind {
  Class = 2,
  Style = 3,
}

/** `ParsedEventType` of the compiler: the half of `[(…)]` that listens. */
export const TWO_WAY_EVENT = 2;

/** Where a control flow block, such as `@if` or `@defer`, keeps what it holds, in reading order. */
export const BLOCK_FIELDS = [
  'expression',
  'trackBy',
  'branches',
  'groups',
  'cases',
  'children',
  'empty',
  'placeholder',
  'loading',
  'error',
  'errorBlocks',
] as const;

export enum DecoratorName {
  Component = 'Component',
  Directive = 'Directive',
  HostBinding = 'HostBinding',
}

/** Pipes that are a method of the text they are given. */
export const TEXT_PIPES = new Map([
  ['lowercase', 'toLowerCase'],
  ['uppercase', 'toUpperCase'],
]);

/** Inputs that take data for an address, which never paints. */
export const DATA_INPUT = 'queryParams';

/** Inputs of `*ngFor` that hold the list. */
export const LIST_INPUT = 'ngForOf';

/** The value of `let c of list`, which is the item itself. */
export const LIST_ITEM = '$implicit';

/** Keys of `@Component({ … })`. */
export enum MetadataKey {
  Host = 'host',
  Styles = 'styles',
  Template = 'template',
}

/** HTML elements with a `color` attribute of their own; on any other it is the input of a directive. */
export const HTML_COLOR_ELEMENT = /^(?:font|basefont|hr)$/;

/** `style`, `style.color` and `attr.style`, the targets of a binding that sets a style. */
export const HOST_STYLE = /^(?:(?:attr\.)?style|style\.(.+))$/;

/** `(click)` in `host`. */
export const HOST_LISTENER = /^\(.+\)$/;

/** The literals a binding in `host` can evaluate to: `'tomato'`, or both sides of `on ? 'tomato' : 'gold'`. */
export const HOST_LITERAL =
  /(?:^|[?:(]|\|\||\?\?|&&)\s*(?:'([^']*)'|"([^"]*)"|`([^`$]*)`|(-?\d*\.?\d+))\s*(?=$|[:)]|\|\||\?\?)/g;

/** `[style.--progress]="value"` gives the variable a value. */
export const VARIABLE_BINDING = /style\.(--[\w-]+)/g;

/** The files of one component share a name: `card.html`, `card.scss` and `card.ts`. */
export const COMPONENT_LANGUAGES = ['html', 'ts', 'css', 'scss'];
export const COMPONENT_FILE = /\.(?:html|ts|css|scss)$/;

export const TEMPLATE_STYLE = /<style\b[^>]*>([\s\S]*?)<\/style\s*>/gi;

export const HTML_COMMENT = /<!--[\s\S]*?-->/g;
