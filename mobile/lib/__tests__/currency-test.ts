import { describe, it, expect, jest } from '@jest/globals';
import { Currency } from '@/constants/type';
import {
  convertCurrency,
  getDescriptionRate,
  getDescription,
  getFlagEmoji,
  formatAmount,
  formatAmountInput,
  formatAmountInputWhileTyping,
  parseAmountInput,
  carryAmountInput,
  insertAmountInput,
  eraseAmountInput,
} from '@/lib/currency';

// Realistic rates. Fiat rate = units per 1 USD; crypto rate = USD price of 1 unit.
const USD: Currency = { id: 'fiat-USD', code: 'USD', flag: '🇺🇸', rate: 1, name: 'US Dollar', symbol: '$', type: 'fiat' };
const EUR: Currency = { id: 'fiat-EUR', code: 'EUR', flag: '🇪🇺', rate: 0.92, name: 'Euro', symbol: '€', type: 'fiat' };
const JPY: Currency = { id: 'fiat-JPY', code: 'JPY', flag: '🇯🇵', rate: 150, name: 'Japanese Yen', symbol: '¥', type: 'fiat' };
const BTC: Currency = { id: 'crypto-1', code: 'BTC', flag: 'btc.png', rate: 60000, name: 'Bitcoin', symbol: 'BTC', type: 'crypto' };
const ETH: Currency = { id: 'crypto-1027', code: 'ETH', flag: 'eth.png', rate: 3000, name: 'Ethereum', symbol: 'ETH', type: 'crypto' };

/** Relative-tolerance float equality. */
function expectClose(actual: number, expected: number, rel = 1e-9): void {
  expect(Math.abs(actual - expected)).toBeLessThanOrEqual(rel * Math.max(1, Math.abs(expected)));
}

describe('convertCurrency', () => {
  it('fiat -> fiat (JPY -> EUR via USD-based rates)', () => {
    // 1500 JPY / 150 = 10 USD; 10 * 0.92 = 9.2 EUR
    expect(convertCurrency(1500, JPY, EUR)).toBeCloseTo(9.2, 6);
  });

  it('fiat -> crypto (USD -> BTC)', () => {
    // 60000 USD / 60000 = 1 BTC
    expect(convertCurrency(60000, USD, BTC)).toBeCloseTo(1, 6);
  });

  it('crypto -> fiat (BTC -> USD / EUR)', () => {
    // 2 BTC * 60000 = 120000 USD
    expect(convertCurrency(2, BTC, USD)).toBeCloseTo(120000, 6);
    // 1 BTC * 60000 * 0.92 = 55200 EUR
    expect(convertCurrency(1, BTC, EUR)).toBeCloseTo(55200, 3);
  });

  it('crypto -> crypto (BTC -> ETH)', () => {
    // 1 BTC * 60000 / 3000 = 20 ETH
    expect(convertCurrency(1, BTC, ETH)).toBeCloseTo(20, 6);
  });

  it('preserves precision on tiny values (1 JPY -> BTC is not zero)', () => {
    const value = convertCurrency(1, JPY, BTC);
    expect(value).not.toBeNull();
    expect(value as number).toBeGreaterThan(0);
    // 1 / (150 * 60000) ~= 1.1111e-7
    expectClose(value as number, 1 / (150 * 60000));
  });

  it('identity (same code) returns the amount unchanged', () => {
    expect(convertCurrency(123.45, BTC, BTC)).toBe(123.45);
    expect(convertCurrency(50, USD, USD)).toBe(50);
  });

  it('NaN / non-finite amount -> null', () => {
    expect(convertCurrency(NaN, USD, EUR)).toBeNull();
    expect(convertCurrency(parseFloat(''), USD, EUR)).toBeNull();
    expect(convertCurrency(Infinity, USD, EUR)).toBeNull();
  });

  it('zero / negative rate -> null', () => {
    const zeroCrypto: Currency = { ...BTC, rate: 0 };
    const negFiat: Currency = { ...EUR, rate: -1 };
    expect(convertCurrency(100, USD, zeroCrypto)).toBeNull();
    expect(convertCurrency(100, zeroCrypto, USD)).toBeNull();
    expect(convertCurrency(100, negFiat, USD)).toBeNull();
  });

  it.each([NaN, Infinity, -Infinity])('rejects non-finite rates (%s)', (rate) => {
    expect(convertCurrency(100, { ...USD, rate }, EUR)).toBeNull();
    expect(convertCurrency(100, USD, { ...EUR, rate })).toBeNull();
    expect(getDescriptionRate({ ...EUR, rate }, USD)).toBeNull();
    expect(getDescription({ ...USD, rate }, { ...USD, rate })).toBe('Rate unavailable for USD');
  });

  it('rejects overflowing conversion results', () => {
    expect(convertCurrency(Number.MAX_VALUE, USD, JPY)).toBeNull();
  });

  it('does not treat a shared ticker as the same asset', () => {
    expect(convertCurrency(100, USD, { ...BTC, code: 'USD' })).toBeCloseTo(100 / BTC.rate);
  });
});

