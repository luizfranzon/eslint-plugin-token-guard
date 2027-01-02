import {
  BrowserThemeName,
  ColorAttribute,
  CompareMethod,
  FragmentName,
  GlobalName,
  IgnoredName,
  NodeType,
  SelectorMethod,
  SelectorName,
  SetAttributeMethod,
  StyleSetter,
  TextAttribute,
} from '../constants/enums.js';
import { DATA_INPUT } from '../constants/angular.js';
import {
  BROWSER_COLOR_NAME,
  COMPARISON,
  CUTTING_ELEMENT,
  DRAWN_ELEMENT,
  GEOMETRY_ATTRIBUTE,
  LINK_COMPONENT,
  NAVIGATION_METHOD,
  NAVIGATOR,
  OPTION_ELEMENT,
  PATH_START,
  SELECTOR_FUNCTION,
  URL_FRAGMENT,
} from '../constants/patterns.js';
import type { AstNode } from '../types/ast.js';
import { isEnumValue } from '../utils/enum.js';
import {
  getAttributeName,
  getIdentifierName,
  getLiteralString,
  getMemberName,
  getPropertyName,
  isNodeType,
} from '../utils/nodes.js';
import { getStaticText } from './static-values.js';

/** Wrappers that pass a value through: the exemption belongs to whatever holds them. */
const WRAPPERS: string[] = [
  NodeType.JSXExpressionContainer,
  NodeType.ConditionalExpression,
  NodeType.LogicalExpression,
  NodeType.TemplateLiteral,
];

const DEFAULT_IGNORED: ReadonlySet<string> = new Set(Object.values(IgnoredName));

function findHolder(node: AstNode): AstNode | undefined {
  const parent = node.parent;
  if (!parent || !WRAPPERS.includes(parent.type)) return parent;
  return findHolder(parent);
}

function isHash(node: AstNode | undefined): boolean {
  return getMemberName(node) === GlobalName.Hash;
}

/** The whole text is `#name`, so it can be the anchor of a page. */
function isFragment(node: AstNode): boolean {
  const isText = typeof node.value === 'string' || isNodeType(node, NodeType.TemplateElement);
  return isText && URL_FRAGMENT.test(getStaticText(node));
}

/** The `#add` of `` `/docs/${slug}#add` ``. */
function endsPath(node: AstNode): boolean {
  if (!isNodeType(node, NodeType.TemplateElement) || !isFragment(node)) return false;
  const [first] = node.parent?.quasis ?? [];
  return first !== undefined && first !== node && PATH_START.test(getStaticText(first));
}

function getElementName(attribute: AstNode): string {
  const element = attribute.parent?.name;
  return typeof element === 'object' ? (getIdentifierName(element) ?? '') : '';
}

function isColorInput(attribute: AstNode): boolean {
  const attributes = attribute.parent?.attributes ?? [];
  const type = attributes.find((other) => getAttributeName(other) === 'type');
  const value = type?.value as AstNode | undefined;
  const written = getLiteralString(value) ?? getLiteralString(value?.expression);
  return written === 'color';
}

/** `<clipPath><path fill="#fff" /></clipPath>`, as design tools export it. */
function isCutOut(attribute: AstNode): boolean {
  if (!isEnumValue(ColorAttribute, getAttributeName(attribute))) return false;
  let holder = attribute.parent?.parent?.parent;
  while (holder) {
    const name = getIdentifierName(holder.openingElement?.name as AstNode | undefined) ?? '';
    if (CUTTING_ELEMENT.test(name)) return true;
    holder = holder.parent;
  }
  return false;
}

/** Attributes the browser reads outside CSS, where `var()` does not work. */
export function isBrowserAttribute(attribute: AstNode): boolean {
  const name = getAttributeName(attribute);
  switch (getElementName(attribute)) {
    case 'meta':
      return name === 'content';
    case 'link':
      return name === 'color';
    case 'input':
      return (name === 'value' || name === 'defaultValue') && isColorInput(attribute);
    default:
      return isCutOut(attribute);
  }
}

/** `<svg width="24px">`, the size of a drawing, and `<option value="12px">`, a choice for the person. */
function isElementData(element: string, name: string): boolean {
  if (OPTION_ELEMENT.test(element)) return name === 'value';
  return DRAWN_ELEMENT.test(element) && GEOMETRY_ATTRIBUTE.test(name);
}

function isExemptAttribute(attribute: AstNode, node: AstNode, ignored: ReadonlySet<string>): boolean {
  const name = getAttributeName(attribute) ?? '';
  if (ignored.has(name) || isEnumValue(TextAttribute, name) || isBrowserAttribute(attribute)) return true;
  const element = getElementName(attribute);
  if (isElementData(element, name)) return true;
  const isLink = LINK_COMPONENT.test(element);
  return isLink && name === FragmentName.To && isFragment(node);
}

