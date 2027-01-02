import type { Rule } from 'eslint';
import { NodeType } from '../constants/enums.js';
import { LITERAL_VALUE_MESSAGES } from '../constants/messages.js';
import { LITERAL_VALUE_SCHEMA } from '../constants/schemas.js';
import { listen } from '../helpers/angular-template.js';
import {
  checkAccumulated,
  checkAssignment,
  checkAttribute,
  checkComposed,
  checkCssTemplate,
  checkDeclarator,
  checkDefault,
  checkEntries,
  checkEnumMember,
  checkField,
  checkFontFace,
  checkImport,
  checkPaintCall,
  checkProperty,
  checkRequire,
  checkReturn,
  checkSetAttribute,
  checkText,
  createState,
} from '../helpers/literal-checks.js';
import { isTokenFile } from '../helpers/settings.js';
import type { AstNode } from '../types/ast.js';
import { toRuleMessages } from '../utils/messages.js';

function createListeners(context: Rule.RuleContext): Rule.RuleListener {
  if (isTokenFile(context)) return {};

  const state = createState(context);
  const onAttribute = checkAttribute.bind(null, state);
  const onProperty = checkProperty.bind(null, state);
  const onText = checkText.bind(null, state);
  const onDeclarator = (declarator: AstNode) => {
    checkDeclarator(state, declarator);
    checkAccumulated(state, declarator);
  };
  const onImport = (node: AstNode) => checkImport(state, node, node.source);
  const onAssignment = checkAssignment.bind(null, state);
  const onComposed = checkComposed.bind(null, state);
  const onTemplate = (template: AstNode) => {
    checkComposed(state, template);
    checkCssTemplate(state, template);
  };
  const onCall = (call: AstNode) => {
    checkSetAttribute(state, call);
    checkPaintCall(state, call);
    checkRequire(state, call);
    checkEntries(state, call);
    checkComposed(state, call);
  };

  return listen(context, {
    [NodeType.JSXAttribute]: onAttribute,
    [NodeType.Property]: onProperty,
    [NodeType.Literal]: onText,
    [NodeType.TemplateElement]: onText,
    [NodeType.VariableDeclarator]: onDeclarator,
    [NodeType.AssignmentExpression]: onAssignment,
    [NodeType.BinaryExpression]: onComposed,
    [NodeType.TemplateLiteral]: onTemplate,
    [NodeType.CallExpression]: onCall,
    [NodeType.ImportDeclaration]: onImport,
    [NodeType.ImportExpression]: onImport,
    [NodeType.ExportNamedDeclaration]: onImport,
    [NodeType.ExportAllDeclaration]: onImport,
    [NodeType.AssignmentPattern]: checkDefault.bind(null, state),
    [NodeType.PropertyDefinition]: checkField.bind(null, state),
    [NodeType.TSEnumMember]: checkEnumMember.bind(null, state),
    [NodeType.ReturnStatement]: checkReturn.bind(null, state),
    [NodeType.NewExpression]: (creation: AstNode) => {
      checkFontFace(state, creation);
      checkEntries(state, creation);
    },
  });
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
