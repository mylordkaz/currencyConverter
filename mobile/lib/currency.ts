import { Currency } from '@/constants/type';

export function convertCurrency(
  amount: number,
  from: Currency,
  to: Currency
): number | null {
  if (!Number.isFinite(amount)) {
    return null;
  }
  if (!from || !to) {
    return null;
  }
  if (!Number.isFinite(from.rate) || !Number.isFinite(to.rate) || from.rate <= 0 || to.rate <= 0) {
    return null;
  }
  if (from.id === to.id) {
    return amount;
  }

  let convertedAmount: number;
  if (from.type === 'crypto' && to.type === 'fiat') {
    const amountInUsd = amount * from.rate;
    convertedAmount = amountInUsd * to.rate;
  } else if (from.type === 'fiat' && to.type === 'crypto') {
    const amountInUsd = amount / from.rate;
    convertedAmount = amountInUsd / to.rate;
  } else if (from.type === 'crypto' && to.type === 'crypto') {
    const amountInUsd = amount * from.rate;
    convertedAmount = amountInUsd / to.rate;
  } else {
    const amountInUsd = amount / from.rate;
    convertedAmount = amountInUsd * to.rate;
  }

  return Number.isFinite(convertedAmount) ? convertedAmount : null;
}

export function getDescriptionRate(
  currency: Currency,
  baseCurrency: Currency
): number | null {
  return convertCurrency(1, baseCurrency, currency);
}

/** Human-readable "1 BASE = X CURRENCY" line. */
export function getDescription(
  currency: Currency,
  baseCurrency: Currency
): string {
  const descriptionRate = getDescriptionRate(currency, baseCurrency);
  if (descriptionRate === null) {
    return `Rate unavailable for ${currency.code}`;
  }
  if (baseCurrency.id === currency.id) {
    return `1 ${currency.code} = 1 ${baseCurrency.code}`;
  }
  return `1 ${baseCurrency.code} = ${formatAmount(descriptionRate)} ${currency.code}`;
}

export function getFlagEmoji(code: string, override?: string): string {
  if (override) {
    return override;
  }
  const codePoints = code
    .slice(0, 2)
    .toUpperCase()
    .split('')
    .map((char) => 127397 + char.charCodeAt(0));
  return String.fromCodePoint(...codePoints);
}

function numberSymbols(locale?: string) {
  const formatter = new Intl.NumberFormat(locale);
  const digits = Array.from({ length: 10 }, (_, digit) => formatter.format(digit));
  const toAscii = (text: string) => {
    let value = text.replace(/[\u061c\u200e\u200f]/g, '');
    digits.forEach((digit, index) => { value = value.replaceAll(digit, String(index)); });
    return value;
  };
  const sample = toAscii(formatter.format(123456789));
  const integers = sample.match(/\d+/g) ?? [];
  return {
    decimal: toAscii(formatter.format(1.1)).replace(/\d/g, ''),
    group: sample.replace(/\d/g, '')[0] ?? ',',
    primary: integers.at(-1)?.length ?? 3,
    secondary: integers.at(-2)?.length ?? 3,
    digits,
  };
}

type NumberSymbols = ReturnType<typeof numberSymbols>;

function isGroupedInteger(integer: string, group: string, symbols: NumberSymbols): boolean {
  const groups = integer.split(group);
  return groups.length > 1
    && groups.every((part) => /^\d+$/.test(part))
    && groups[0].length >= 1 && groups[0].length <= symbols.secondary
    && groups.at(-1)!.length === symbols.primary
    && groups.slice(1, -1).every((part) => part.length === symbols.secondary);
}

/** A lone separator that is neither the locale decimal nor valid grouping: its meaning is only settled on blur. */
function isAmbiguousAmountInput(text: string, symbols: NumberSymbols): boolean {
  const value = text.trim().replace(/^[-−]/, "");
  const separators = [".", ","].filter((separator) => value.includes(separator));
  return separators.length === 1 && separators[0] !== symbols.decimal && !isGroupedInteger(value, separators[0], symbols);
}

function normalizeAmountInput(text: string, locale?: string): string | null {
  const symbols = numberSymbols(locale);
  const isGrouped = (integer: string, group: string) => isGroupedInteger(integer, group, symbols);
  let value = text.trim().replace(/[\u061c\u200e\u200f]/g, '').replace(/−/g, '-');
  symbols.digits.forEach((digit, index) => {
    value = value.replaceAll(digit, String(index));
  });
  if (/\s/.test(symbols.group)) value = value.replace(/[ \u00a0\u202f]/g, symbols.group);
  const negative = value.startsWith('-');
  if (negative) value = value.slice(1);

  let decimal = symbols.decimal;
  let group = symbols.group;
  if (value.includes('.') && value.includes(',')) {
    decimal = value.lastIndexOf('.') > value.lastIndexOf(',') ? '.' : ',';
    group = decimal === '.' ? ',' : '.';
  } else {
    const punctuation = ['.', ','].find((separator) => value.includes(separator));
    if (punctuation && punctuation !== decimal && !isGrouped(value, group)) {
      decimal = punctuation;
    }
  }

  const parts = value.split(decimal);
  if (parts.length > 2) return null;
  let integer = parts[0];
  const fraction = parts[1];
  if (group !== decimal && integer.includes(group)) {
    if (!isGrouped(integer, group)) return null;
    integer = integer.replaceAll(group, '');
  }
  if (!/^\d*$/.test(integer) || (fraction !== undefined && !/^\d*$/.test(fraction))) return null;
  if (!integer && !fraction && fraction === undefined) return null;
  integer = integer.replace(/^0+(?=\d)/, '') || '0';
  return `${negative ? '-' : ''}${integer}${fraction === undefined ? '' : `.${fraction}`}`;
}

