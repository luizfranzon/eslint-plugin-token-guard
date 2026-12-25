/*
 * ESLint only reads JavaScript. This parser lets it open a `.css` file without another package: it
 * hands over an empty program, so `no-literal-css` can read the text itself, and the CSS comments,
 * so `eslint-disable` directives work.
 */
import type { Linter } from 'eslint';
import postcss from 'postcss';
import { NodeType, ParserName, PluginInfo } from '../constants/enums.js';
import { CSS_COMMENT_OR_OPAQUE } from '../constants/css.js';

interface Position {
  line: number;
  column: number;
}

interface CssComment {
  type: NodeType.Block;
  value: string;
  range: [number, number];
  loc: { start: Position; end: Position };
}

/** ESLint counts lines from 1 and columns from 0. */
function toPosition(text: string, index: number): Position {
  const before = text.slice(0, index);
  const lines = before.split('\n');
  const last = lines.at(-1) ?? '';
  return { line: lines.length, column: last.length };
}

function toRange(text: string, start: number, end: number) {
  const range: [number, number] = [start, end];
  const loc = { start: toPosition(text, start), end: toPosition(text, end) };
  return { range, loc };
}

/** Strings and `url()` are matched too, so that a `/*` inside them is not taken for a comment. */
function readComments(text: string): CssComment[] {
  const matches = Array.from(text.matchAll(CSS_COMMENT_OR_OPAQUE));
  const comments = matches.filter((match) => match[0].startsWith('/*'));

  return comments.map((match) => {
    const [source] = match;
    const range = toRange(text, match.index, match.index + source.length);
    return { type: NodeType.Block, value: source.slice(2, -2), ...range };
  });
}

/** Broken CSS has to fail the run: no rule can vouch for a file it could not read. */
function assertValid(text: string): void {
  try {
    postcss.parse(text);
  } catch (error) {
    const { reason, line, column } = error as postcss.CssSyntaxError;
    throw Object.assign(new SyntaxError(reason), { lineNumber: line, column });
  }
}

function parseForESLint(text: string) {
  assertValid(text);
  const comments = readComments(text);
  const range = toRange(text, 0, text.length);
  const ast = { type: NodeType.Program, sourceType: 'module', body: [], tokens: [], comments, ...range };
  return { ast, services: { isCss: true } };
}

export const cssParser = {
  meta: { name: `${PluginInfo.Namespace}/${ParserName.Css}`, version: PluginInfo.Version },
  parseForESLint,
} as unknown as Linter.Parser;
