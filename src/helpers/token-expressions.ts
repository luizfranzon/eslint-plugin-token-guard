import { ALPHA_STEP } from '../constants/defaults.js';
import {
  EXPRESSION_SYMBOLS,
  MATH_EXPRESSION,
  MATH_FUNCTION,
  TOKEN_CHANNELS,
  TOKEN_USE,
  WHOLE_NUMBER,
} from '../constants/patterns.js';

interface ExpressionOptions {
  /** Accepts whole multiples too, as in `calc(var(--space-4) * 2)`. */
  multiples?: boolean;
}

/** `calc(var(--a) * var(--b))`: a sum of tokens decides nothing by itself. A fallback is not accepted. */
export function isTokenExpression(text: string, { multiples = false }: ExpressionOptions = {}): boolean {
  if (!MATH_EXPRESSION.test(text)) return false;

  const withoutTokens = text.replace(TOKEN_USE, ' ');
  if (withoutTokens === text) return false;
  const withoutFunctions = withoutTokens.replace(MATH_FUNCTION, '(');
  const rest = multiples ? withoutFunctions.replace(WHOLE_NUMBER, ' ') : withoutFunctions;
  return EXPRESSION_SYMBOLS.test(rest);
}

/** The same rule as `color-mix()`: a transparency in round steps is not a shade of its own. */
function isRoundAlpha(alpha: string | undefined): boolean {
  if (alpha === undefined || alpha.startsWith('var(')) return true;
  const amount = Number.parseFloat(alpha);
  const percentage = alpha.endsWith('%') ? amount : amount * 100;
  return Number(percentage.toFixed(3)) % ALPHA_STEP === 0;
}

/** Removes `hsl(var(--primary) / 50%)`: a colour whose channels live in a token. */
export function stripTokenColors(text: string): string {
  if (!text.includes('--')) return text;
  return text.replace(TOKEN_CHANNELS, (color: string, alpha: string | undefined) =>
    isRoundAlpha(alpha) ? ' ' : color,
  );
}
