import type { Rule } from 'eslint';
import { MessageId, NodeType } from '../constants/enums.js';
import { ADVICE_MESSAGES } from '../constants/messages.js';
import { ADVICE_SCHEMA } from '../constants/schemas.js';
import { holdsBreakRun, startsBreakRun } from '../helpers/line-breaks.js';
import { report } from '../helpers/report.js';
import { isTokenFile } from '../helpers/settings.js';
import type { AstNode } from '../types/ast.js';
import type { AdviceOptions } from '../types/options.js';
import { toRuleMessages } from '../utils/messages.js';

function checkBreaks(
  isRepeated: (node: AstNode) => boolean,
  context: Rule.RuleContext,
  element: AstNode,
): void {
  if (!isRepeated(element)) return;

  const [options] = context.options as [AdviceOptions?];
  const messageId = MessageId.RepeatedBr;
  const template = options?.messages?.[messageId] ?? ADVICE_MESSAGES[messageId];
  report(context, { node: element, messageId, template });
}

function createListeners(context: Rule.RuleContext): Rule.RuleListener {
  if (isTokenFile(context)) return {};

  const onElement = checkBreaks.bind(null, startsBreakRun, context);
  const onText = checkBreaks.bind(null, holdsBreakRun, context);
  const listeners = {
    [NodeType.JSXElement]: onElement,
    [NodeType.Literal]: onText,
    [NodeType.TemplateElement]: onText,
  };
  return listeners as Rule.RuleListener;
}

export const noRepeatedBr: Rule.RuleModule = {
  meta: {
    type: 'suggestion',
    docs: { description: 'Warn about repeated <br> used as spacing' },
    schema: ADVICE_SCHEMA,
    messages: toRuleMessages(ADVICE_MESSAGES),
  },
  create: createListeners,
};
