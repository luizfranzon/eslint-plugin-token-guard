import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { INLINE_STYLE_MESSAGES, LITERAL_VALUE_MESSAGES } from '../../src/constants/messages.js';
import plugin, { MessageId, RuleId, RuleName } from '../../src/index.js';

const packageFile = new URL('../../package.json', import.meta.url);
const manifest = JSON.parse(readFileSync(packageFile, 'utf8')) as { name: string; version: string };

describe('plugin', () => {
  it('matches the name and version in package.json', () => {
    expect(plugin.meta).toMatchObject({ name: manifest.name, version: manifest.version });
  });

  it('turns every rule on in the recommended config', () => {
    const [config] = plugin.configs.recommended;
    const ids = Object.values(RuleName).map((name) => `token-guard/${name}`);
    expect(Object.keys(config?.rules ?? {}).toSorted()).toEqual(ids.toSorted());
    expect(Object.values(RuleId).toSorted()).toEqual(ids.toSorted());
  });

  it('has a message for every message id, each saying why and how to fix it', () => {
    const messages = { ...LITERAL_VALUE_MESSAGES, ...INLINE_STYLE_MESSAGES };
    expect(Object.keys(messages).toSorted()).toEqual(Object.values(MessageId).toSorted());
    for (const message of Object.values(messages)) {
      expect(message).toMatch(/Why: .+Fix: .+\{\{tokensFiles\}\}/);
    }
  });
});