/** `$('#add')`, `page.locator('#add')` and `router.push('#add')`. */
function isExemptArgument(call: AstNode, node: AstNode): boolean {
  const { callee } = call;
  const method = getMemberName(callee);
  if (isEnumValue(SelectorMethod, method) || isEnumValue(CompareMethod, method)) return true;
  if (isEnumValue(SetAttributeMethod, method)) {
    // `setAttribute('title', '12px')` is the attribute written from a script
    const name = getLiteralString(call.arguments?.[call.arguments.indexOf(node) - 1]);
    return isEnumValue(TextAttribute, name) || (name !== undefined && DEFAULT_IGNORED.has(name));
  }

  // `document.fonts.load('1px Inter')` waits for a font, whatever the size
  if (getMemberName(callee?.object) === 'fonts' && (method === 'load' || method === 'check')) return true;

  const called = getIdentifierName(callee) ?? '';
  if (SELECTOR_FUNCTION.test(called)) return true;

  // `By.css('#add')`, in the tests of Angular
  if (method === StyleSetter.Css && getIdentifierName(callee?.object) === 'By') return true;

  const owner = getIdentifierName(callee?.object) ?? getMemberName(callee?.object) ?? '';
  const navigates = NAVIGATOR.test(called) || (NAVIGATOR.test(owner) && NAVIGATION_METHOD.test(method ?? ''));
  return navigates && isFragment(node);
}

/** The `themeColor` of a Next.js `viewport` or `metadata` export, which becomes a `<meta>`. */
function isBrowserTheme(node: AstNode): boolean {
  let current = node.parent;
  let isThemeColor = false;

  while (current && !isNodeType(current, NodeType.VariableDeclarator)) {
    if (isNodeType(current, NodeType.Property) && getPropertyName(current) === BrowserThemeName.ThemeColor) {
      isThemeColor = true;
    }
    current = current.parent;
  }
  const name = getIdentifierName(current?.id);
  return isThemeColor && (name === BrowserThemeName.Viewport || name === BrowserThemeName.Metadata);
}

/** `meta.updateTag({ name: 'theme-color', content: '#ff6600' })`. */
function isBrowserColor(property: AstNode): boolean {
  if (getPropertyName(property) !== 'content') return false;
  const name = property.parent?.properties?.find((other) => getPropertyName(other) === 'name');
  return BROWSER_COLOR_NAME.test(getLiteralString(name?.value as AstNode | undefined) ?? '');
}

/** `{ queryParams: { color: 'red' } }` is part of an address. */
export function isAddressData(property: AstNode): boolean {
  const holder = property.parent?.parent;
  return isNodeType(holder, NodeType.Property) && getPropertyName(holder as AstNode) === DATA_INPUT;
}

/** `` $localize`12px` `` is text for people. */
function isTranslated(node: AstNode): boolean {
  const template = isNodeType(node, NodeType.TemplateElement) ? node.parent : node;
  return getIdentifierName(template?.parent?.tag) === '$localize';
}

/** True for strings that are addresses, selectors or text rather than design values. */
export function isExempt(node: AstNode, ignored = DEFAULT_IGNORED): boolean {
  const holder = findHolder(node);
  if (!holder) return false;
  if (endsPath(node) || isBrowserTheme(node) || isTranslated(node)) return true;

  switch (holder.type) {
    case NodeType.JSXAttribute:
      return isExemptAttribute(holder, node, ignored);
    case NodeType.Property: {
      const key = getPropertyName(holder) ?? '';
      if (isEnumValue(SelectorName, key) || isAddressData(holder) || isBrowserColor(holder)) return true;
      return ignored.has(key) || (key === FragmentName.Url && isFragment(node));
    }
    case NodeType.PropertyDefinition:
      return isEnumValue(SelectorName, getPropertyName(holder));
    case NodeType.CallExpression:
      return isExemptArgument(holder, node);
    case NodeType.BinaryExpression:
      return COMPARISON.test(holder.operator ?? '') || isHash(holder.left) || isHash(holder.right);
    case NodeType.AssignmentExpression:
      return isHash(holder.left);
    // the address of a module
    case NodeType.ImportDeclaration:
    case NodeType.ImportExpression:
    case NodeType.ExportNamedDeclaration:
    case NodeType.ExportAllDeclaration:
      return true;
    case NodeType.SwitchCase:
      // `case 'rgb(0, 0, 0)':` asks about a colour
      return true;
    default:
      return false;
  }
}
