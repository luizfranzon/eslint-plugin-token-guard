import type { Rule } from 'eslint';
import { MessageId, NodeType } from '../constants/enums.js';
import { ADVICE_MESSAGES } from '../constants/messages.js';
import { ADVICE_SCHEMA } from '../constants/schemas.js';
import { isAngularTemplate, listen } from '../helpers/angular-template.js';
import { holdsBreakRun, startsBreakRun } from '../helpers/line-breaks.js';
import { report } from '../helpers/report.js';
import { isTokenFile } from '../helpers/settings.js';
import type { AstNode } from '../types/ast.js';
import type { AdviceOptions } from '../types/options.js';
import { toRuleMessages } from '../utils/messages.js';

/** The comment the message asks for, which HTML writes in its own way. */
const JSX_COMMENT = /\{\/\*(.*?)\*\/\}/;

function checkBreaks(
  isRepeated: (context: Rule.RuleContext, node: AstNode) => boolean,
  context: Rule.RuleContext,
  element: AstNode,
): void {
  if (!isRepeated(context, element)) return;

  const [options] = context.options as [AdviceOptions?];
  const messageId = MessageId.RepeatedBr;
  const advice = ADVICE_MESSAGES[messageId];
  const written = isAngularTemplate(context) ? advice.replace(JSX_COMMENT, '<!--$1-->') : advice;
  const template = options?.messages?.[messageId] ?? written;
  report(context, { node: element, messageId, template });
}

function createListeners(context: Rule.RuleContext): Rule.RuleListener {
  if (isTokenFile(context)) return {};

  const onElement = checkBreaks.bind(null, startsBreakRun, context);
  const onText = checkBreaks.bind(null, holdsBreakRun, context);
  return listen(context, {
    [NodeType.JSXElement]: onElement,
    [NodeType.Literal]: onText,
    [NodeType.TemplateElement]: onText,
  });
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
