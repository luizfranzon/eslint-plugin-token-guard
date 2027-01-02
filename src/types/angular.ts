interface Point {
  offset: number;
}

/** Expressions count characters; the rest of the template uses positions. */
export interface AngularSpan {
  start: number | Point;
  end: number | Point;
}

export interface AngularKey {
  kind?: string;
  key?: string;
  quoted?: boolean;
  sourceSpan?: AngularSpan;
}

/** The parts of the Angular compiler's nodes that are read, in one structural type like `AstNode`. */
export interface AngularNode {
  type?: unknown;
  __originalType?: unknown;
  sourceSpan?: AngularSpan;
  valueSpan?: AngularSpan;
  name?: string;
  tagName?: string;
  value?: unknown;
  unit?: string | null;
  text?: string;
  attributes?: AngularNode[];
  inputs?: AngularNode[];
  outputs?: AngularNode[];
  templateAttrs?: AngularNode[];
  children?: AngularNode[];
  /** The variable of a `@for`. */
  item?: AngularNode;
  /** `let-row` of a template. */
  variables?: AngularNode[];
  handler?: AngularNode;
  ast?: AngularNode;
  // expressions
  args?: AngularNode[];
  body?: AngularNode;
  condition?: AngularNode;
  trueExp?: AngularNode;
  falseExp?: AngularNode;
  elements?: AngularNode[];
  exp?: AngularNode;
  expr?: AngularNode;
  expression?: AngularNode;
  expressions?: AngularNode[];
  key?: AngularNode;
  keys?: AngularKey[];
  left?: AngularNode;
  right?: AngularNode;
  operation?: string;
  receiver?: AngularNode;
  strings?: string[];
  tag?: AngularNode;
  template?: AngularNode;
  values?: AngularNode[];
}
