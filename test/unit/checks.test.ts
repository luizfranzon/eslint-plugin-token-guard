import type { Rule } from 'eslint';
import { describe, expect, it, vi } from 'vitest';
import { MessageId, NodeType } from '../../src/constants/enums.js';
import { isExempt } from '../../src/helpers/exemptions.js';
import {
  checkAttribute,
  checkProperty,
  checkText,
  createState as buildState,
} from '../../src/helpers/literal-checks.js';
import { report } from '../../src/helpers/report.js';
import { isStyleCall, isStyleMemberWrite } from '../../src/helpers/style-writes.js';
import type { AstNode } from '../../src/types/ast.js';
import { attribute, call, identifier, jsxIdentifier, literal, member, withParent } from './nodes.js';

function createContext(settings: Record<string, unknown> = {}) {
  const spy = vi.fn();
  const context = { settings, report: spy, options: [], cwd: '.' } as unknown as Rule.RuleContext;
  return { context, spy };
}

function createState() {
  const { context, spy } = createContext();
  const state = buildState(context);
  return { state, spy };
}

const onElement = (element: string, node: AstNode) =>
  withParent(node, { type: 'JSXOpeningElement', name: jsxIdentifier(element) });

describe('report', () => {
  const finding = {
    node: literal('x'),
    messageId: MessageId.Color,
    template: '{{value}} in {{tokensFiles}}',
  };

  it('quotes every configured tokens file', () => {
    const { context, spy } = createContext({ 'token-guard': { tokensFiles: ['color.css', 'space.css'] } });
    report(context, { ...finding, value: 'x' });
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ data: { text: 'x in color.css, space.css' } }),
    );
  });

  it('falls back to a generic name without settings', () => {
    const { context, spy } = createContext();
    report(context, finding);
    expect(spy).toHaveBeenCalledWith(
      expect.objectContaining({ data: { text: ' in your design tokens files' } }),
    );
  });
});

describe('isExempt', () => {
  it('is false without a parent', () => {
    expect(isExempt(literal('#add'))).toBe(false);
  });

  it.each(['href', 'src', 'id', 'media'])('exempts the %s attribute', (name) => {
    const value = literal('#add');
    attribute(name, value);
    expect(isExempt(value)).toBe(true);
  });

  it('looks through wrappers to the holder', () => {
    const value = literal('#add');
    const container: AstNode = { type: NodeType.JSXExpressionContainer };
    attribute('href', container);
    withParent(value, container);
    expect(isExempt(value)).toBe(true);
  });

  it('exempts selectors but not other calls', () => {
    const selector = literal('#add');
    const other = literal('#add');
    call(member(identifier('document'), identifier('querySelector')), selector);
    call(member(identifier('chart'), identifier('paint')), other);
    expect(isExempt(selector)).toBe(true);
    expect(isExempt(other)).toBe(false);
  });

  it('exempts comparisons with location.hash', () => {
    const value = literal('#add');
    const hash = member(identifier('location'), identifier('hash'));
    withParent(value, { type: NodeType.BinaryExpression, left: hash, right: value });
    expect(isExempt(value)).toBe(true);
  });
});

describe('literal checks', () => {
  it('reports a named colour on an SVG element', () => {
    const { state, spy } = createState();
    const node = onElement('path', attribute('fill', literal('red')));
    checkAttribute(state, node);
    expect(spy).toHaveBeenCalledWith(expect.objectContaining({ messageId: MessageId.Color }));
  });

  it('ignores the colour prop of a component', () => {
    const { state, spy } = createState();
    const node = onElement('Button', attribute('color', literal('primary')));
    checkAttribute(state, node);
    expect(spy).not.toHaveBeenCalled();
  });

  it('does not report a value twice', () => {
    const { state, spy } = createState();
    const value = literal('12px');
    const property: AstNode = { type: NodeType.Property, key: identifier('fontSize'), value };
    checkProperty(state, property);
    checkText(state, withParent(value, property));
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('ignores properties and values that are not about design', () => {
    const { state, spy } = createState();
    checkProperty(state, { type: NodeType.Property, key: identifier('total'), value: literal(10) });
    checkText(state, literal(12));
    expect(spy).not.toHaveBeenCalled();
  });
});

const style = () => member(identifier('el'), identifier('style'));
const assign = () => member(identifier('Object'), identifier('assign'));

describe('style writes', () => {
  it.each([
    ['an assignment', NodeType.AssignmentExpression],
    ['an update', NodeType.UpdateExpression],
  ])('detects %s', (_name, type) => {
    const node = style();
    withParent(node, { type, left: node });
    expect(isStyleMemberWrite(createContext().context, node)).toBe(true);
  });

  it('treats a read as harmless', () => {
    const node = style();
    member(node, identifier('display'));
    expect(isStyleMemberWrite(createContext().context, node)).toBe(false);
  });

  it('detects Object.assign only when style is the target', () => {
    const target = style();
    const source = style();
    call(assign(), target, identifier('x'));
    call(assign(), identifier('x'), source);
    expect(isStyleMemberWrite(createContext().context, target)).toBe(true);
    expect(isStyleMemberWrite(createContext().context, source)).toBe(false);
  });

  it.each([
    ['setAttribute', [literal('style')], true],
    ['setAttribute', [literal('class')], false],
    ['setAttributeNS', [literal(null), literal('style')], true],
    ['setAttributeNS', [literal('style')], false],
    ['getAttribute', [literal('style')], false],
  ])('%s -> %#', (method, args, expected) => {
    const node = call(member(identifier('el'), identifier(method)), ...args);
    expect(isStyleCall(createContext().context, node)).toBe(expected);
  });
});