describe('getDescriptionRate consistency with convertCurrency', () => {
  const pairs: [Currency, Currency, string][] = [
    [USD, EUR, 'fiat base / fiat currency'],
    [USD, BTC, 'fiat base / crypto currency'],
    [JPY, BTC, 'fiat base / crypto currency (tiny)'],
    [BTC, USD, 'crypto base / fiat currency'],
    [BTC, ETH, 'crypto base / crypto currency'],
  ];

  for (const [base, currency, label] of pairs) {
    it(`getDescriptionRate(c, base) === convertCurrency(1, base, c) [${label}]`, () => {
      const rate = getDescriptionRate(currency, base);
      const conv = convertCurrency(1, base, currency);
      expect(rate).not.toBeNull();
      expect(conv).not.toBeNull();
      expectClose(rate as number, conv as number);
    });
  }

  it('returns null for non-positive rates', () => {
    const zero: Currency = { ...BTC, rate: 0 };
    expect(getDescriptionRate(zero, USD)).toBeNull();
    expect(getDescriptionRate(USD, zero)).toBeNull();
  });
});

describe('getDescription', () => {
  it('shows 1:1 for identical codes', () => {
    expect(getDescription(USD, USD)).toBe('1 USD = 1 USD');
  });

  it('formats the cross rate', () => {
    // 1 USD = 0.92 EUR
    expect(getDescription(EUR, USD)).toBe('1 USD = 0.92 EUR');
  });
});

describe('formatAmount', () => {
  it('rounds values >= 1 to 2 decimals with grouped thousands', () => {
    expect(formatAmount(1234.567)).toBe('1,234.57');
    expect(formatAmount(5)).toBe('5.00');
    expect(formatAmount(3136263.54)).toBe('3,136,263.54');
  });

  it('keeps 4 significant digits for values < 1 (never "0.0000")', () => {
    const out = formatAmount(0.00000011);
    expect(out).toBe('0.00000011');
    expect(out).not.toBe('0.0000');
    expect(out).toMatch(/[1-9]/);
  });

  it('formats 0 as "0.00"', () => {
    expect(formatAmount(0)).toBe('0.00');
  });

  it('marks non-finite amounts as unavailable', () => {
    expect(formatAmount(NaN)).toBe('—');
    expect(formatAmount(Infinity)).toBe('—');
  });
});

