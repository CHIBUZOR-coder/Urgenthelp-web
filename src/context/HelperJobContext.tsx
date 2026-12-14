import { createContext, useContext, useState, type ReactNode } from 'react';
import type { Category } from '@/lib/api';

interface HelperJobState {
  displayName: string;
  phone: string;
  online: boolean;
  categories: Category[];
  primaryArea: string;
  radiusKm: number;
  availableDays: string[];
  payoutBank: string;
  payoutAccount: string;
  counterOffer: number | null;
  paymentMethod: 'card' | 'cash';
}

interface HelperJobContextValue extends HelperJobState {
  setDisplayName: (name: string) => void;
  setPhone: (phone: string) => void;
  setOnline: (online: boolean) => void;
  toggleCategory: (category: Category) => void;
  setArea: (fields: Partial<Pick<HelperJobState, 'primaryArea' | 'radiusKm'>>) => void;
  toggleDay: (day: string) => void;
  setPayout: (bank: string, account: string) => void;
  setCounterOffer: (amount: number | null) => void;
  setPaymentMethod: (method: 'card' | 'cash') => void;
}

const initialState: HelperJobState = {
  displayName: '',
  phone: '',
  online: true,
  categories: [],
  primaryArea: '',
  radiusKm: 10,
  availableDays: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
  payoutBank: '',
  payoutAccount: '',
  counterOffer: null,
  paymentMethod: 'card',
};

const HelperJobContext = createContext<HelperJobContextValue | null>(null);

export function HelperJobProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<HelperJobState>(initialState);

  const value: HelperJobContextValue = {
    ...state,
    setDisplayName: (displayName) => setState((s) => ({ ...s, displayName })),
    setPhone: (phone) => setState((s) => ({ ...s, phone })),
    setOnline: (online) => setState((s) => ({ ...s, online })),
    toggleCategory: (category) =>
      setState((s) => ({
        ...s,
        categories: s.categories.some((c) => c.id === category.id)
          ? s.categories.filter((c) => c.id !== category.id)
          : [...s.categories, category],
      })),
    setArea: (fields) => setState((s) => ({ ...s, ...fields })),
    toggleDay: (day) =>
      setState((s) => ({
        ...s,
        availableDays: s.availableDays.includes(day) ? s.availableDays.filter((x) => x !== day) : [...s.availableDays, day],
      })),
    setPayout: (payoutBank, payoutAccount) => setState((s) => ({ ...s, payoutBank, payoutAccount })),
    setCounterOffer: (counterOffer) => setState((s) => ({ ...s, counterOffer })),
    setPaymentMethod: (paymentMethod) => setState((s) => ({ ...s, paymentMethod })),
  };

  return <HelperJobContext.Provider value={value}>{children}</HelperJobContext.Provider>;
}

export function useHelperJob() {
  const ctx = useContext(HelperJobContext);
  if (!ctx) throw new Error('useHelperJob must be used within HelperJobProvider');
  return ctx;
}

// Null outside HelperJobProvider instead of throwing — for shared UI
// (AppShell's RoleTag) that renders on both customer and helper screens and
// needs to know whether it's in a helper context at all, not just read its
// state assuming it already is one.
export function useHelperJobOptional() {
  return useContext(HelperJobContext);
}