export function formatAmountInput(text: string, locale?: string, useGrouping = true): string {
  if (!text.trim()) return '';
  const normalized = normalizeAmountInput(text, locale);
  if (normalized === null) return text;
  const negative = normalized.startsWith('-');
  const [integer, fraction] = normalized.replace(/^-/, '').split('.');
  const symbols = numberSymbols(locale);
  const groups = [integer.slice(-symbols.primary)];
  let remaining = integer.slice(0, -symbols.primary);
  while (remaining) {
    groups.unshift(remaining.slice(-symbols.secondary));
    remaining = remaining.slice(0, -symbols.secondary);
  }
  const grouped = useGrouping ? groups.join(symbols.group) : integer;
  const formatted = `${negative ? '-' : ''}${grouped}${fraction === undefined ? '' : `${symbols.decimal}${fraction}`}`;
  return formatted.replace(/\d/g, (digit) => symbols.digits[Number(digit)]);
}

/** Live edit of the grouped input: our own grouping is dropped before regrouping; an ambiguous separator stays verbatim until blur. */
export function formatAmountInputWhileTyping(previous: string, text: string, locale?: string): string {
  const symbols = numberSymbols(locale);
  const ownGrouping = previous.includes(symbols.group) && formatAmountInput(previous, locale) === previous;
  const value = ownGrouping ? text.replaceAll(symbols.group, "") : text;
  return isAmbiguousAmountInput(value, symbols) ? value : formatAmountInput(value, locale);
}

export function parseAmountInput(text: string, locale?: string): number {
  const normalized = normalizeAmountInput(text, locale);
  const value = normalized === null ? NaN : Number(normalized);
  return Number.isFinite(value) ? value : NaN;
}

export function formatAmount(value: number): string {
  if (!Number.isFinite(value)) {
    return '—';
  }
  if (value === 0) {
    return '0.00';
  }
  if (Math.abs(value) >= 1) {
    return new Intl.NumberFormat('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
      useGrouping: true,
    }).format(value);
  }
  return new Intl.NumberFormat('en-US', {
    maximumSignificantDigits: 4,
    useGrouping: false,
  }).format(value);
}

/** Input text to keep when the base switches from `from` to `to`: the converted amount, or the text unchanged if it cannot convert. */
export function carryAmountInput(amountText: string, from: Currency | undefined, to: Currency | undefined, locale?: string): string {
  if (!amountText.trim() || !from || !to) return amountText;
  const converted = convertCurrency(parseAmountInput(amountText, locale), from, to);
  if (converted === null) return amountText;
  // formatAmount rounds like the list rows; its en-US grouping is re-applied for the input locale.
  return formatAmountInput(formatAmount(converted).replaceAll(',', ''), locale);
}

/** The decimal key to show on an in-app keypad, in the device's number format. */
export function amountDecimalSeparator(locale?: string): string {
  return numberSymbols(locale).decimal;
}

export interface AmountSelection { start: number; end: number }
export interface AmountEdit { text: string; caret: number }

function replaceAmountRange(amount: string, start: number, end: number, insert: string, locale?: string): AmountEdit {
  const raw = amount.slice(0, start) + insert + amount.slice(end);
  const rawCaret = start + insert.length;
  const text = formatAmountInputWhileTyping(amount, raw, locale);
  if (text === raw) return { text, caret: rawCaret };
  // Formatting moves separators and adds or drops a leading 0, so the caret is re-placed by its count
  // of other characters, shifted by however many the formatter added at the front.
  const { group } = numberSymbols(locale);
  const content = (part: string) => [...part].filter((char) => char !== group && !/\s/.test(char)).length;
  const wanted = Math.max(0, content(raw.slice(0, rawCaret)) + content(text) - content(raw));
  let caret = 0;
  let seen = 0;
  while (caret < text.length && seen < wanted) {
    if (content(text[caret])) seen += 1;
    caret += 1;
  }
  return { text, caret };
}

function clampSelection(amount: string, selection: AmountSelection | null): AmountSelection {
  if (!selection) return { start: amount.length, end: amount.length };
  const start = Math.max(0, Math.min(selection.start, amount.length));
  const end = Math.max(start, Math.min(selection.end, amount.length));
  return { start, end };
}

/** Keypad insert at the selection (replacing it); a null selection means the end of the text. */
export function insertAmountInput(amount: string, selection: AmountSelection | null, key: string, locale?: string): AmountEdit {
  const { start, end } = clampSelection(amount, selection);
  return replaceAmountRange(amount, start, end, key, locale);
}

/** Keypad delete: removes the selection, or the character before the caret, skipping over a group separator. */
export function eraseAmountInput(amount: string, selection: AmountSelection | null, locale?: string): AmountEdit {
  const { start, end } = clampSelection(amount, selection);
  if (start !== end) return replaceAmountRange(amount, start, end, '', locale);
  if (start === 0) return { text: amount, caret: 0 };
  const { group } = numberSymbols(locale);
  const from = start > 1 && amount[start - 1] === group ? start - 2 : start - 1;
  return replaceAmountRange(amount, from, start, '', locale);
}
