import { ActivityIndicator, Keyboard, ScrollView, Text, TouchableOpacity, TouchableWithoutFeedback, View, useWindowDimensions, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMemo, useState } from 'react';
import CurrencySelector from '@/components/CurrencySelector';
import CurrencyList from '@/components/CurrencyList';
import AddCurrencyModal from '@/components/AddCurrencyModal';
import AmountKeypad from '@/components/AmountKeypad';
import useCurrencies from '@/hooks/useCurrencies';
import useCurrencyPreferences from '@/hooks/useCurrencyPreferences';
import { Currency } from '@/constants/type';
import { carryAmountInput, parseAmountInput, type AmountEdit, type AmountSelection } from '@/lib/currency';
import { paneLayout } from '@/lib/layout';
import { C, MONO } from '@/constants/theme';

// Floating + button, bottom right of the screen in every layout.
const AddButton = ({ onPress, style }: { onPress: () => void; style: ViewStyle }) => (
  <TouchableOpacity
    accessibilityRole="button"
    accessibilityLabel="Add currency"
    style={[
      {
        position: 'absolute',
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
      },
      style,
    ]}
    onPress={onPress}
  >
    <Text style={{ color: '#fff', fontSize: 28, fontWeight: '300', lineHeight: 32 }}>+</Text>
  </TouchableOpacity>
);

export default function Index() {
  const [amount, setAmount] = useState('');
  const [isModalVisible, setIsModalVisible] = useState(false);
  // Unfolded, the amount card is pushed down past the list header so both boxes share a top edge.
  const [listHeadHeight, setListHeadHeight] = useState(0);
  // Caret in the amount field for the keypad; null until the user places it, meaning the end.
  const [selection, setSelection] = useState<AmountSelection | null>(null);
  const { selectedCurrency, setSelectedCurrency, selectedCurrencies, setSelectedCurrencies, isLoaded } =
    useCurrencyPreferences();

  const { cryptoCurrencies, fiatCurrencies, isLoading, fiatError, cryptoError, updatedAt, refresh } =
    useCurrencies();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const { isWide, gutter, leftWidth, gap } = paneLayout(windowWidth, insets);
  // Unfolded, the add sheet opens over the right page only, from the hinge to the content edge.
  const sheetPane = isWide ? { left: windowWidth / 2 + gap / 2, right: insets.right + gutter } : undefined;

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
    setSelection(null);
    handleCurrencyChange(currency);
  };
  const handleKeypadEdit = ({ text, caret }: AmountEdit) => {
    setAmount(text);
    setSelection({ start: caret, end: caret });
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

  const amountCard = (
    <CurrencySelector
      currencies={allCurrencies}
      selectedCurrency={selectedCurrency}
      onCurrencyChange={handleCurrencyChange}
      amount={amount}
      onAmountChange={setAmount}
      pinnedCodes={selectedCurrencies}
      softKeyboard={!isWide}
      selection={isWide ? selection ?? undefined : undefined}
      onSelectionChange={isWide ? setSelection : undefined}
    />
  );

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: C.bg }}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
      <View style={{ flex: 1, paddingHorizontal: gutter, paddingTop: 4 }}>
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

        {/* Stacked on phones. Unfolded, the hinge splits it like a book: list on the left page, amount on the right. */}
        <View style={{ flex: 1, flexDirection: isWide ? 'row-reverse' : 'column' }}>
          {isWide ? (
            // The right page scrolls when a short window cannot fit the card and keypad.
            <ScrollView
              style={{ flex: 1, marginLeft: gap }}
              contentContainerStyle={{ flexGrow: 1, paddingTop: listHeadHeight }}
              keyboardShouldPersistTaps="handled"
              showsVerticalScrollIndicator={false}
            >
              {amountCard}
              {/* Keypad at the foot of the page, never closer than 28pt to the card, raised to clear the + button. */}
              <View style={{ flex: 1, minHeight: 28 }} />
              <AmountKeypad amount={amount} selection={selection} onEdit={handleKeypadEdit} style={{ marginBottom: 64 }} />
            </ScrollView>
          ) : (
            <View>{amountCard}</View>
          )}

          <View style={isWide ? { width: leftWidth } : { flex: 1, marginTop: 20 }}>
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
              onSectionHeadLayout={setListHeadHeight}
            />
          </View>
        </View>
      </View>
      </TouchableWithoutFeedback>

      <AddButton onPress={() => setIsModalVisible(true)} style={{ bottom: 32, right: 24 }} />

      <AddCurrencyModal
        isVisible={isModalVisible}
        onClose={() => setIsModalVisible(false)}
        onAddCurrency={handleAddCurrency}
        availableCurrencies={allCurrencies}
        pane={sheetPane}
      />
    </SafeAreaView>
  );
}
