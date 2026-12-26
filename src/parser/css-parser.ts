/*
 * ESLint only reads JavaScript. This parser lets it open a `.css` file without another package: it
 * hands over an empty program, so `no-literal-css` can read the text itself, and the CSS comments,
 * so `eslint-disable` directives work.
 */
import type { Linter } from 'eslint';
import type { CssSyntaxError } from 'postcss';
import { NodeType, ParserName, PluginInfo } from '../constants/enums.js';
import { CSS_COMMENT_OR_OPAQUE } from '../constants/css.js';
import { parseCss } from './parse-css.js';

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

function findLineStarts(text: string): number[] {
  const starts = [0];
  for (let end = text.indexOf('\n'); end >= 0; end = text.indexOf('\n', end + 1)) starts.push(end + 1);
  return starts;
}

/** ESLint counts lines from 1 and columns from 0. */
function toPosition(lineStarts: number[], index: number): Position {
  let low = 0;
  let high = lineStarts.length;
  while (high - low > 1) {
    const middle = (low + high) >> 1;
    if ((lineStarts[middle] ?? 0) <= index) low = middle;
    else high = middle;
  }
  return { line: low + 1, column: index - (lineStarts[low] ?? 0) };
}

function toRange(lineStarts: number[], start: number, end: number) {
  const range: [number, number] = [start, end];
  const loc = { start: toPosition(lineStarts, start), end: toPosition(lineStarts, end) };
  return { range, loc };
}

/** Strings and `url()` are matched too, so that a `/*` inside them is not taken for a comment. */
function readComments(text: string, lineStarts: number[]): CssComment[] {
  const matches = Array.from(text.matchAll(CSS_COMMENT_OR_OPAQUE));
  const comments = matches.filter((match) => match[0].startsWith('/*'));

  return comments.map((match) => {
    const [source] = match;
    const range = toRange(lineStarts, match.index, match.index + source.length);
    return { type: NodeType.Block, value: source.slice(2, -2), ...range };
  });
}

/** Broken CSS has to fail the run: no rule can vouch for a file it could not read. */
function assertValid(text: string): void {
  try {
    parseCss(text);
  } catch (error) {
    const { reason, line, column } = error as CssSyntaxError;
    throw Object.assign(new SyntaxError(reason), { lineNumber: line, column });
  }
}

function parseForESLint(text: string) {
  assertValid(text);
  const lineStarts = findLineStarts(text);
  const comments = readComments(text, lineStarts);
  const range = toRange(lineStarts, 0, text.length);
  const ast = { type: NodeType.Program, sourceType: 'module', body: [], tokens: [], comments, ...range };
  return { ast, services: { isCss: true } };
}

export const cssParser = {
  meta: { name: `${PluginInfo.Namespace}/${ParserName.Css}`, version: PluginInfo.Version },
  parseForESLint,
} as unknown as Linter.Parser;
