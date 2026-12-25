import { describe, expect, it } from 'vitest';
import { MessageId, NodeType } from '../../src/constants/enums.js';
import { ALLOWED_VALUE } from '../../src/constants/patterns.js';
import { findDesignValues } from '../../src/helpers/design-values.js';
import { collectStaticValues, getStaticText } from '../../src/helpers/static-values.js';
import { identifier, literal, template } from './nodes.js';

describe('findDesignValues', () => {
  it.each(['#fff', '#FFFF', '#a1b2c3', '#a1b2c3d4', 'rgba(0,0,0,.5)', 'hsl(0 0% 0%)', 'oklch(1 0 0)'])(
    'finds the colour in %s',
    (text) => {
      expect(findDesignValues(text)).toEqual([expect.objectContaining({ messageId: MessageId.Color })]);
    },
  );

  it.each(['1px', '.5rem', '2.5em', '12pt', '-4px', '10PX'])('finds the size in %s', (text) => {
    expect(findDesignValues(text)).toEqual([{ messageId: MessageId.Size, value: text }]);
  });

  it.each(['', '50%', '1fr', '100vh', '#12', '#ggg', '#fffff', 'v1.2px', 'items', 'var(--space-4)'])(
    'finds nothing in "%s"',
    (text) => {
      expect(findDesignValues(text)).toEqual([]);
    },
  );

  it('reports the colour before the size', () => {
    expect(findDesignValues('1px solid #000')).toEqual([
      { messageId: MessageId.Color, value: '#000' },
      { messageId: MessageId.Size, value: '1px' },
    ]);
  });
});

describe('ALLOWED_VALUE', () => {
  it.each(['', 'var(--a)', 'url(#a)', 'none', 'inherit', 'revert', 'currentColor', ' transparent'])(
    'allows "%s"',
    (value) => {
      expect(ALLOWED_VALUE.test(value)).toBe(true);
    },
  );

  it.each(['red', 'bold', '700', 'nonexistent', 'none-such', 'Arial, var(--a)'])('rejects "%s"', (value) => {
    expect(ALLOWED_VALUE.test(value)).toBe(false);
  });
});

describe('collectStaticValues', () => {
  const red = literal('red');
  const blue = literal('blue');

  it.each([
    ['a literal', red, [red]],
    ['an expression container', { type: NodeType.JSXExpressionContainer, expression: red }, [red]],
    [
      'a conditional',
      { type: NodeType.ConditionalExpression, consequent: red, alternate: blue },
      [red, blue],
    ],
    ['a logical expression', { type: NodeType.LogicalExpression, left: red, right: blue }, [red, blue]],
    ['a unary expression', { type: NodeType.UnaryExpression, argument: red }, [red]],
    ['a variable', identifier('red'), []],
    ['nothing', undefined, []],
  ])('reads %s', (_name, node, expected) => {
    expect(collectStaticValues(node)).toEqual(expected);
  });

  it('reads the fixed and nested parts of a template literal', () => {
    const text = template('a');
    const node = { type: NodeType.TemplateLiteral, quasis: [text], expressions: [identifier('x'), red] };
    expect(collectStaticValues(node)).toEqual([text, red]);
  });

  it('turns any static value into text', () => {
    expect(getStaticText(literal(700))).toBe('700');
    expect(getStaticText(template('2rem'))).toBe('2rem');
  });
});
