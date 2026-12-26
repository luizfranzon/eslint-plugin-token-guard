import type { Rule } from 'eslint';
import { MessageId, NodeType, StyleName } from '../constants/enums.js';
import { INLINE_STYLE_MESSAGES } from '../constants/messages.js';
import { STYLE_MARKUP } from '../constants/patterns.js';
import { INLINE_STYLE_SCHEMA } from '../constants/schemas.js';
import { isCssVariableAttribute, isCssVariableWrite } from '../helpers/css-variables.js';
import { report } from '../helpers/report.js';
import { isTokenFile } from '../helpers/settings.js';
import { getStaticText } from '../helpers/static-values.js';
import { findAliasWrites, isStyleCall, isStyleMemberWrite, spreadsStyle } from '../helpers/style-writes.js';
import type { AstNode } from '../types/ast.js';
import type { InlineStyleOptions } from '../types/options.js';
import { toRuleMessages } from '../utils/messages.js';
import { getAttributeName, isNodeType } from '../utils/nodes.js';

type InlineMessageId = keyof typeof INLINE_STYLE_MESSAGES;

interface InlineCheck {
  messageId: InlineMessageId;
  isInline: (context: Rule.RuleContext, node: AstNode) => boolean;
  /** Returns true for writes that `allowCssVariables` accepts. */
  isCssVariable?: (context: Rule.RuleContext, node: AstNode) => boolean;
}

function isStyleAttribute(_context: Rule.RuleContext, attribute: AstNode): boolean {
  const name = getAttributeName(attribute);
  return name === StyleName.Style;
}

/** A string holding `<style>`, a `style` attribute or a CSS data URL. */
function isStyleMarkup(_context: Rule.RuleContext, node: AstNode): boolean {
  const isText = typeof node.value === 'string' || isNodeType(node, NodeType.TemplateElement);
  if (!isText) return false;

  const text = getStaticText(node);
  return STYLE_MARKUP.test(text);
}

function reportInline(context: Rule.RuleContext, check: InlineCheck, node: AstNode): void {
  const { messageId, isCssVariable } = check;
  const [options] = context.options as [InlineStyleOptions?];
  const allowsVariables = options?.allowCssVariables ?? true;
  if (allowsVariables && isCssVariable?.(context, node)) return;

  const template = options?.messages?.[messageId] ?? INLINE_STYLE_MESSAGES[messageId];
  report(context, { node, messageId, template });
}

function reportWhen(context: Rule.RuleContext, check: InlineCheck, node: AstNode): void {
  if (check.isInline(context, node)) reportInline(context, check, node);
}

const ATTRIBUTE_CHECK: InlineCheck = {
  messageId: MessageId.InlineAttribute,
  isInline: isStyleAttribute,
  isCssVariable: isCssVariableAttribute,
};

const SPREAD_CHECK: InlineCheck = {
  messageId: MessageId.InlineAttribute,
  isInline: spreadsStyle,
};

const MEMBER_CHECK: InlineCheck = {
  messageId: MessageId.InlineScript,
  isInline: isStyleMemberWrite,
  isCssVariable: isCssVariableWrite,
};

const CALL_CHECK: InlineCheck = {
  messageId: MessageId.InlineScript,
  isInline: isStyleCall,
};

const MARKUP_CHECK: InlineCheck = {
  messageId: MessageId.InlineMarkup,
  isInline: isStyleMarkup,
};

/** Writes through `const s = el.style` are reported where they happen. */
function reportAliasWrites(context: Rule.RuleContext, declarator: AstNode): void {
  const writes = findAliasWrites(context, declarator);
  for (const write of writes) reportInline(context, MEMBER_CHECK, write);
}

function createListeners(context: Rule.RuleContext): Rule.RuleListener {
  if (isTokenFile(context)) return {};

  const onAttribute = reportWhen.bind(null, context, ATTRIBUTE_CHECK);
  const onSpread = reportWhen.bind(null, context, SPREAD_CHECK);
  const onMember = reportWhen.bind(null, context, MEMBER_CHECK);
  const onCall = reportWhen.bind(null, context, CALL_CHECK);
  const onText = reportWhen.bind(null, context, MARKUP_CHECK);
  const onDeclarator = reportAliasWrites.bind(null, context);

  const listeners = {
    [NodeType.JSXAttribute]: onAttribute,
    [NodeType.JSXSpreadAttribute]: onSpread,
    [NodeType.MemberExpression]: onMember,
    [NodeType.CallExpression]: onCall,
    [NodeType.VariableDeclarator]: onDeclarator,
    [NodeType.Literal]: onText,
    [NodeType.TemplateElement]: onText,
  };
  return listeners as Rule.RuleListener;
}

export const noInlineStyle: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow inline styles, in markup or set from script' },
    schema: INLINE_STYLE_SCHEMA,
    messages: toRuleMessages(INLINE_STYLE_MESSAGES),
  },
  create: createListeners,
};
