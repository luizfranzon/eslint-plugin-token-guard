import type { Rule } from 'eslint';
import { MessageId, NodeType, StyleName } from '../constants/enums.js';
import { INLINE_STYLE_MESSAGES } from '../constants/messages.js';
import { EVENT_HANDLER, HANDLER_STYLE_WRITE, STYLE_MARKUP } from '../constants/patterns.js';
import { INLINE_STYLE_SCHEMA } from '../constants/schemas.js';
import {
  isComponentSource,
  isHostStyle,
  isHostStyleBinding,
  isHostStyleHandler,
} from '../helpers/angular-component.js';
import { listen } from '../helpers/angular-template.js';
import { foldVariants, isInnerPiece } from '../helpers/constant-folding.js';
import { isCssVariableAttribute, isCssVariableCall, isCssVariableWrite } from '../helpers/css-variables.js';
import { report } from '../helpers/report.js';
import { isTokenFile } from '../helpers/settings.js';
import { getStaticText } from '../helpers/static-values.js';
import {
  createsStyledElement,
  findAliasWrites,
  findAssignedAliasWrites,
  findParameterWrites,
  isKeyframeEffect,
  isStyleCall,
  isStyleMemberWrite,
  spreadsStyle,
} from '../helpers/style-writes.js';
import type { AstNode } from '../types/ast.js';
import type { InlineStyleOptions } from '../types/options.js';
import { toRuleMessages } from '../utils/messages.js';
import { getAttributeName, getLiteralString, isNodeType } from '../utils/nodes.js';

type InlineMessageId = keyof typeof INLINE_STYLE_MESSAGES;

interface InlineCheck {
  messageId: InlineMessageId;
  isInline: (context: Rule.RuleContext, node: AstNode) => boolean;
  /** Returns true for writes that `allowCssVariables` accepts. */
  isCssVariable?: (context: Rule.RuleContext, node: AstNode) => boolean;
}

function isStyleAttribute(_context: Rule.RuleContext, attribute: AstNode): boolean {
  const name = getAttributeName(attribute);
  return name === StyleName.Style;
}

/** A string holding `<style>`, a `style` attribute or a CSS data URL. */
function isStyleMarkup(context: Rule.RuleContext, node: AstNode): boolean {
  const isText = typeof node.value === 'string' || isNodeType(node, NodeType.TemplateElement);
  if (!isText) return false;

  const text = getStaticText(node);
  return STYLE_MARKUP.test(text) && !isComponentSource(context, node);
}

/** `` `<p ${attrs} style="…">` ``: a tag whose pieces only make sense together. */
function isInterruptedMarkup(node: AstNode): boolean {
  if (!isNodeType(node, NodeType.TemplateLiteral)) return false;
  const texts = (node.quasis ?? []).map(getStaticText);
  return STYLE_MARKUP.test(texts.join('x')) && !texts.some((text) => STYLE_MARKUP.test(text));
}

/** `'<p sty' + 'le="…">'`: markup that only shows once its pieces are joined. */
function isAssembledMarkup(context: Rule.RuleContext, node: AstNode): boolean {
  if (isInterruptedMarkup(node)) return true;
  if (isInnerPiece(context, node)) return false;
  return foldVariants(context, node).some(({ value, parts }) => {
    if (typeof value !== 'string' || !STYLE_MARKUP.test(value)) return false;
    return !parts.some((part) => STYLE_MARKUP.test(part));
  });
}

/** `onclick="this.style.color = …"`. */
function isHandlerWrite(_context: Rule.RuleContext, attribute: AstNode): boolean {
  const isHandler = EVENT_HANDLER.test(getAttributeName(attribute) ?? '');
  const code = getLiteralString(attribute.value as AstNode | undefined);
  return isHandler && code !== undefined && HANDLER_STYLE_WRITE.test(code);
}

function allowsCssVariables(context: Rule.RuleContext): boolean {
  const [options] = context.options as [InlineStyleOptions?];
  return options?.allowCssVariables ?? true;
}

function reportInline(context: Rule.RuleContext, check: InlineCheck, node: AstNode): void {
  const { messageId, isCssVariable } = check;
  const [options] = context.options as [InlineStyleOptions?];
  if (allowsCssVariables(context) && isCssVariable?.(context, node)) return;

  const template = options?.messages?.[messageId] ?? INLINE_STYLE_MESSAGES[messageId];
  report(context, { node, messageId, template });
}

function reportWhen(context: Rule.RuleContext, check: InlineCheck, node: AstNode): void {
  if (check.isInline(context, node)) reportInline(context, check, node);
}

const ATTRIBUTE_CHECK: InlineCheck = {
  messageId: MessageId.InlineAttribute,
  isInline: isStyleAttribute,
  isCssVariable: isCssVariableAttribute,
};

