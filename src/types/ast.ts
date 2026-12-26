/**
 * The parts of ESTree and JSX nodes the rules read. ESLint's own types leave JSX out,
 * so one structural type avoids casts throughout the code.
 */
export interface AstNode {
  type: string;
  parent?: AstNode;
  name?: string | AstNode;
  namespace?: AstNode;
  value?: unknown;
  key?: AstNode;
  computed?: boolean;
  kind?: string;
  source?: AstNode;
  object?: AstNode;
  property?: AstNode;
  callee?: AstNode;
  arguments?: AstNode[];
  left?: AstNode;
  right?: AstNode;
  argument?: AstNode;
  operator?: string;
  consequent?: AstNode;
  alternate?: AstNode;
  expression?: AstNode;
  expressions?: AstNode[];
  quasis?: AstNode[];
  properties?: AstNode[];
  elements?: Array<AstNode | null>;
  id?: AstNode;
  children?: AstNode[];
  range?: [number, number];
  openingElement?: AstNode;
  init?: AstNode;
}
