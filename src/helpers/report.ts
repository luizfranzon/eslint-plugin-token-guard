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

/** Nodes rewritten from an Angular template only know their offsets. */
function locate(
  context: Rule.RuleContext,
  node: AstNode | undefined,
): { node: Rule.Node } | AST.SourceLocation {
  if (!node || node.loc || !node.range) return { node: node as unknown as Rule.Node };
  const [start, end] = node.range;
  const { sourceCode } = context;
  return { start: sourceCode.getLocFromIndex(start), end: sourceCode.getLocFromIndex(end) };
}

export function report(context: Rule.RuleContext, finding: Finding): void {
  const { node, loc, messageId, template, value = '', suggestion = '' } = finding;
  const files = getTokenFiles(context);
  const tokensFiles = files.length ? files.join(', ') : DEFAULT_TOKENS_FILES;
  const text = fillTemplate(template, { value, suggestion, tokensFiles });

  const place = loc ?? locate(context, node);
  const target = 'node' in place ? place : { loc: place };
  context.report({ ...target, messageId, data: { text } });
}
