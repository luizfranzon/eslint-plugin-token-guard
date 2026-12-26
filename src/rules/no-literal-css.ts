import type { Rule } from 'eslint';
import { MessageId, NodeType, StyleName, StyleSyntax } from '../constants/enums.js';
import { CSS_MESSAGES } from '../constants/messages.js';
import { LITERAL_VALUE_SCHEMA } from '../constants/schemas.js';
import { findCssValues, type CssFinding } from '../helpers/css-source.js';
import { createState, findUnknownIn, type CheckState } from '../helpers/literal-checks.js';
import { report } from '../helpers/report.js';
import { isTokenFile } from '../helpers/settings.js';
import { suggestToken } from '../helpers/token-index.js';
import type { AstNode } from '../types/ast.js';
import { toRuleMessages } from '../utils/messages.js';
import { getAttributeName, getIdentifierName, getLiteralString } from '../utils/nodes.js';
import { blankScssComments } from '../utils/text.js';

type CssMessageId = keyof typeof CSS_MESSAGES;

interface StyleText {
  css: string;
  /** Where the CSS starts inside the file. */
  offset: number;
  syntax: StyleSyntax;
}

function reportFinding(state: CheckState, { offset, syntax }: StyleText, finding: CssFinding): void {
  const { start, end, value } = finding;
  const messageId = finding.messageId as CssMessageId;
  const source = state.context.sourceCode;
  const loc = {
    start: source.getLocFromIndex(offset + start),
    end: source.getLocFromIndex(offset + end),
  };
  const template = state.options.messages[messageId] ?? CSS_MESSAGES[messageId];
  const suggestion = suggestToken(state.getTokens(), value, syntax);
  report(state.context, { loc, messageId, template, value, suggestion });
}

function checkCss(state: CheckState, style: StyleText): void {
  const { css, syntax } = style;
  const findings = findCssValues(css, state.options, syntax);
  for (const finding of findings) reportFinding(state, style, finding);

  const code = syntax === StyleSyntax.Scss ? blankScssComments(css) : css;
  for (const { name, start, end } of findUnknownIn(state, code)) {
    reportFinding(state, style, { messageId: MessageId.UnknownToken, value: name, start, end });
  }
}

/** `<style lang="scss">`. */
function getSyntax(element: AstNode | undefined): StyleSyntax {
  const language = element?.attributes?.find((attribute) => getAttributeName(attribute) === 'lang');
  const name = getLiteralString(language?.value as AstNode | undefined);
  return name === StyleSyntax.Scss ? StyleSyntax.Scss : StyleSyntax.Css;
}

/** The content of `<style>` in an Astro file. Indented Sass and Less are left to other tools. */
function checkStyleElement(state: CheckState, text: AstNode): void {
  const element = text.parent?.openingElement;
  const name = getIdentifierName(element?.name as AstNode | undefined);
  if (name !== StyleName.Style) return;

  const [start = 0, end = 0] = text.range ?? [];
  const css = state.context.sourceCode.text.slice(start, end);
  checkCss(state, { css, offset: start, syntax: getSyntax(element) });
}

/** A whole `.css` or `.scss` file, opened by this plugin's parser or by ESLint's CSS language. */
function checkStylesheet(state: CheckState): void {
  const { text: css, parserServices } = state.context.sourceCode;
  const syntax = parserServices?.syntax === StyleSyntax.Scss ? StyleSyntax.Scss : StyleSyntax.Css;
  checkCss(state, { css, offset: 0, syntax });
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
