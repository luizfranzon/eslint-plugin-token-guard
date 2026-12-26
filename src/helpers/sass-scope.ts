/* What a Sass file declares that changes how its values are read. */
import type { AtRule, Declaration, Root } from 'postcss';
import { SassRuleName } from '../constants/enums.js';
import { LEGACY_FUNCTIONS, MODULE_FUNCTIONS, PLAIN_LITERAL, SASS_FLAG, USE_RULE } from '../constants/scss.js';
import { readList, readName } from './sass-syntax.js';

export interface SassScope {
  /** Strings and numbers kept in a variable, by its name. */
  literals: ReadonlyMap<string, string>;
  /** The built-in module behind each namespace; empty for a module of the project. */
  modules: ReadonlyMap<string, string>;
  /** Built-in modules loaded with `as *`. */
  open: readonly string[];
  /** The parameters of the mixins of the file. */
  mixins: ReadonlyMap<string, string[]>;
}

/** Long runs of spaces would make every search that follows slow. */
export function cleanValue(value: string): string {
  return value.replace(/\s+/g, ' ').replace(SASS_FLAG, '').trim();
}

/** Only variables set once: which value a later one has depends on the flow. */
function collectLiterals(declarations: Declaration[]): Map<string, string> {
  const literals = new Map<string, string>();
  const seen = new Set<string>();
  for (const { prop, value } of declarations) {
    const name = prop.slice(1);
    const plain = cleanValue(value);
    if (seen.has(name)) literals.delete(name);
    else if (PLAIN_LITERAL.test(plain)) literals.set(name, plain);
    seen.add(name);
  }
  return literals;
}

function readUse({ params }: AtRule): { namespace: string; module: string } | undefined {
  const [, address, alias] = USE_RULE.exec(params) ?? [];
  if (address === undefined) return undefined;
  const isBuiltIn = address.startsWith('sass:');
  const file = address.split(/[/:]/).at(-1) ?? '';
  const namespace = alias ?? file.replace(/^_|\.\w+$/g, '');
  return { namespace, module: isBuiltIn ? file : '' };
}

function readParameters({ params }: AtRule): string[] {
  return readList(params).map((text) => /^\s*\$([\w-]+)/.exec(text)?.[1] ?? '');
}

export function readScope(root: Root | undefined): SassScope {
  const declarations: Declaration[] = [];
  const modules = new Map<string, string>();
  const open: string[] = [];
  const mixins = new Map<string, string[]>();

  root?.walk((node) => {
    if (node.type === 'decl' && node.prop.startsWith('$')) declarations.push(node);
    if (node.type !== 'atrule') return;
    if (node.name === SassRuleName.Mixin) mixins.set(readName(node.params), readParameters(node));
    const use = node.name === SassRuleName.Use ? readUse(node) : undefined;
    if (use?.namespace === '*') open.push(use.module);
    else if (use) modules.set(use.namespace, use.module);
  });
  return { literals: collectLiterals(declarations), modules, open, mixins };
}

/** `c.adjust` and `adjust-color` are both `color.adjust`. */
export function getFunctionName(written: string, { modules, open }: SassScope): string {
  const lower = written.toLowerCase();
  const [namespace = '', name] = lower.split('.');
  if (name !== undefined) {
    const module = modules.get(written.split('.')[0] ?? '') ?? modules.get(namespace);
    if (module === undefined) return lower;
    // a module of the project may be called `color` too
    return module === '' ? `project-${lower}` : `${module}.${name}`;
  }
  const owner = open.find((module) => MODULE_FUNCTIONS[module]?.test(lower));
  return owner === undefined ? (LEGACY_FUNCTIONS[lower] ?? written) : `${owner}.${lower}`;
}
