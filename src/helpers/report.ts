import type { Rule } from 'eslint';
import type { MessageId } from '../constants/enums.js';
import type { AstNode } from '../types/ast.js';
import { fillTemplate } from '../utils/text.js';
import { getTokenFiles } from './settings.js';

const DEFAULT_TOKENS_FILES = 'your design tokens files';

export interface Finding {
  node: AstNode;
  messageId: MessageId;
  template: string;
  value?: string;
  suggestion?: string;
}

export function report(context: Rule.RuleContext, finding: Finding): void {
  const { node, messageId, template, value = '', suggestion = '' } = finding;
  const files = getTokenFiles(context);
  const tokensFiles = files.length ? files.join(', ') : DEFAULT_TOKENS_FILES;
  const text = fillTemplate(template, { value, suggestion, tokensFiles });

  const target = node as unknown as Rule.Node;
  context.report({ node: target, messageId, data: { text } });
}
