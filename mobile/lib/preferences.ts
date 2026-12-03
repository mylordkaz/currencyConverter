const isCurrencyCode = (value: unknown): value is string =>
  typeof value === 'string' && /^[A-Z0-9]{2,20}$/.test(value);

export function parseSavedCurrencies(value: string | null): string[] {
  if (value === null) return ['USD'];
  try {
    const parsed: unknown = JSON.parse(value);
    if (!Array.isArray(parsed)) return ['USD'];
    return [...new Set(parsed.filter(isCurrencyCode))];
  } catch {
    return ['USD'];
  }
}

export function parseSavedBase(value: string | null): string {
  return isCurrencyCode(value) ? value : 'USD';
}
