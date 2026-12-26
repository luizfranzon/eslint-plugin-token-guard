const VALUES = new WeakMap<Record<string, string>, ReadonlySet<string>>();

function getValues(enumeration: Record<string, string>): ReadonlySet<string> {
  const known = VALUES.get(enumeration);
  if (known) return known;
  const values = new Set(Object.values(enumeration));
  VALUES.set(enumeration, values);
  return values;
}

export function isEnumValue(enumeration: Record<string, string>, value: string | undefined): boolean {
  return value !== undefined && getValues(enumeration).has(value);
}
