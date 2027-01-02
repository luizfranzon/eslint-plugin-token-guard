/*
 * Signals, observables and injection tokens hold a value under a name: `brandColor = signal('tomato')`
 * paints like `brandColor = 'tomato'`. This finds the values written in the call that makes one.
 */
import { HolderName, NodeType, ProviderKey, ReadOnlyMethod } from '../constants/enums.js';
import type { AstNode } from '../types/ast.js';
import { isEnumValue } from '../utils/enum.js';
import {
  getIdentifierName,
  getLiteralString,
  getMemberName,
  getPropertyName,
  isNodeType,
} from '../utils/nodes.js';
import { unwrapType } from './constant-folding.js';

type Written = AstNode | undefined;

const CREATIONS: ReadonlySet<string | undefined> = new Set([NodeType.CallExpression, NodeType.NewExpression]);

const FUNCTIONS: ReadonlySet<string | undefined> = new Set([
  NodeType.ArrowFunctionExpression,
  NodeType.FunctionExpression,
]);

/** What `() => 'tomato'` gives back. The `return` of a block is looked at where it is written. */
export function getReturned(node: Written): Written {
  if (!isNodeType(node, NodeType.ArrowFunctionExpression)) return undefined;
  const body = node?.body as Written;
  return body?.type === 'BlockStatement' ? undefined : body;
}

/** A value, or what a function in its place gives back. */
export function getGiven(node: Written): Written {
  return FUNCTIONS.has(node?.type) ? getReturned(node) : node;
}

function getOption(options: Written, name: string): Written {
  if (!isNodeType(options, NodeType.ObjectExpression)) return undefined;
  const property = options?.properties?.find((candidate) => getPropertyName(candidate) === name);
  return property?.value as Written;
}

/** The values among the arguments of each function that makes a holder. */
const READERS: Record<HolderName, (given: AstNode[]) => Written[]> = {
  [HolderName.Signal]: ([initial]) => [initial],
  [HolderName.Model]: ([initial]) => [initial],
  [HolderName.Computed]: ([compute]) => [compute],
  [HolderName.LinkedSignal]: ([source]) => [getOption(source, 'computation') ?? source],
  [HolderName.Input]: ([initial, options]) => [initial, getOption(options, 'transform')],
  [HolderName.ToSignal]: ([, options]) => [getOption(options, 'initialValue')],
  [HolderName.Resource]: ([options]) => [getOption(options, 'defaultValue')],
  [HolderName.RxResource]: ([options]) => [getOption(options, 'defaultValue')],
  [HolderName.HttpResource]: ([, options]) => [getOption(options, 'defaultValue')],
  [HolderName.InjectionToken]: ([, options]) => [getOption(options, 'factory')],
  [HolderName.BehaviorSubject]: ([initial]) => [initial],
  [HolderName.Of]: (given) => given,
};

/** `signal('tomato').asReadonly()` is the signal under it. */
function unwrapHolder(node: Written): Written {
  const call = unwrapType(node);
  const isView = isEnumValue(ReadOnlyMethod, getMemberName(call?.callee));
  return isView && isNodeType(call, NodeType.CallExpression) ? unwrapHolder(call?.callee?.object) : call;
}

function findCreation(node: Written): { name: HolderName; creation: AstNode } | undefined {
  const creation = unwrapHolder(node);
  if (!creation || !CREATIONS.has(creation.type)) return undefined;
  // `input.required({ … })` has options and no initial value
  const name = getIdentifierName(creation.callee) ?? getIdentifierName(creation.callee?.object);
  return isEnumValue(HolderName, name) ? { name: name as HolderName, creation } : undefined;
}

/** The values a holder is made with, or nothing for any other expression. */
export function readHolder(node: Written): AstNode[] | undefined {
  const { name, creation } = findCreation(node) ?? {};
  if (!name || !creation) return undefined;
  const isRequired = isNodeType(creation.callee, NodeType.MemberExpression);
  const given = creation.arguments ?? [];
  const values = isRequired ? [getOption(given[0], 'transform')] : READERS[name](given);
  return values.map(getGiven).filter((value) => value !== undefined);
}

/** `input('tomato', { alias: 'fillColor' })`: the name the template uses. */
export function getHolderAlias(node: Written): string | undefined {
  const given = findCreation(node)?.creation.arguments ?? [];
  return getLiteralString(getOption(given.at(-1), 'alias'));
}

/** The field or constant a function gives its value to, through the holder it is an argument of. */
export function findNamedOwner(written: Written): Written {
  let owner = written?.parent;
  // `linkedSignal({ computation: () => … })`
  const options = isNodeType(owner, NodeType.Property) ? owner?.parent : undefined;
  if (options && findCreation(options.parent)) owner = options.parent;

  while (owner && (findCreation(owner) || isEnumValue(ReadOnlyMethod, getMemberName(owner)))) {
    owner = owner.parent;
  }
  return owner;
}

/** `{ provide: BRAND_COLOR, useValue: 'tomato' }`: the token names the value. */
export function getProvidedName(property: Written): string | undefined {
  if (!property || !isEnumValue(ProviderKey, getPropertyName(property))) return undefined;
  const token = getOption(property.parent, 'provide');
  return getIdentifierName(token) ?? getMemberName(token) ?? getLiteralString(token);
}

/** `@Input('fillColor')` and `@Input({ alias: 'fillColor' })`, with what its `transform` gives back. */
export function readInputDecorator(field: AstNode): { alias?: string | undefined; value?: Written } {
  const call = field.decorators?.find(({ expression }) => getIdentifierName(expression?.callee) === 'Input');
  const [options] = call?.expression?.arguments ?? [];
  return {
    alias: getLiteralString(options) ?? getLiteralString(getOption(options, 'alias')),
    value: getGiven(getOption(options, 'transform')),
  };
}
