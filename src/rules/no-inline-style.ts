import type { Rule } from 'eslint';
import { MessageId, NodeType, StyleName } from '../constants/enums.js';
import { INLINE_STYLE_MESSAGES } from '../constants/messages.js';
import { INLINE_STYLE_SCHEMA } from '../constants/schemas.js';
import { isCssVariableAttribute, isCssVariableWrite } from '../helpers/css-variables.js';
import { report } from '../helpers/report.js';
import { isTokenFile } from '../helpers/settings.js';
import { isStyleAttributeCall, isStyleMemberWrite } from '../helpers/style-writes.js';
import type { AstNode } from '../types/ast.js';
import type { InlineStyleOptions } from '../types/options.js';
import { toRuleMessages } from '../utils/messages.js';
import { getAttributeName } from '../utils/nodes.js';

type InlineMessageId = keyof typeof INLINE_STYLE_MESSAGES;

interface InlineCheck {
  messageId: InlineMessageId;
  isInline: (node: AstNode) => boolean;
  /** Returns true for writes that `allowCssVariables` accepts. */
  isCssVariable?: (node: AstNode) => boolean;
}

function isStyleAttribute(attribute: AstNode): boolean {
  const name = getAttributeName(attribute);
  return name === StyleName.Style;
}

function reportWhen(context: Rule.RuleContext, check: InlineCheck, node: AstNode): void {
  const { messageId, isInline, isCssVariable } = check;
  if (!isInline(node)) return;

  const [options] = context.options as [InlineStyleOptions?];
  if (options?.allowCssVariables && isCssVariable?.(node)) return;

  const template = options?.messages?.[messageId] ?? INLINE_STYLE_MESSAGES[messageId];
  report(context, { node, messageId, template });
}

const ATTRIBUTE_CHECK: InlineCheck = {
  messageId: MessageId.InlineAttribute,
  isInline: isStyleAttribute,
  isCssVariable: isCssVariableAttribute,
};

const MEMBER_CHECK: InlineCheck = {
  messageId: MessageId.InlineScript,
  isInline: isStyleMemberWrite,
  isCssVariable: isCssVariableWrite,
};

const CALL_CHECK: InlineCheck = {
  messageId: MessageId.InlineScript,
  isInline: isStyleAttributeCall,
};

function createListeners(context: Rule.RuleContext): Rule.RuleListener {
  if (isTokenFile(context)) return {};

  const onAttribute = reportWhen.bind(null, context, ATTRIBUTE_CHECK);
  const onMember = reportWhen.bind(null, context, MEMBER_CHECK);
  const onCall = reportWhen.bind(null, context, CALL_CHECK);

  const listeners = {
    [NodeType.JSXAttribute]: onAttribute,
    [NodeType.MemberExpression]: onMember,
    [NodeType.CallExpression]: onCall,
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
