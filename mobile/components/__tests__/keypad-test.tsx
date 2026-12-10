import { expect, it, jest } from '@jest/globals';
import { useState } from 'react';
import { Text } from 'react-native';
import { fireEvent, render, screen } from '@testing-library/react-native';
import AmountKeypad from '@/components/AmountKeypad';
import type { AmountSelection } from '@/lib/currency';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

function Harness({ initialSelection = null }: { initialSelection?: AmountSelection | null }) {
  const [amount, setAmount] = useState('');
  const [selection, setSelection] = useState<AmountSelection | null>(initialSelection);
  return (
    <>
      <Text testID="amount">{amount}</Text>
      <Text testID="caret">{selection ? String(selection.start) : 'end'}</Text>
      <AmountKeypad
        amount={amount}
        selection={selection}
        onEdit={({ text, caret }) => { setAmount(text); setSelection({ start: caret, end: caret }); }}
      />
    </>
  );
}

const press = async (label: string) => fireEvent.press(screen.getByLabelText(label));

it('types digits with live grouping, a decimal, and deletes', async () => {
  await render(<Harness />);
  for (const digit of ['1', '0', '0', '0']) await press(digit);
  expect(screen.getByTestId('amount')).toHaveTextContent('1,000');
  expect(screen.getByTestId('caret')).toHaveTextContent('5');
  await press('0');
  expect(screen.getByTestId('amount')).toHaveTextContent('10,000');
  await press('Decimal separator');
  await press('5');
  expect(screen.getByTestId('amount')).toHaveTextContent('10,000.5');
  await press('Delete last digit');
  await press('Delete last digit');
  expect(screen.getByTestId('amount')).toHaveTextContent('10,000');
  await press('Delete last digit');
  expect(screen.getByTestId('amount')).toHaveTextContent('1,000');
});

it('edits at the caret instead of the end', async () => {
  await render(<Harness initialSelection={{ start: 0, end: 0 }} />);
  await press('5');
  await press('7');
  // Caret stayed after each typed digit: "5" then "57".
  expect(screen.getByTestId('amount')).toHaveTextContent('57');
  expect(screen.getByTestId('caret')).toHaveTextContent('2');
});

it('clears on a long press of delete', async () => {
  await render(<Harness />);
  await press('4');
  await press('2');
  await fireEvent(screen.getByLabelText('Delete last digit'), 'longPress');
  expect(screen.getByTestId('amount')).toHaveTextContent('');
});
