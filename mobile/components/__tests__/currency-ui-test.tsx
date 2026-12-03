import { expect, it, jest } from '@jest/globals';
import { useState } from 'react';
import { fireEvent, render, screen } from '@testing-library/react-native';
import CurrencySelector from '@/components/CurrencySelector';
import CurrencyList from '@/components/CurrencyList';
import { Currency } from '@/constants/type';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('@/components/CurrencyIcon', () => () => null);
jest.mock('react-native-gesture-handler/ReanimatedSwipeable', () => ({ children }: { children: React.ReactNode }) => children);
jest.mock('react-native-reorderable-list', () => {
  const { FlatList } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    __esModule: true,
    default: FlatList,
    useIsActive: () => false,
    useReorderableDrag: () => jest.fn(),
  };
});

const USD: Currency = { id: 'fiat-USD', code: 'USD', flag: '', rate: 1, name: 'US Dollar', symbol: '$', type: 'fiat' };
const EUR: Currency = { id: 'fiat-EUR', code: 'EUR', flag: '', rate: 0.92, name: 'Euro', symbol: '€', type: 'fiat' };

function AmountSelector({ initialAmount = '' }) {
  const [amount, setAmount] = useState(initialAmount);
  return (
    <CurrencySelector
      currencies={[USD, EUR]}
      selectedCurrency="USD"
      pinnedCodes={['EUR']}
      amount={amount}
      onAmountChange={setAmount}
      onCurrencyChange={jest.fn()}
    />
  );
}

const listProps = {
  currencies: [USD, EUR],
  selectedCurrencyCodes: ['EUR'],
  baseCurrency: 'USD',
  baseAmount: 100,
  isLoading: false,
  fiatError: null,
  cryptoError: null,
  onRefresh: jest.fn<() => Promise<void>>().mockResolvedValue(undefined),
  onRemoveCurrency: jest.fn(),
  onReorderCurrencies: jest.fn(),
  onSelectCurrency: jest.fn(),
};

it('keeps decimal-comma input intact while typing and normalizes on blur', async () => {
  await render(<AmountSelector />);
  const input = screen.getByLabelText('Amount to convert');
  await fireEvent.changeText(input, '1,5');
  expect(input.props.value).toBe('1,5');
  expect(screen.queryByText('Enter a valid amount.')).toBeNull();
  await fireEvent.changeText(input, '1,50');
  expect(input.props.value).toBe('1,50');
  await fireEvent(input, 'blur');
  expect(input.props.value).toBe('1.50');
});

it('groups thousands as digits are typed and keeps the grouping while editing', async () => {
  await render(<AmountSelector />);
  const input = screen.getByLabelText('Amount to convert');
  await fireEvent.changeText(input, '1000');
  expect(input.props.value).toBe('1,000');
  await fireEvent.changeText(input, '1,0000');
  expect(input.props.value).toBe('10,000');
  await fireEvent.changeText(input, '10,000.5');
  expect(input.props.value).toBe('10,000.5');
  await fireEvent(input, 'focus');
  expect(input.props.value).toBe('10,000.5');
  await fireEvent.changeText(input, '10,00.5');
  expect(input.props.value).toBe('1,000.5');
});

it('shows a validation message for malformed input', async () => {
  await render(<AmountSelector />);
  await fireEvent.changeText(screen.getByLabelText('Amount to convert'), '12ab');
  expect(screen.getByRole('alert')).toHaveTextContent('Enter a valid amount.');
});

it('shows successful results while another source is still loading', async () => {
  await render(<CurrencyList {...listProps} isLoading />);
  expect(screen.getByText('92.00')).toBeOnTheScreen();
  expect(screen.getByText('Updating…')).toBeOnTheScreen();
});

it('shows unavailable instead of zero for an invalid conversion', async () => {
  await render(<CurrencyList {...listProps} baseAmount={Infinity} />);
  expect(screen.getByText('Unavailable')).toBeOnTheScreen();
  expect(screen.queryByText('0.00')).toBeNull();
});

it('lets the user retry after both sources fail', async () => {
  const onRefresh = jest.fn<() => Promise<void>>().mockResolvedValue(undefined);
  await render(<CurrencyList {...listProps} currencies={[]} fiatError="Fiat failed" cryptoError="Crypto failed" onRefresh={onRefresh} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
  expect(onRefresh).toHaveBeenCalledTimes(1);
});

it('lets the user refresh existing results', async () => {
  const onRefresh = jest.fn<() => Promise<void>>().mockResolvedValue(undefined);
  await render(<CurrencyList {...listProps} onRefresh={onRefresh} />);
  await fireEvent.press(screen.getByRole('button', { name: 'Refresh exchange rates' }));
  expect(onRefresh).toHaveBeenCalledTimes(1);
});

it('lets the user recover from a partial failure while keeping available conversions', async () => {
  const onRefresh = jest.fn<() => Promise<void>>().mockResolvedValue(undefined);
  await render(<CurrencyList {...listProps} cryptoError="Crypto failed" onRefresh={onRefresh} />);
  expect(screen.getByText('92.00')).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
  expect(onRefresh).toHaveBeenCalledTimes(1);
});
