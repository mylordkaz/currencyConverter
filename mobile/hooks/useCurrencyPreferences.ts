import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useRef, useState } from 'react';
import { parseSavedBase, parseSavedCurrencies } from '@/lib/preferences';

const STORAGE_KEY_CURRENCIES = 'selectedCurrencies';
const STORAGE_KEY_BASE = 'baseCurrency';

export default function useCurrencyPreferences() {
  const [selectedCurrency, setSelectedCurrency] = useState('USD');
  const [selectedCurrencies, setSelectedCurrencies] = useState<string[]>(['USD']);
  const [isLoaded, setIsLoaded] = useState(false);
  const lastSaved = useRef<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      const [currencies, base] = await Promise.allSettled([
        AsyncStorage.getItem(STORAGE_KEY_CURRENCIES),
        AsyncStorage.getItem(STORAGE_KEY_BASE),
      ]);
      if (cancelled) return;
      const selectedCurrencies = parseSavedCurrencies(currencies.status === 'fulfilled' ? currencies.value : null);
      const selectedCurrency = parseSavedBase(base.status === 'fulfilled' ? base.value : null);
      lastSaved.current = JSON.stringify([selectedCurrencies, selectedCurrency]);
      setSelectedCurrencies(selectedCurrencies);
      setSelectedCurrency(selectedCurrency);
      setIsLoaded(true);
    };
    void load();
    return () => { cancelled = true; };
  }, []);

  useEffect(() => {
    if (!isLoaded) return;
    const snapshot = JSON.stringify([selectedCurrencies, selectedCurrency]);
    if (snapshot === lastSaved.current) return;
    lastSaved.current = snapshot;
    AsyncStorage.multiSet([
      [STORAGE_KEY_CURRENCIES, JSON.stringify(selectedCurrencies)],
      [STORAGE_KEY_BASE, selectedCurrency],
    ]).catch((error) => console.error('Error saving currency preferences', error));
  }, [isLoaded, selectedCurrencies, selectedCurrency]);

  return { selectedCurrency, setSelectedCurrency, selectedCurrencies, setSelectedCurrencies, isLoaded };
}
