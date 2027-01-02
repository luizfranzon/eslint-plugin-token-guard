/* Places that name a class without putting it on an element, so its colour is never painted. */
import { CompareMethod, GlobalName, MentionMethod, NodeType, TextAttribute } from '../constants/enums.js';
import {
  CLASS_ATTRIBUTE,
  ERROR_CLASS,
  MENTION_NAME,
  QUOTED_COMPARISON,
  REPLACE_METHOD,
} from '../constants/patterns.js';
import type { AstNode } from '../types/ast.js';
import { isEnumValue } from '../utils/enum.js';
import {
  getAttributeName,
  getIdentifierName,
  getLiteralString,
  getMemberName,
  getPropertyName,
} from '../utils/nodes.js';
import { isExplanation } from './prose.js';

/** What hands a value on as it is, or as one of a list. */
const PASSING: string[] = [
  NodeType.ArrayExpression,
  NodeType.ConditionalExpression,
  NodeType.JSXExpressionContainer,
  NodeType.LogicalExpression,
  NodeType.TemplateLiteral,
];

/** `data-testid`, `for` and `path` name a thing; `title` is text for people. */
function isMentionName(name = ''): boolean {
  return MENTION_NAME.test(name) || isEnumValue(TextAttribute, name);
}

/** `classList.remove('bg-white')`, `expect(el).toHaveClass('bg-white')` and `console.warn('bg-white')`. */
function isMentionCall({ callee, arguments: written = [] }: AstNode, argument: AstNode): boolean {
  const method = getMemberName(callee) ?? '';
  // the second argument of `replace` is the one that stays
  if (REPLACE_METHOD.test(method)) return written[0] === argument;
  if (isEnumValue(MentionMethod, method) || isEnumValue(CompareMethod, method)) return true;
  return getIdentifierName(callee?.object) === GlobalName.Console;
}

/** A sentence opens with a capital letter, which a list of classes seldom does. */
function isSentence(node: AstNode): boolean {
  const text = getLiteralString(node) ?? '';
  return /^\s*[A-ZÀ-Þ]/.test(text) && isExplanation(text);
}

/** Whether a string, or the place it is in, only talks about a class. */
export function isClassMention(node: AstNode): boolean {
  let child = node;
  let holder = node.parent;
  while (holder && PASSING.includes(holder.type)) {
    child = holder;
    holder = holder.parent;
  }

  switch (holder?.type) {
    case NodeType.JSXAttribute: {
      const name = getAttributeName(holder) ?? '';
      return isMentionName(name) || (!CLASS_ATTRIBUTE.test(name) && isSentence(node));
    }
    case NodeType.Property:
      return holder.value === child && (isMentionName(getPropertyName(holder)) || isSentence(node));
    case NodeType.CallExpression:
      return isMentionCall(holder, child) || isSentence(node);
    case NodeType.NewExpression:
      return ERROR_CLASS.test(getIdentifierName(holder.callee) ?? '') || isSentence(node);
    // `type Banned = 'bg-white'`
    case NodeType.TSLiteralType:
      return true;
    default:
      return isSentence(node);
  }
}

/** The text without the `tone() === 'bg-white'` of an expression kept in a string. */
export function stripClassMentions(text: string): string {
  return text.replace(QUOTED_COMPARISON, ' ');
}
