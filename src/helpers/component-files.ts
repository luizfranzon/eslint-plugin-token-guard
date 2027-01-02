import type { Rule } from 'eslint';
import { existsSync } from 'node:fs';
import { COMPONENT_FILE, COMPONENT_LANGUAGES } from '../constants/angular.js';

/**
 * The other files of an Angular component: `card.html` and `card.ts` for `card.scss`. An inline
 * template is linted under a name of its own, so the file it was written in counts for it.
 */
export function findComponentFiles(context: Rule.RuleContext): string[] {
  const { physicalFilename } = context;
  if (!COMPONENT_FILE.test(physicalFilename)) return [];
  const name = physicalFilename.replace(COMPONENT_FILE, '');
  const files = COMPONENT_LANGUAGES.map((language) => `${name}.${language}`);
  return files.filter((file) => existsSync(file));
}