describe('formatAmountInput', () => {
  it('groups thousands as digits are typed', () => {
    expect(formatAmountInput('1000')).toBe('1,000');
    expect(formatAmountInput('10000')).toBe('10,000');
    expect(formatAmountInput('3136263')).toBe('3,136,263');
  });

  it('preserves valid pasted grouping', () => {
    expect(formatAmountInput('1,000', 'en-US')).toBe('1,000');
    expect(formatAmountInput('1,234,567', 'en-US')).toBe('1,234,567');
  });

  it('keeps typed decimals verbatim, without grouping or padding', () => {
    expect(formatAmountInput('1234.5')).toBe('1,234.5');
    expect(formatAmountInput('1234.')).toBe('1,234.');
    expect(formatAmountInput('10000.123456')).toBe('10,000.123456');
  });

  it('normalizes a leading decimal point to "0."', () => {
    expect(formatAmountInput('.5')).toBe('0.5');
  });

  it('preserves malformed text for validation instead of changing its value', () => {
    expect(formatAmountInput('1.2.3')).toBe('1.2.3');
    expect(formatAmountInput('007')).toBe('7');
    expect(formatAmountInput('12ab')).toBe('12ab');
  });

  it('keeps empty input empty', () => {
    expect(formatAmountInput('')).toBe('');
    expect(formatAmountInput('abc')).toBe('abc');
  });

  it.each([
    ['1,5', 'en-US', '1.5', 1.5],
    ['1.234,56', 'en-US', '1,234.56', 1234.56],
    ['1.234,56', 'de-DE', '1.234,56', 1234.56],
    ['1,234.56', 'de-DE', '1.234,56', 1234.56],
    ['1\u202f234,56', 'fr-FR', '1\u202f234,56', 1234.56],
    ['123456789.5', 'hi-IN', '12,34,56,789.5', 123456789.5],
    ['١٬٢٣٤٫٥٦', 'ar-EG', '١٬٢٣٤٫٥٦', 1234.56],
    ['-1234.50', 'en-US', '-1,234.50', -1234.5],
    ['0,00000011', 'de-DE', '0,00000011', 0.00000011],
  ])('preserves the value of %s in %s', (text, locale, formatted, value) => {
    expect(formatAmountInput(text, locale)).toBe(formatted);
    expect(parseAmountInput(text, locale)).toBe(value);
    expect(parseAmountInput(formatted, locale)).toBe(value);
  });

  it('removes grouping for editing without dropping decimal places', () => {
    expect(formatAmountInput('1,234.50', 'en-US', false)).toBe('1234.50');
    expect(formatAmountInput('1.234,50', 'de-DE', false)).toBe('1234,50');
  });

  it('preserves integers beyond floating-point precision while formatting', () => {
    expect(formatAmountInput('9007199254740993', 'en-US')).toBe('9,007,199,254,740,993');
  });

  it('works without the iOS-unsupported formatToParts API', () => {
    const unsupported = jest.spyOn(Intl.NumberFormat.prototype, 'formatToParts').mockImplementation(() => {
      throw new Error('Unsupported on iOS');
    });
    try {
      expect(formatAmountInput('1234,50', 'de-DE')).toBe('1.234,50');
      expect(parseAmountInput('1.234,50', 'de-DE')).toBe(1234.5);
    } finally {
      unsupported.mockRestore();
    }
  });
});

describe('formatAmountInputWhileTyping', () => {
  it('regroups as digits are added to or removed from a grouped value', () => {
    expect(formatAmountInputWhileTyping('100', '1000', 'en-US')).toBe('1,000');
    expect(formatAmountInputWhileTyping('1,000', '1,0000', 'en-US')).toBe('10,000');
    expect(formatAmountInputWhileTyping('10,000', '10,000.', 'en-US')).toBe('10,000.');
    expect(formatAmountInputWhileTyping('10,000.', '10,000.5', 'en-US')).toBe('10,000.5');
    expect(formatAmountInputWhileTyping('10,000', '10,00', 'en-US')).toBe('1,000');
    expect(formatAmountInputWhileTyping('1.000', '1.0000', 'de-DE')).toBe('10.000');
    expect(formatAmountInputWhileTyping('10.000', '10.000,', 'de-DE')).toBe('10.000,');
    expect(formatAmountInputWhileTyping('10.000,', '10.000,5', 'de-DE')).toBe('10.000,5');
  });

  it('leaves an ambiguous separator verbatim until blur', () => {
    expect(formatAmountInputWhileTyping('1', '1,5', 'en-US')).toBe('1,5');
    expect(formatAmountInputWhileTyping('1,5', '1,50', 'en-US')).toBe('1,50');
    expect(formatAmountInputWhileTyping('1', '1.5', 'de-DE')).toBe('1.5');
  });

  it('accepts pasted grouped values', () => {
    expect(formatAmountInputWhileTyping('', '1,234,567', 'en-US')).toBe('1,234,567');
    expect(formatAmountInputWhileTyping('', '1.234,56', 'de-DE')).toBe('1.234,56');
  });
});

describe('parseAmountInput', () => {
  it('parses grouped values back to numbers', () => {
    expect(parseAmountInput('10,000')).toBe(10000);
    expect(parseAmountInput('1,234.5')).toBe(1234.5);
    expect(parseAmountInput('0.5')).toBe(0.5);
  });

  it('round-trips through formatAmountInput', () => {
    expect(parseAmountInput(formatAmountInput('3136263.54'))).toBe(3136263.54);
  });

  it('returns NaN for empty input', () => {
    expect(parseAmountInput('')).toBeNaN();
  });

  it.each(['abc', '12ab', '1.2.3', '1,234,5', '-', '1e3', 'Infinity', '9'.repeat(400)])(
    'rejects malformed or overflowing input: %s',
    (text) => expect(parseAmountInput(text, 'en-US')).toBeNaN()
  );
});

