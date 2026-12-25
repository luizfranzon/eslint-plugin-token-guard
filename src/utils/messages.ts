/** Rules render their own text, so custom messages keep the same message ids. */
export function toRuleMessages(messages: Record<string, string>): Record<string, string> {
  const ids = Object.keys(messages);
  const entries = ids.map((id) => [id, '{{text}}'] as const);
  return Object.fromEntries(entries);
}
