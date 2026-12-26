import postcss from 'postcss';

let last: { text: string; root: postcss.Root } | undefined;

/** The parser and the rule read the same file one after the other, so the last tree is kept. */
export function parseCss(text: string): postcss.Root {
  if (last?.text !== text) last = { text, root: postcss.parse(text) };
  return last.root;
}
