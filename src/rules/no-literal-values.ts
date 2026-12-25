import type { Rule } from 'eslint';
import { NodeType } from '../constants/enums.js';
import { LITERAL_VALUE_MESSAGES } from '../constants/messages.js';
import { LITERAL_VALUE_SCHEMA } from '../constants/schemas.js';
import { checkAttribute, checkProperty, checkText, createState } from '../helpers/literal-checks.js';
import { isTokenFile } from '../helpers/settings.js';
import { toRuleMessages } from '../utils/messages.js';

function createListeners(context: Rule.RuleContext): Rule.RuleListener {
  if (isTokenFile(context)) return {};

  const state = createState(context);
  const onAttribute = checkAttribute.bind(null, state);
  const onProperty = checkProperty.bind(null, state);
  const onText = checkText.bind(null, state);

  const listeners = {
    [NodeType.JSXAttribute]: onAttribute,
    [NodeType.Property]: onProperty,
    [NodeType.Literal]: onText,
    [NodeType.TemplateElement]: onText,
  };
  return listeners as Rule.RuleListener;
}

export const noLiteralValues: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow literal design values; use design tokens' },
    schema: LITERAL_VALUE_SCHEMA,
    messages: toRuleMessages(LITERAL_VALUE_MESSAGES),
  },
  create: createListeners,
};
