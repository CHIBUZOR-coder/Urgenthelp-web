import { createContext, useContext, useState, type ReactNode } from 'react';

interface HelperJobState {
  displayName: string;
  phone: string;
  online: boolean;
  services: string[];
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
  toggleService: (service: string) => void;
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
  services: ['Cleaning'],
  primaryArea: 'Lekki Phase 1',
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
    toggleService: (service) =>
      setState((s) => ({
        ...s,
        services: s.services.includes(service) ? s.services.filter((x) => x !== service) : [...s.services, service],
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
