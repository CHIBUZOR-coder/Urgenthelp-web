export const AVAILABLE_BALANCE = 48500;
export const THIS_WEEK_TOTAL = 62500;

export const DAILY_EARNINGS = [
  { day: 'Mon', amount: 15000 },
  { day: 'Tue', amount: 0 },
  { day: 'Wed', amount: 18000 },
  { day: 'Thu', amount: 12000 },
  { day: 'Fri', amount: 17500 },
  { day: 'Sat', amount: 0 },
  { day: 'Sun', amount: 0 },
];

export interface PayoutRecord {
  id: string;
  label: string;
  detail: string;
  amount: number;
  date: string;
}

export const PAYOUT_HISTORY: PayoutRecord[] = [
  { id: 'p-1', label: 'Withdrawal', detail: 'GTBank •••• 2214', amount: 35000, date: '28 Sep' },
  { id: 'p-2', label: 'Job payment · Chidi Okeke', detail: 'Standard clean', amount: 15000, date: '23 Sep' },
  { id: 'p-3', label: 'Job payment · Ngozi Eze', detail: 'Move-out clean', amount: 18000, date: '12 Sep' },
];
