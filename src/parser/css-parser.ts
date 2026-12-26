/*
 * ESLint only reads JavaScript. This parser lets it open a `.css` or `.scss` file without another package: it
 * hands over an empty program, so `no-literal-css` can read the text itself, and the CSS comments,
 * so `eslint-disable` directives work.
 */
import type { Linter } from 'eslint';
import type { CssSyntaxError } from 'postcss';
import { NodeType, ParserName, PluginInfo, StyleSyntax } from '../constants/enums.js';
import { CSS_COMMENT_OR_OPAQUE } from '../constants/css.js';
import { SCSS_COMMENT_OR_OPAQUE } from '../constants/scss.js';
import { parseCss } from './parse-css.js';

interface Position {
  line: number;
  column: number;
}

interface CssComment {
  type: NodeType.Block | NodeType.Line;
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
function readComments(text: string, lineStarts: number[], syntax: StyleSyntax): CssComment[] {
  const pattern = syntax === StyleSyntax.Scss ? SCSS_COMMENT_OR_OPAQUE : CSS_COMMENT_OR_OPAQUE;
  const matches = Array.from(text.matchAll(pattern));
  const comments = matches.filter((match) => match[0].startsWith('/'));

  return comments.map((match) => {
    const [source] = match;
    const range = toRange(lineStarts, match.index, match.index + source.length);
    if (source.startsWith('//')) return { type: NodeType.Line, value: source.slice(2), ...range };
    return { type: NodeType.Block, value: source.slice(2, -2), ...range };
  });
}

/** Broken CSS has to fail the run: no rule can vouch for a file it could not read. */
function assertValid(text: string, syntax: StyleSyntax): void {
  try {
    parseCss(text, syntax);
  } catch (error) {
    const { reason, line, column } = error as CssSyntaxError;
    throw Object.assign(new SyntaxError(reason), { lineNumber: line, column });
  }
}

function parseForESLint(syntax: StyleSyntax, text: string) {
  assertValid(text, syntax);
  const lineStarts = findLineStarts(text);
  const comments = readComments(text, lineStarts, syntax);
  const range = toRange(lineStarts, 0, text.length);
  const ast = { type: NodeType.Program, sourceType: 'module', body: [], tokens: [], comments, ...range };
  return { ast, services: { isCss: true, syntax } };
}

function createParser(name: ParserName, syntax: StyleSyntax): Linter.Parser {
  const parser = {
    meta: { name: `${PluginInfo.Namespace}/${name}`, version: PluginInfo.Version },
    parseForESLint: parseForESLint.bind(null, syntax),
  };
  return parser as unknown as Linter.Parser;
}

export const cssParser = createParser(ParserName.Css, StyleSyntax.Css);

export const scssParser = createParser(ParserName.Scss, StyleSyntax.Scss);
