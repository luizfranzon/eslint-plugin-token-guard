import postcss from 'postcss';
import scss from 'postcss-scss';
import { StyleSyntax } from '../constants/enums.js';

let last: { text: string; syntax: StyleSyntax; root: postcss.Root } | undefined;

/** The parser and the rule read the same file one after the other, so the last tree is kept. */
export function parseCss(text: string, syntax = StyleSyntax.Css): postcss.Root {
  if (last?.text !== text || last.syntax !== syntax) {
    const parse = syntax === StyleSyntax.Scss ? scss.parse : postcss.parse;
    last = { text, syntax, root: parse(text) as postcss.Root };
  }
  return last.root;
}