describe('getFlagEmoji', () => {
  it('derives a flag from an ISO-country code', () => {
    expect(getFlagEmoji('USD')).toBe('🇺🇸');
    expect(getFlagEmoji('EUR')).toBe('🇪🇺');
  });

  it('uses the explicit override for non-country codes', () => {
    expect(getFlagEmoji('XOF', '🌍')).toBe('🌍');
  });
});

describe('carryAmountInput', () => {
  it('carries the converted amount, rounded like the list rows', () => {
    expect(carryAmountInput('100', USD, EUR, 'en-US')).toBe('92.00');
    expect(carryAmountInput('1,000', USD, JPY, 'en-US')).toBe('150,000.00');
    expect(carryAmountInput('30000', USD, BTC, 'en-US')).toBe('0.5');
  });

  it('regroups for the input locale', () => {
    expect(carryAmountInput('1.000', USD, JPY, 'de-DE')).toBe('150.000,00');
  });

  it('leaves the text alone when there is nothing to convert', () => {
    expect(carryAmountInput('', USD, EUR, 'en-US')).toBe('');
    expect(carryAmountInput('abc', USD, EUR, 'en-US')).toBe('abc');
    expect(carryAmountInput('100', USD, undefined, 'en-US')).toBe('100');
    expect(carryAmountInput('100', USD, { ...EUR, rate: 0 }, 'en-US')).toBe('100');
  });
});

describe('insertAmountInput / eraseAmountInput', () => {
  it('appends when there is no selection', () => {
    expect(insertAmountInput('1,000', null, '0', 'en-US')).toEqual({ text: '10,000', caret: 6 });
    expect(eraseAmountInput('10,000', null, 'en-US')).toEqual({ text: '1,000', caret: 5 });
  });

  it('inserts at the caret and keeps the caret after the typed digit through regrouping', () => {
    // "1,|000" + 5 → "15,000", caret after the 5.
    expect(insertAmountInput('1,000', { start: 2, end: 2 }, '5', 'en-US')).toEqual({ text: '15,000', caret: 2 });
    // "|1,000" + 2 → "21,000"
    expect(insertAmountInput('1,000', { start: 0, end: 0 }, '2', 'en-US')).toEqual({ text: '21,000', caret: 1 });
    // "1,000.|5" + "." is malformed: grouping drops for validation, caret stays after the second dot.
    expect(insertAmountInput('1,000.5', { start: 6, end: 6 }, '.', 'en-US')).toEqual({ text: '1000..5', caret: 6 });
  });

  it('keeps the caret after a decimal typed first, so the next digit is a fraction', () => {
    expect(insertAmountInput('', null, '.', 'en-US')).toEqual({ text: '0.', caret: 2 });
    expect(insertAmountInput('0.', { start: 2, end: 2 }, '5', 'en-US')).toEqual({ text: '0.5', caret: 3 });
  });

  it('replaces a selection', () => {
    // "1,[000].5" + 9 → "19.5"
    expect(insertAmountInput('1,000.5', { start: 2, end: 5 }, '9', 'en-US')).toEqual({ text: '19.5', caret: 2 });
    expect(eraseAmountInput('1,000.5', { start: 2, end: 5 }, 'en-US')).toEqual({ text: '1.5', caret: 1 });
  });

  it('deletes the digit before the caret, skipping a group separator', () => {
    // "12,|345" deletes the 2 as well as the comma → "1,345", caret after the 1.
    expect(eraseAmountInput('12,345', { start: 3, end: 3 }, 'en-US')).toEqual({ text: '1,345', caret: 1 });
    expect(eraseAmountInput('12,345', { start: 0, end: 0 }, 'en-US')).toEqual({ text: '12,345', caret: 0 });
  });

  it('clamps a stale selection to the text', () => {
    expect(insertAmountInput('12', { start: 9, end: 9 }, '3', 'en-US')).toEqual({ text: '123', caret: 3 });
  });
});
