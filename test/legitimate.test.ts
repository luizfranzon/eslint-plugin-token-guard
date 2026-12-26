import { Linter } from 'eslint';
import { describe, expect, it } from 'vitest';
import tsParser from '@typescript-eslint/parser';
import plugin from '../src/index.js';
import { cssParser } from '../src/parser/css-parser.js';

const breakpoints = ['48rem', '64rem'];
const check = { breakpoint: true };

function lint(code: string, filename: string): string[] {
  const linter = new Linter();
  const config: Linter.Config = {
    files: ['**/*.{ts,tsx,css}'],
    plugins: { 'token-guard': plugin },
    settings: { 'token-guard': { breakpoints } },
    languageOptions: { parser: filename.endsWith('.css') ? cssParser : (tsParser as Linter.Parser) },
    rules: filename.endsWith('.css')
      ? { 'token-guard/no-literal-css': ['error', { check }] }
      : {
          'token-guard/no-literal-values': ['error', { check }],
          'token-guard/no-inline-style': 'error',
        },
  };
  return linter.verify(code, config, { filename }).map((message) => message.message);
}

describe('legitimate code', () => {
  it.each([
    "const a = 'see #404 for details';",
    "const a = 'Error: #500';",
    "const a = '#404 not found';",
    "el.style.color = 'var(--color-text)';",
    "el.style.color = on ? 'var(--color-primary)' : 'var(--color-text)';",
    "el.style.setProperty('color', 'var(--color-text)');",
    "el.style.setProperty('--progress', `${ratio}`);",
    "el.style.removeProperty('--progress');",
    "const query = '(min-width: 48rem)';",
  ])('accepts %s', (code) => {
    expect(lint(code, 'a.ts')).toEqual([]);
  });

  it.each([
    '@media (min-width: 48rem) { a { width: 100%; } }',
    '@media (min-width: 48rem) and (max-width: 64rem) { a { width: 100%; } }',
  ])('accepts the declared breakpoints in %s', (code) => {
    expect(lint(code, 'a.css')).toEqual([]);
  });

  it.each([
    "const a = '#333';",
    "const a = '1px solid #333';",
    "const a = 'solid #333';",
    "const a = '#333 solid';",
    "const a = 'no-repeat #000';",
    "el.style.color = 'tomato';",
    "el.style.color = 'var(--color-text, tomato)';",
    "el.style.color = on ? 'var(--color-text)' : 'tomato';",
    "el.style.color += 'var(--color-text)';",
    'el.style.color = value;',
    "el.style.setProperty('--brand', 'tomato');",
    "el.style.setProperty('padding', '13px');",
    "el.style.setProperty('--brand', on ? 'tomato' : 'var(--color-text)');",
    "el.style.setProperty('--brand', value || 'tomato');",
    "const brand = 'tomato'; el.style.setProperty('--brand', brand);",
    "const query = '(min-width: 777px)';",
  ])('still rejects %s', (code) => {
    expect(lint(code, 'a.ts')).not.toEqual([]);
  });

  it.each([
    '@media (min-width: 777px) { a { width: 100%; } }',
    '@media (min-width: 48rem) and (max-width: 777px) { a { width: 100%; } }',
    'a { padding: 48rem; }',
  ])('still rejects %s', (code) => {
    expect(lint(code, 'a.css')).not.toEqual([]);
  });
});

describe('custom properties in the style attribute', () => {
  it.each([
    "const a = <p style={{ '--progress': value }} />;",
    "const a = <p style={{ '--color': 'var(--color-text)' }} />;",
    "const a = <p style='--a: 1; --b: 50%' />;",
  ])('accepts %s', (code) => {
    expect(lint(code, 'a.tsx')).toEqual([]);
  });

  it.each([
    "const a = <p style={{ '--brand': 'tomato' }} />;",
    "const a = <p style='--brand: tomato' />;",
    "const a = <p style='--gap: 13px' />;",
  ])('still rejects %s', (code) => {
    expect(lint(code, 'a.tsx')).not.toEqual([]);
  });
});
