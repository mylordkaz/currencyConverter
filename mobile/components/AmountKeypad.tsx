import { Text, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { C, MONO } from '@/constants/theme';
import {
  amountDecimalSeparator,
  eraseAmountInput,
  insertAmountInput,
  type AmountEdit,
  type AmountSelection,
} from '@/lib/currency';

interface AmountKeypadProps {
  amount: string;
  // Caret or selected range in the amount field; null edits at the end.
  selection: AmountSelection | null;
  onEdit: (edit: AmountEdit) => void;
  style?: StyleProp<ViewStyle>;
}

const DIGIT_ROWS = [['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9']];
const ROW_HEIGHT = 54;

const Key = ({ label, icon, accent, onPress, onLongPress, accessibilityLabel }: {
  label?: string;
  icon?: React.ReactNode;
  accent?: boolean;
  onPress: () => void;
  onLongPress?: () => void;
  accessibilityLabel?: string;
}) => (
  <TouchableOpacity
    accessibilityRole="button"
    accessibilityLabel={accessibilityLabel ?? label}
    onPress={onPress}
    onLongPress={onLongPress}
    activeOpacity={0.7}
    style={{
      flex: 1,
      margin: 5,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: accent ? C.line2 : C.line,
      backgroundColor: accent ? C.raise : C.panel,
      alignItems: 'center',
      justifyContent: 'center',
    }}
  >
    {icon ?? (
      <Text style={{ fontFamily: MONO, fontSize: 22, fontWeight: '600', color: accent ? C.dim : C.text }}>{label}</Text>
    )}
  </TouchableOpacity>
);

/** In-app keypad for the amount field; edits go through the same grouping as typed input. */
export default function AmountKeypad({ amount, selection, onEdit, style }: AmountKeypadProps) {
  const decimal = amountDecimalSeparator();
  const type = (key: string) => onEdit(insertAmountInput(amount, selection, key));

  return (
    <View style={[{ marginHorizontal: -5, height: 4 * ROW_HEIGHT }, style]}>
      {DIGIT_ROWS.map((row) => (
        <View key={row[0]} style={{ flex: 1, flexDirection: 'row' }}>
          {row.map((digit) => <Key key={digit} label={digit} onPress={() => type(digit)} />)}
        </View>
      ))}
      <View style={{ flex: 1, flexDirection: 'row' }}>
        <Key label={decimal} accent onPress={() => type(decimal)} accessibilityLabel="Decimal separator" />
        <Key label="0" onPress={() => type('0')} />
        <Key
          accent
          onPress={() => onEdit(eraseAmountInput(amount, selection))}
          onLongPress={() => onEdit({ text: '', caret: 0 })}
          accessibilityLabel="Delete last digit"
          icon={<Ionicons name="backspace-outline" size={24} color={C.dim} />}
        />
      </View>
    </View>
  );
}
