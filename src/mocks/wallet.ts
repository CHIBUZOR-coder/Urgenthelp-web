export interface WalletTransaction {
  id: string;
  label: string;
  detail: string;
  amount: number;
  kind: 'credit' | 'debit';
  date: string;
}

export const WALLET_BALANCE = 5200;

export const WALLET_TRANSACTIONS: WalletTransaction[] = [
  { id: 'tx-1', label: 'Refund · Cancelled booking', detail: 'Standard clean, 2 Sep', amount: 5000, kind: 'credit', date: '2 Sep' },
  { id: 'tx-2', label: 'Top up', detail: 'Card •••• 4821', amount: 2000, kind: 'credit', date: '28 Aug' },
  { id: 'tx-3', label: 'Deep clean with Adaeze', detail: 'Paid from wallet', amount: 1800, kind: 'debit', date: '20 Aug' },
];