const SPREAD_CHECK: InlineCheck = {
  messageId: MessageId.InlineAttribute,
  isInline: (context, spread) => spreadsStyle(context, spread, allowsCssVariables(context)),
};

const MEMBER_CHECK: InlineCheck = {
  messageId: MessageId.InlineScript,
  isInline: isStyleMemberWrite,
  isCssVariable: isCssVariableWrite,
};

const CALL_CHECK: InlineCheck = {
  messageId: MessageId.InlineScript,
  isInline: isStyleCall,
  isCssVariable: isCssVariableCall,
};

const CREATION_CHECK: InlineCheck = {
  messageId: MessageId.InlineAttribute,
  isInline: (context, call) => createsStyledElement(context, call, allowsCssVariables(context)),
};

const EFFECT_CHECK: InlineCheck = {
  messageId: MessageId.InlineScript,
  isInline: isKeyframeEffect,
};

const HANDLER_CHECK: InlineCheck = {
  messageId: MessageId.InlineScript,
  isInline: isHandlerWrite,
};

const HOST_CHECK: InlineCheck = {
  messageId: MessageId.InlineAttribute,
  isInline: (context, property) => isHostStyle(property, allowsCssVariables(context)),
};

const HOST_HANDLER_CHECK: InlineCheck = {
  messageId: MessageId.InlineScript,
  isInline: (_context, property) => isHostStyleHandler(property),
};

const HOST_BINDING_CHECK: InlineCheck = {
  messageId: MessageId.InlineAttribute,
  isInline: (context, decorator) => isHostStyleBinding(context, decorator, allowsCssVariables(context)),
};

const ASSEMBLED_CHECK: InlineCheck = {
  messageId: MessageId.InlineMarkup,
  isInline: isAssembledMarkup,
};

const MARKUP_CHECK: InlineCheck = {
  messageId: MessageId.InlineMarkup,
  isInline: isStyleMarkup,
};

/** Writes through `const s = el.style` are reported where they happen. */
function reportAliasWrites(context: Rule.RuleContext, declarator: AstNode): void {
  const writes = findAliasWrites(context, declarator);
  for (const write of writes) reportInline(context, MEMBER_CHECK, write);
}

function reportAssignedAliasWrites(context: Rule.RuleContext, assignment: AstNode): void {
  const writes = findAssignedAliasWrites(context, assignment);
  for (const write of writes) reportInline(context, MEMBER_CHECK, write);
}

function reportParameterWrites(context: Rule.RuleContext, written: AstNode): void {
  for (const write of findParameterWrites(context, written)) reportInline(context, MEMBER_CHECK, write);
}

function reportAny(context: Rule.RuleContext, checks: InlineCheck[], node: AstNode): void {
  for (const check of checks) reportWhen(context, check, node);
}

function createListeners(context: Rule.RuleContext): Rule.RuleListener {
  if (isTokenFile(context)) return {};

  const onAttribute = reportAny.bind(null, context, [ATTRIBUTE_CHECK, HANDLER_CHECK]);
  const onSpread = reportWhen.bind(null, context, SPREAD_CHECK);
  const onMember = reportWhen.bind(null, context, MEMBER_CHECK);
  const onCall = reportAny.bind(null, context, [CALL_CHECK, CREATION_CHECK, ASSEMBLED_CHECK]);
  const onCreation = reportWhen.bind(null, context, EFFECT_CHECK);
  const onComposed = reportWhen.bind(null, context, ASSEMBLED_CHECK);
  const onAssignment = reportAssignedAliasWrites.bind(null, context);
  const onText = reportWhen.bind(null, context, MARKUP_CHECK);
  const onDeclarator = reportAliasWrites.bind(null, context);

  const onProperty = reportAny.bind(null, context, [HOST_CHECK, HOST_HANDLER_CHECK]);
  const onDecorator = reportWhen.bind(null, context, HOST_BINDING_CHECK);
  const onFunction = reportParameterWrites.bind(null, context);

  return listen(context, {
    [NodeType.ArrowFunctionExpression]: onFunction,
    [NodeType.FunctionDeclaration]: onFunction,
    [NodeType.FunctionExpression]: onFunction,
    [NodeType.JSXAttribute]: onAttribute,
    [NodeType.JSXSpreadAttribute]: onSpread,
    [NodeType.MemberExpression]: onMember,
    [NodeType.CallExpression]: onCall,
    [NodeType.VariableDeclarator]: onDeclarator,
    [NodeType.AssignmentExpression]: onAssignment,
    [NodeType.NewExpression]: onCreation,
    [NodeType.BinaryExpression]: onComposed,
    [NodeType.TemplateLiteral]: onComposed,
    [NodeType.Literal]: onText,
    [NodeType.TemplateElement]: onText,
    [NodeType.Property]: onProperty,
    [NodeType.Decorator]: onDecorator,
  });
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
