export function isEnumValue(enumeration: Record<string, string>, value: string | undefined): boolean {
  if (value === undefined) return false;
  const values = Object.values(enumeration);
  return values.includes(value);
}
