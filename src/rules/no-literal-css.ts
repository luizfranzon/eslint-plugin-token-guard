import type { Rule } from 'eslint';
import { HTML_COMMENT, TEMPLATE_STYLE } from '../constants/angular.js';
import { MessageId, NodeType, StyleName, StyleSyntax } from '../constants/enums.js';
import { CSS_MESSAGES } from '../constants/messages.js';
import { LITERAL_VALUE_SCHEMA } from '../constants/schemas.js';
import { findComponentStyles, isWholeText } from '../helpers/angular-component.js';
import { isAngularTemplate } from '../helpers/angular-template.js';
import { foldConstant } from '../helpers/constant-folding.js';
import { findCssValues, type CssFinding } from '../helpers/css-source.js';
import { findDesignValues } from '../helpers/design-values.js';
import { excludeKnown, findEmbeddedValues } from '../helpers/embedded-values.js';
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

/**
 * Angular moves `<style>` out of the template, so it is found in the text. The language is a setting
 * of the build; SCSS is read because every stylesheet in CSS is one in SCSS too.
 */
function checkTemplateStyles(state: CheckState): void {
  const { text } = state.context.sourceCode;
  const code = text.replace(HTML_COMMENT, (comment) => ' '.repeat(comment.length));
  for (const match of code.matchAll(TEMPLATE_STYLE)) {
    const [element = '', css = ''] = match;
    const offset = match.index + element.indexOf('>') + 1;
    checkCss(state, { css, offset, syntax: StyleSyntax.Scss });
  }
}

/** `` `p { ${PART} }` ``: what only shows once the pieces are joined, reported on the whole. */
function checkBuiltStyles(state: CheckState, node: AstNode): void {
  const { value, parts = [] } = foldConstant(state.context, node) ?? {};
  if (typeof value !== 'string') return;
  // the strings of a script are already searched one by one
  const written = parts.flatMap((part) => {
    const literals = findDesignValues(part, state.options);
    return [...literals, ...findEmbeddedValues(part, state.options, literals)];
  });
  const found = excludeKnown(findCssValues(value, state.options, StyleSyntax.Scss), written);
  const [start = 0, end = 0] = node.range ?? [];
  for (const { messageId, value: literal } of found) {
    const finding = { messageId, value: literal, start: 0, end: end - start };
    reportFinding(state, { css: value, offset: start, syntax: StyleSyntax.Scss }, finding);
  }
}

/** The `styles` of `@Component({ … })`, read from the file so that the offsets hold. */
function checkComponentStyles(state: CheckState, property: AstNode): void {
  for (const node of findComponentStyles(property)) {
    if (!isWholeText(node)) {
      checkBuiltStyles(state, node);
      continue;
    }
    const [start = 0, end = 0] = node.range ?? [];
    const css = state.context.sourceCode.text.slice(start + 1, end - 1);
    checkCss(state, { css, offset: start + 1, syntax: StyleSyntax.Scss });
  }
}

/** `Program` is also the root of every script, so only the CSS parser's one counts. */
function checkProgram(state: CheckState): void {
  if (state.context.sourceCode.parserServices?.isCss) checkStylesheet(state);
  if (isAngularTemplate(state.context)) checkTemplateStyles(state);
}

function createListeners(context: Rule.RuleContext): Rule.RuleListener {
  if (isTokenFile(context)) return {};

  const state = createState(context);
  const onStyleText = checkStyleElement.bind(null, state);
  const onStylesheet = checkStylesheet.bind(null, state);
  const onProgram = checkProgram.bind(null, state);

  const onProperty = checkComponentStyles.bind(null, state);

  const listeners = {
    [NodeType.AstroRawText]: onStyleText,
    [NodeType.StyleSheet]: onStylesheet,
    [NodeType.Program]: onProgram,
    [NodeType.Property]: onProperty,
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
