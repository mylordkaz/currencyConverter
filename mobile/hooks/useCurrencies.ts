import axios from 'axios';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { Currency } from '@/constants/type';
import { getFlagEmoji } from '@/lib/currency';
import { currencyCodes, currencyInfo } from '@/service/currencyInfo';

const REQUEST_TIMEOUT = 15_000;

interface SourceState {
  currencies: Currency[];
  isLoading: boolean;
  error: string | null;
  updatedAt: string | null;
}

const initialState: SourceState = {
  currencies: [],
  isLoading: true,
  error: null,
  updatedAt: null,
};

const joinUrl = (base: string, path: string) =>
  `${base.replace(/\/+$/, '')}/${path.replace(/^\/+/, '')}`;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null;

const isPositiveRate = (rate: unknown): rate is number =>
  typeof rate === 'number' && Number.isFinite(rate) && rate > 0;

async function fetchFiat(base: string, signal: AbortSignal) {
  const { data } = await axios.get<unknown>(joinUrl(base, 'api/fiat?base=USD'), {
    timeout: REQUEST_TIMEOUT,
    signal,
  });
  if (!isRecord(data) || data.base !== 'USD' || !isRecord(data.rates)) {
    throw new Error('Invalid fiat response');
  }
  const rates = data.rates;
  const currencies: Currency[] = currencyCodes.flatMap((code) => {
    const rate = rates[code];
    return isPositiveRate(rate) ? [{
      id: `fiat-${code}`,
      code,
      name: currencyInfo[code].name,
      flag: getFlagEmoji(code, currencyInfo[code].flag),
      rate,
      symbol: currencyInfo[code].symbol,
      type: 'fiat' as const,
    }] : [];
  });
  if (!currencies.length) throw new Error('No fiat rates available');
  return {
    currencies,
    updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : null,
  };
}

async function fetchCrypto(base: string, signal: AbortSignal) {
  const { data } = await axios.get<unknown>(joinUrl(base, 'api/crypto'), {
    timeout: REQUEST_TIMEOUT,
    signal,
  });
  if (!Array.isArray(data)) throw new Error('Invalid crypto response');
  const seen = new Set<string>();
  const currencies: Currency[] = data.flatMap((item: unknown) => {
    if (!isRecord(item)
      || typeof item.id !== 'string' || !item.id
      || typeof item.symbol !== 'string' || !/^[A-Z0-9]{2,20}$/.test(item.symbol)
      || typeof item.name !== 'string'
      || typeof item.iconUrl !== 'string'
      || !isPositiveRate(item.price)
      || seen.has(item.symbol)) return [];
    seen.add(item.symbol);
    return [{
      id: `crypto-${item.id}`,
      code: item.symbol,
      name: item.name,
      flag: item.iconUrl,
      rate: item.price,
      symbol: item.symbol,
      type: 'crypto' as const,
    }];
  });
  if (!currencies.length) throw new Error('No crypto rates available');
  return { currencies, updatedAt: null };
}

const useCurrencies = () => {
  const [fiat, setFiat] = useState(initialState);
  const [crypto, setCrypto] = useState(initialState);
  const request = useRef<AbortController | null>(null);

  const refresh = useCallback(async () => {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const apiUrl = process.env.EXPO_PUBLIC_API_URL;
    if (!apiUrl) {
      const error = 'Rates are unavailable. Please try again later.';
      setFiat((state) => ({ ...state, isLoading: false, error }));
      setCrypto((state) => ({ ...state, isLoading: false, error }));
      return;
    }

    const load = async (
      fetchSource: typeof fetchFiat,
      setSource: React.Dispatch<React.SetStateAction<SourceState>>,
      name: string
    ) => {
      setSource((state) => ({ ...state, isLoading: true, error: null }));
      try {
        const result = await fetchSource(apiUrl, controller.signal);
        if (!controller.signal.aborted) {
          setSource({ ...result, isLoading: false, error: null });
        }
      } catch {
        if (!controller.signal.aborted) {
          setSource((state) => ({
            ...state,
            isLoading: false,
            error: `Could not update ${name} rates.`,
          }));
        }
      }
    };

    await Promise.all([
      load(fetchFiat, setFiat, 'fiat'),
      load(fetchCrypto, setCrypto, 'crypto'),
    ]);
  }, []);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (!cancelled) void refresh();
    });
    let previousState = AppState.currentState;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active' && previousState !== 'active') void refresh();
      previousState = state;
    });
    return () => {
      cancelled = true;
      subscription.remove();
      request.current?.abort();
    };
  }, [refresh]);

  return {
    cryptoCurrencies: crypto.currencies,
    fiatCurrencies: fiat.currencies,
    isLoading: fiat.isLoading || crypto.isLoading,
    fiatIsLoading: fiat.isLoading,
    cryptoIsLoading: crypto.isLoading,
    fiatError: fiat.error,
    cryptoError: crypto.error,
    updatedAt: fiat.updatedAt,
    refresh,
  };
};

export default useCurrencies;
