import type { Rule } from 'eslint';
import { Category, MessageId } from './enums.js';

type Schema = Extract<NonNullable<Rule.RuleMetaData['schema']>, unknown[]>[number];

const text: Schema = { type: 'string' };
const flag: Schema = { type: 'boolean' };
const textList: Schema = { type: 'array', items: text, uniqueItems: true };

function objectOf(keys: string[], value: Schema): Schema {
  const entries = keys.map((key) => [key, value] as const);
  const properties = Object.fromEntries(entries);
  return { type: 'object', properties, additionalProperties: false };
}

const categories = Object.values(Category);
const messageIds = Object.values(MessageId);
const messages = objectOf(messageIds, text);

export const LITERAL_VALUE_SCHEMA: Schema[] = [
  {
    type: 'object',
    additionalProperties: false,
    properties: {
      check: objectOf(categories, flag),
      units: textList,
      allowValues: textList,
      ignoreAttributes: textList,
      colorProps: textList,
      messages,
    },
  },
];

export const ADVICE_SCHEMA: Schema[] = [
  { type: 'object', additionalProperties: false, properties: { messages } },
];

export const INLINE_STYLE_SCHEMA: Schema[] = [
  {
    type: 'object',
    additionalProperties: false,
    properties: { allowCssVariables: flag, messages },
  },
];
