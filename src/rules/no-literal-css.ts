import type { Rule } from 'eslint';
import { MessageId, NodeType, StyleName } from '../constants/enums.js';
import { CSS_MESSAGES } from '../constants/messages.js';
import { LITERAL_VALUE_SCHEMA } from '../constants/schemas.js';
import { findCssValues, type CssFinding } from '../helpers/css-source.js';
import { createState, type CheckState } from '../helpers/literal-checks.js';
import { findUnknownTokens } from '../helpers/known-tokens.js';
import { report } from '../helpers/report.js';
import { isTokenFile } from '../helpers/settings.js';
import { suggestToken } from '../helpers/token-index.js';
import type { AstNode } from '../types/ast.js';
import { toRuleMessages } from '../utils/messages.js';
import { getIdentifierName } from '../utils/nodes.js';

type CssMessageId = keyof typeof CSS_MESSAGES;

/** `offset` is where the CSS starts inside the file. */
function reportFinding(state: CheckState, offset: number, finding: CssFinding): void {
  const { start, end, value } = finding;
  const messageId = finding.messageId as CssMessageId;
  const source = state.context.sourceCode;
  const loc = {
    start: source.getLocFromIndex(offset + start),
    end: source.getLocFromIndex(offset + end),
  };
  const template = state.options.messages[messageId] ?? CSS_MESSAGES[messageId];
  const suggestion = suggestToken(state.tokens, value);
  report(state.context, { loc, messageId, template, value, suggestion });
}

function checkCss(state: CheckState, css: string, offset: number): void {
  const findings = findCssValues(css, state.options);
  for (const finding of findings) reportFinding(state, offset, finding);

  const unknown = state.known ? findUnknownTokens(css, state.known) : [];
  for (const { name, start, end } of unknown) {
    reportFinding(state, offset, { messageId: MessageId.UnknownToken, value: name, start, end });
  }
}

/** The content of `<style>` in an Astro file. Preprocessor syntax is left to other tools. */
function checkStyleElement(state: CheckState, text: AstNode): void {
  const element = text.parent?.openingElement;
  const name = getIdentifierName(element?.name as AstNode | undefined);
  if (name !== StyleName.Style) return;

  const [start = 0, end = 0] = text.range ?? [];
  const css = state.context.sourceCode.text.slice(start, end);
  checkCss(state, css, start);
}

/** A whole `.css` file, opened by this plugin's parser or by ESLint's CSS language. */
function checkStylesheet(state: CheckState): void {
  const css = state.context.sourceCode.text;
  checkCss(state, css, 0);
}

/** `Program` is also the root of every script, so only the CSS parser's one counts. */
function checkProgram(state: CheckState): void {
  if (state.context.sourceCode.parserServices?.isCss) checkStylesheet(state);
}

function createListeners(context: Rule.RuleContext): Rule.RuleListener {
  if (isTokenFile(context)) return {};

  const state = createState(context);
  const onStyleText = checkStyleElement.bind(null, state);
  const onStylesheet = checkStylesheet.bind(null, state);
  const onProgram = checkProgram.bind(null, state);

  const listeners = {
    [NodeType.AstroRawText]: onStyleText,
    [NodeType.StyleSheet]: onStylesheet,
    [NodeType.Program]: onProgram,
  };
  return listeners as Rule.RuleListener;
}

export const noLiteralCss: Rule.RuleModule = {
  meta: {
    type: 'problem',
    docs: { description: 'Disallow literal design values in <style> blocks and CSS files' },
    schema: LITERAL_VALUE_SCHEMA,
    messages: toRuleMessages(CSS_MESSAGES),
  },
  create: createListeners,
};
