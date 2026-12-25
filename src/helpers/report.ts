import type { AST, Rule } from 'eslint';
import type { MessageId } from '../constants/enums.js';
import type { AstNode } from '../types/ast.js';
import { fillTemplate } from '../utils/text.js';
import { getTokenFiles } from './settings.js';

const DEFAULT_TOKENS_FILES = 'your design tokens files';

export interface Finding {
  /** Where to report: a node, or a range for text inside one, such as CSS. */
  node?: AstNode;
  loc?: AST.SourceLocation;
  messageId: MessageId;
  template: string;
  value?: string;
  suggestion?: string;
}

export function report(context: Rule.RuleContext, finding: Finding): void {
  const { node, loc, messageId, template, value = '', suggestion = '' } = finding;
  const files = getTokenFiles(context);
  const tokensFiles = files.length ? files.join(', ') : DEFAULT_TOKENS_FILES;
  const text = fillTemplate(template, { value, suggestion, tokensFiles });

  const target = loc ? { loc } : { node: node as unknown as Rule.Node };
  context.report({ ...target, messageId, data: { text } });
}
