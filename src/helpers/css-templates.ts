import { NodeType } from '../constants/enums.js';
import { LINE_COMMENT, STYLE_TAG } from '../constants/patterns.js';
import type { AstNode } from '../types/ast.js';
import { getIdentifierName, isNodeType } from '../utils/nodes.js';
import { getStaticText } from './static-values.js';

/** Stands for a runtime value; a token, so that it is never reported. */
const RUNTIME_VALUE = 'var(--_)';
const RUNTIME_NAME = 'x-x';

/** What `${…}` becomes, given the CSS around it: a mixin disappears, a value or a name stays. */
function getPlaceholder(before: string, after: string): string {
  const startsStatement = /(?:^|[;{}])$/.test(before.trimEnd());
  if (!startsStatement) return RUNTIME_VALUE;
  return /^[^\S\n]*(?:;|\n|$)/.test(after) ? '' : RUNTIME_NAME;
}

/** The CSS of a template with its expressions filled in, so that it can be parsed as a whole. */
export function joinTemplate(template: AstNode): string {
  const texts = (template.quasis ?? []).map(getStaticText);
  const [first = '', ...rest] = texts;
  const joined = rest.reduce((css, text) => `${css}${getPlaceholder(css, text)}${text}`, first);
  return joined.replace(LINE_COMMENT, '');
}

/** The leftmost name of `styled.div`, `styled(Box)` and `styled.div.attrs({ … })`. */
function getRootName(node: AstNode | undefined): string | undefined {
  if (isNodeType(node, NodeType.MemberExpression)) return getRootName(node?.object);
  if (isNodeType(node, NodeType.CallExpression)) return getRootName(node?.callee);
  return getIdentifierName(node);
}

/** The template of `` styled.div`…` `` or `` css`…` ``, which holds declarations without a selector. */
export function isStyleTemplate(template: AstNode): boolean {
  const { parent } = template;
  if (!isNodeType(parent, NodeType.TaggedTemplateExpression)) return false;
  return STYLE_TAG.test(getRootName(parent?.tag) ?? '');
}
