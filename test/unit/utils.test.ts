import { describe, expect, it } from 'vitest';
import { ColorAttribute, NodeType } from '../../src/constants/enums.js';
import { isEnumValue } from '../../src/utils/enum.js';
import {
  getAttributeName,
  getIdentifierName,
  getLiteralString,
  getMemberName,
  getPropertyName,
  isNodeType,
} from '../../src/utils/nodes.js';
import { attribute, identifier, jsxIdentifier, literal, member } from './nodes.js';

describe('isEnumValue', () => {
  it.each([
    ['fill', true],
    ['Fill', false],
    ['width', false],
    [undefined, false],
  ])('%s -> %s', (value, expected) => {
    expect(isEnumValue(ColorAttribute, value)).toBe(expected);
  });
});

describe('node readers', () => {
  it('matches node types and tolerates a missing node', () => {
    expect(isNodeType(literal(1), NodeType.Literal)).toBe(true);
    expect(isNodeType(undefined, NodeType.Literal)).toBe(false);
  });

  it('reads names and literal strings only when they are strings', () => {
    expect(getIdentifierName(identifier('a'))).toBe('a');
    expect(getIdentifierName(literal('a'))).toBeUndefined();
    expect(getLiteralString(literal('a'))).toBe('a');
    expect(getLiteralString(literal(1))).toBeUndefined();
  });

  it('reads plain and namespaced attribute names', () => {
    const namespaced = {
      type: NodeType.JSXAttribute,
      name: {
        type: NodeType.JSXNamespacedName,
        namespace: jsxIdentifier('xlink'),
        name: jsxIdentifier('href'),
      },
    };
    expect(getAttributeName(attribute('fill'))).toBe('fill');
    expect(getAttributeName(namespaced)).toBe('xlink:href');
    expect(getAttributeName(literal('fill'))).toBeUndefined();
  });

  it('reads member names, ignoring computed access through a variable', () => {
    const object = identifier('el');
    expect(getMemberName(member(object, identifier('style')))).toBe('style');
    expect(getMemberName(member(object, literal('style'), true))).toBe('style');
    expect(getMemberName(member(object, identifier('style'), true))).toBeUndefined();
    expect(getMemberName(identifier('style'))).toBeUndefined();
  });

  it('reads identifier and quoted property keys', () => {
    expect(getPropertyName({ type: NodeType.Property, key: identifier('fontSize') })).toBe('fontSize');
    expect(getPropertyName({ type: NodeType.Property, key: literal('font-size') })).toBe('font-size');
    expect(
      getPropertyName({ type: NodeType.Property, key: identifier('k'), computed: true }),
    ).toBeUndefined();
  });
});
