import { ActivityIndicator, Keyboard, Text, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMemo, useState } from 'react';
import CurrencySelector from '@/components/CurrencySelector';
import CurrencyList from '@/components/CurrencyList';
import AddCurrencyModal from '@/components/AddCurrencyModal';
import useCurrencies from '@/hooks/useCurrencies';
import useCurrencyPreferences from '@/hooks/useCurrencyPreferences';
import { Currency } from '@/constants/type';
import { carryAmountInput, parseAmountInput } from '@/lib/currency';
import { C, MONO } from '@/constants/theme';

export default function Index() {
  const [amount, setAmount] = useState('');
  const [isModalVisible, setIsModalVisible] = useState(false);
  const { selectedCurrency, setSelectedCurrency, selectedCurrencies, setSelectedCurrencies, isLoaded } =
    useCurrencyPreferences();

  const { cryptoCurrencies, fiatCurrencies, isLoading, fiatError, cryptoError, updatedAt, refresh } =
    useCurrencies();

  const allCurrencies = useMemo(
    () => [...fiatCurrencies, ...cryptoCurrencies],
    [fiatCurrencies, cryptoCurrencies]
  );

  // On base change, an old base that has a row in the list moves to the top.
  const handleCurrencyChange = (currency: string) => {
    if (currency === selectedCurrency) return;
    setSelectedCurrencies((prev) =>
      prev.includes(selectedCurrency)
        ? [selectedCurrency, ...prev.filter((c) => c !== selectedCurrency)]
        : prev
    );
    setSelectedCurrency(currency);
  };
  // A list tap also carries the typed amount over as that row's converted value.
  const handleSelectFromList = (currency: string) => {
    if (currency === selectedCurrency) return;
    const byCode = (code: string) => allCurrencies.find((c) => c.code === code);
    setAmount(carryAmountInput(amount, byCode(selectedCurrency), byCode(currency)));
    handleCurrencyChange(currency);
  };
  const handleAddCurrency = (currency: Currency) => {
    setSelectedCurrencies((prev) => prev.includes(currency.code) ? prev : [...prev, currency.code]);
  };
  const handleRemoveCurrency = (currencyCode: string) => {
    setSelectedCurrencies((prev) => prev.filter((code) => code !== currencyCode));
  };
  const handleReorderCurrencies = (newOrder: string[]) => setSelectedCurrencies(newOrder);

  if (!isLoaded) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: C.bg, justifyContent: 'center' }}>
        <ActivityIndicator size="large" color={C.blue} />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View style={{ flex: 1, paddingHorizontal: 16, paddingTop: 4 }}>
        {/* header */}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 2, paddingTop: 8, paddingBottom: 8 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center' }}>
            <View style={{ width: 36, height: 36, borderRadius: 13, backgroundColor: C.blueDim, borderWidth: 1, borderColor: C.blueLine }}>
              <Ionicons name="chevron-forward" size={14} color={C.blueBright} style={{ position: 'absolute', top: 5, right: 5 }} />
              <Ionicons name="chevron-back" size={14} color={C.blueBright} style={{ position: 'absolute', bottom: 5, left: 5 }} />
            </View>
            <View style={{ marginLeft: 11 }}>
              <Text style={{ fontFamily: MONO, fontSize: 15, fontWeight: '700', color: C.text, letterSpacing: 0.5 }}>TSUUKA</Text>
              <Text style={{ fontFamily: MONO, fontSize: 9.5, fontWeight: '500', color: C.faint, letterSpacing: 1.8, marginTop: 3 }}>通貨 TERMINAL</Text>
            </View>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderColor: C.line, borderRadius: 13, paddingHorizontal: 11, paddingVertical: 6 }}>
            <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.blue, marginRight: 6 }} />
            <Text style={{ fontFamily: MONO, fontSize: 10.5, letterSpacing: 1.2, color: C.dim }}>
              {updatedAt ?? '—'}
            </Text>
          </View>
        </View>

        {/* meta line */}
        <Text style={{ fontFamily: MONO, fontSize: 10, letterSpacing: 1.6, color: C.faint, textTransform: 'uppercase', paddingHorizontal: 2, paddingTop: 4, paddingBottom: 16 }}>
          {selectedCurrency} BASE · {selectedCurrencies.length} PAIRS · CC0 FEED
        </Text>

        {/* hero */}
        <CurrencySelector
          currencies={allCurrencies}
          selectedCurrency={selectedCurrency}
          onCurrencyChange={handleCurrencyChange}
          amount={amount}
          onAmountChange={setAmount}
          pinnedCodes={selectedCurrencies}
        />

        {/* ledger */}
        <View style={{ flex: 1, marginTop: 20 }}>
          <CurrencyList
            currencies={allCurrencies}
            selectedCurrencyCodes={selectedCurrencies}
            baseCurrency={selectedCurrency}
            baseAmount={amount.trim() === '' ? 0 : parseAmountInput(amount)}
            isLoading={isLoading}
            fiatError={fiatError}
            cryptoError={cryptoError}
            onRefresh={refresh}
            onRemoveCurrency={handleRemoveCurrency}
            onReorderCurrencies={handleReorderCurrencies}
            onSelectCurrency={handleSelectFromList}
          />
        </View>
      </View>
      </TouchableWithoutFeedback>

      {/* FAB */}
      <TouchableOpacity
        style={{
          position: 'absolute',
          bottom: 32,
          right: 24,
          width: 56,
          height: 56,
          borderRadius: 19,
          backgroundColor: C.blue,
          borderWidth: 1,
          borderColor: C.blueBright,
          alignItems: 'center',
          justifyContent: 'center',
          shadowColor: C.blue,
          shadowOpacity: 0.55,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 8 },
          elevation: 8,
        }}
        onPress={() => setIsModalVisible(true)}
      >
        <Text style={{ color: '#fff', fontSize: 28, fontWeight: '300', lineHeight: 32 }}>+</Text>
      </TouchableOpacity>

      <AddCurrencyModal
        isVisible={isModalVisible}
        onClose={() => setIsModalVisible(false)}
        onAddCurrency={handleAddCurrency}
        availableCurrencies={allCurrencies}
      />
    </SafeAreaView>
  );
}
