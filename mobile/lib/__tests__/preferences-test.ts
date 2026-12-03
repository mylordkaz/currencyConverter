import { describe, expect, it } from '@jest/globals';
import { parseSavedBase, parseSavedCurrencies } from '@/lib/preferences';

describe('saved currency preferences', () => {
  it.each([null, 'null', '{}', '"USD"', '42', 'not JSON'])('uses defaults for invalid lists: %s', (value) => {
    expect(parseSavedCurrencies(value)).toEqual(['USD']);
  });

  it('removes duplicate and malformed entries while preserving order', () => {
    expect(parseSavedCurrencies('["EUR",null,42,{},"BTC","EUR","","usd","1INCH"]'))
      .toEqual(['EUR', 'BTC', '1INCH']);
  });

  it('preserves an intentionally empty list', () => {
    expect(parseSavedCurrencies('[]')).toEqual([]);
  });

  it.each([null, '', 'null', 'usd', '{}', ' USD ', 'X'.repeat(30)])('rejects an invalid base: %s', (value) => {
    expect(parseSavedBase(value)).toBe('USD');
  });

  it('preserves a valid crypto base', () => {
    expect(parseSavedBase('1INCH')).toBe('1INCH');
  });
});
