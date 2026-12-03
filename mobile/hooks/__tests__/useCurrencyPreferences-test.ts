import { beforeEach, expect, it, jest } from '@jest/globals';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, renderHook, waitFor } from '@testing-library/react-native';
import useCurrencyPreferences from '@/hooks/useCurrencyPreferences';

jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: { getItem: jest.fn(), multiSet: jest.fn() },
}));

const getItem = jest.mocked(AsyncStorage.getItem);
const multiSet = jest.mocked(AsyncStorage.multiSet);

beforeEach(() => {
  getItem.mockReset().mockResolvedValue(null);
  multiSet.mockReset().mockResolvedValue();
});

it('does not overwrite saved preferences with defaults during hydration', async () => {
  let resolveCurrencies!: (value: string) => void;
  let resolveBase!: (value: string) => void;
  getItem.mockImplementation((key) => new Promise((resolve) => {
    if (key === 'selectedCurrencies') resolveCurrencies = resolve;
    else resolveBase = resolve;
  }));
  const { result } = await renderHook(useCurrencyPreferences);
  expect(result.current.isLoaded).toBe(false);
  expect(multiSet).not.toHaveBeenCalled();
  await act(async () => {
    resolveCurrencies('["EUR","BTC"]');
    resolveBase('EUR');
  });
  expect(result.current.isLoaded).toBe(true);
  expect(result.current.selectedCurrencies).toEqual(['EUR', 'BTC']);
  expect(result.current.selectedCurrency).toBe('EUR');
  expect(multiSet).not.toHaveBeenCalled();
});

it('loads safely when stored JSON has the wrong shape', async () => {
  getItem.mockResolvedValue('null');
  const { result } = await renderHook(useCurrencyPreferences);
  await waitFor(() => expect(result.current.isLoaded).toBe(true));
  expect(result.current.selectedCurrencies).toEqual(['USD']);
  expect(result.current.selectedCurrency).toBe('USD');
});

it('preserves the valid preference if the other storage read fails', async () => {
  getItem.mockImplementation((key) => key === 'selectedCurrencies'
    ? Promise.reject(new Error('Storage error'))
    : Promise.resolve('BTC'));
  const { result } = await renderHook(useCurrencyPreferences);
  await waitFor(() => expect(result.current.isLoaded).toBe(true));
  expect(result.current.selectedCurrency).toBe('BTC');
  expect(result.current.selectedCurrencies).toEqual(['USD']);
  expect(multiSet).not.toHaveBeenCalled();
});

it('persists changes after hydration', async () => {
  const { result } = await renderHook(useCurrencyPreferences);
  await waitFor(() => expect(result.current.isLoaded).toBe(true));
  await act(async () => {
    result.current.setSelectedCurrency('JPY');
    result.current.setSelectedCurrencies(['JPY', 'EUR']);
  });
  expect(multiSet).toHaveBeenLastCalledWith([
    ['selectedCurrencies', '["JPY","EUR"]'],
    ['baseCurrency', 'JPY'],
  ]);
});
