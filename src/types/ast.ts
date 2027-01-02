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
  test?: AstNode;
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
  loc?: unknown;
  openingElement?: AstNode;
  init?: AstNode;
  tag?: AstNode;
  quasi?: AstNode;
  declarations?: AstNode[];
  body?: AstNode | AstNode[];
  initializer?: AstNode;
  attributes?: AstNode[];
  discriminant?: AstNode;
  params?: AstNode[];
  async?: boolean;
  generator?: boolean;
  typeAnnotation?: AstNode;
  typeName?: AstNode;
  decorators?: AstNode[];
  /** What a name read in an Angular template stands for, when `@let` or a loop over literals says it. */
  constant?: AstNode;
  /** The names a node of an Angular template gives to what is inside it; undefined when only known at run time. */
  names?: Map<string, AstNode | undefined>;
  /** Set on the attributes of an Angular template that only a directive or component can read. */
  isDirectiveInput?: boolean;
}
