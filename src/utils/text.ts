const SHORT_HEX = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/;
const REGEXP_SYMBOLS = /[.*+?^${}()|[\]\\]/g;

/** Makes `#FFF`, `#ffffff` and ` #fff ` compare equal. */
export function normalizeValue(value: string): string {
  const trimmed = value.trim();
  const lower = trimmed.toLowerCase();
  return lower.replace(SHORT_HEX, '#$1$1$2$2$3$3');
}

export function stripQuotes(value: string): string {
  return value.trim().replace(/^["']|["']$/g, '');
}

export function decodeBase64(value: string): string | undefined {
  try {
    return atob(value);
  } catch {
    return undefined;
  }
}

export function decodeUri(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

export function escapeRegExp(text: string): string {
  return text.replace(REGEXP_SYMBOLS, '\\$&');
}

export function fillTemplate(template: string, data: Record<string, string>): string {
  return template.replace(/\{\{(\w+)\}\}/g, (placeholder, key: string) => data[key] ?? placeholder);
}
