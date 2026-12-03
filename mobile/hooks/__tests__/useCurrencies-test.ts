import { afterAll, afterEach, beforeEach, expect, it, jest } from '@jest/globals';
import axios from 'axios';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import { AppState, AppStateStatus } from 'react-native';
import useCurrencies from '@/hooks/useCurrencies';

jest.mock('axios', () => ({ __esModule: true, default: { get: jest.fn() } }));

const get = axios.get as jest.Mock<(url: string, config: { timeout: number; signal: AbortSignal }) => Promise<{ data: unknown }>>;
const fiat = { base: 'USD', updatedAt: '2026-11-07', rates: { USD: 1, EUR: 0.92 } };
const crypto = [{ id: 'btc', symbol: 'BTC', name: 'Bitcoin', price: 60000, iconUrl: 'https://example.com/btc.png' }];
const originalApiUrl = process.env.EXPO_PUBLIC_API_URL;
let onAppStateChange: (state: AppStateStatus) => void;
const removeListener = jest.fn();

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  process.env.EXPO_PUBLIC_API_URL = 'https://example.com/';
  get.mockReset().mockImplementation(async (url: string) => ({ data: url.includes('api/fiat') ? fiat : crypto }));
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, handler) => {
    onAppStateChange = handler;
    return { remove: removeListener };
  });
  removeListener.mockClear();
});

afterEach(() => { jest.restoreAllMocks(); });
afterAll(() => {
  if (originalApiUrl === undefined) delete process.env.EXPO_PUBLIC_API_URL;
  else process.env.EXPO_PUBLIC_API_URL = originalApiUrl;
});

it('publishes fiat results while crypto is still pending', async () => {
  const pending = deferred<{ data: typeof crypto }>();
  get.mockImplementation((url: string) => url.includes('api/fiat') ? Promise.resolve({ data: fiat }) : pending.promise);
  const { result } = await renderHook(useCurrencies);
  await waitFor(() => expect(result.current.fiatCurrencies).toHaveLength(2));
  expect(result.current.fiatIsLoading).toBe(false);
  expect(result.current.cryptoIsLoading).toBe(true);
  expect(result.current.updatedAt).toBe('2026-11-07');
  await act(async () => pending.resolve({ data: crypto }));
  expect(result.current.isLoading).toBe(false);
});

it('recovers from failure on retry without restarting', async () => {
  get.mockRejectedValue(new Error('Offline'));
  const { result } = await renderHook(useCurrencies);
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current.fiatError).toBeTruthy();
  get.mockImplementation(async (url: string) => ({ data: url.includes('api/fiat') ? fiat : crypto }));
  await act(async () => { await result.current.refresh(); });
  expect(result.current.fiatError).toBeNull();
  expect(result.current.cryptoError).toBeNull();
  expect(result.current.fiatCurrencies).toHaveLength(2);
  expect(result.current.cryptoCurrencies).toHaveLength(1);
});

it('refreshes when returning to the foreground', async () => {
  const { result } = await renderHook(useCurrencies);
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  await act(async () => onAppStateChange('background'));
  expect(get).toHaveBeenCalledTimes(2);
  await act(async () => onAppStateChange('active'));
  expect(get).toHaveBeenCalledTimes(4);
  await act(async () => onAppStateChange('active'));
  expect(get).toHaveBeenCalledTimes(4);
});

it('keeps previous results when a refresh times out', async () => {
  const { result } = await renderHook(useCurrencies);
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  get.mockRejectedValue(new Error('timeout'));
  await act(async () => { await result.current.refresh(); });
  expect(result.current.fiatCurrencies).toHaveLength(2);
  expect(result.current.cryptoCurrencies).toHaveLength(1);
  expect(result.current.isLoading).toBe(false);
  expect(result.current.fiatError).toBeTruthy();
  expect(get).toHaveBeenCalledWith(expect.any(String), expect.objectContaining({ timeout: 15000, signal: expect.anything() }));
});

it('ignores outdated responses after a newer refresh', async () => {
  const firstFiat = deferred<{ data: typeof fiat }>();
  const firstCrypto = deferred<{ data: typeof crypto }>();
  get.mockImplementationOnce(() => firstFiat.promise).mockImplementationOnce(() => firstCrypto.promise);
  const { result } = await renderHook(useCurrencies);
  const firstSignal = get.mock.calls[0][1].signal;
  await act(async () => { await result.current.refresh(); });
  expect(firstSignal.aborted).toBe(true);
  await act(async () => {
    firstFiat.resolve({ data: { ...fiat, updatedAt: '2020-01-01' } });
    firstCrypto.resolve({ data: [] });
  });
  expect(result.current.updatedAt).toBe('2026-11-07');
  expect(result.current.cryptoCurrencies).toHaveLength(1);
});

it('filters invalid rates and duplicate crypto symbols', async () => {
  get.mockImplementation(async (url: string) => ({
    data: url.includes('api/fiat')
      ? { ...fiat, rates: { USD: 1, EUR: 0, JPY: Infinity, GBP: null } }
      : [...crypto, ...crypto, { ...crypto[0], id: 'eth', symbol: 'ETH', price: -1 }, null],
  }));
  const { result } = await renderHook(useCurrencies);
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current.fiatCurrencies.map((currency) => currency.code)).toEqual(['USD']);
  expect(result.current.cryptoCurrencies.map((currency) => currency.code)).toEqual(['BTC']);
});

it('reports malformed or empty responses as errors', async () => {
  get.mockResolvedValue({ data: {} });
  const { result } = await renderHook(useCurrencies);
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(result.current.fiatError).toBeTruthy();
  expect(result.current.cryptoError).toBeTruthy();
});

it('aborts requests and removes the listener on unmount', async () => {
  get.mockReturnValue(new Promise(() => {}));
  const { unmount } = await renderHook(useCurrencies);
  const signal = get.mock.calls[0][1].signal;
  await unmount();
  expect(signal.aborted).toBe(true);
  expect(removeListener).toHaveBeenCalledTimes(1);
});

it('finishes loading when the API URL is missing', async () => {
  delete process.env.EXPO_PUBLIC_API_URL;
  const { result } = await renderHook(useCurrencies);
  await waitFor(() => expect(result.current.isLoading).toBe(false));
  expect(get).not.toHaveBeenCalled();
  expect(result.current.fiatError).toBeTruthy();
});
