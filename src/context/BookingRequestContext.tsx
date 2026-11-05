import { createContext, useContext, useState, type ReactNode } from 'react';
import type { MatchCandidate } from '@/types';

export type CleanType = 'standard' | 'deep' | 'move';

export type PaymentMethod = 'card' | 'wallet' | 'cash';

interface BookingRequestState {
  cleanType: CleanType;
  bedrooms: string;
  bathrooms: number;
  extras: string[];
  photos: string[];
  when: 'asap' | 'schedule';
  selectedDate: string;
  selectedTime: string;
  repeatBooking: boolean;
  selectedHelper: MatchCandidate | null;
  paymentMethod: PaymentMethod;
}

interface BookingRequestContextValue extends BookingRequestState {
  setJobDetails: (fields: Partial<Pick<BookingRequestState, 'cleanType' | 'bedrooms' | 'bathrooms' | 'extras' | 'photos'>>) => void;
  setSchedule: (fields: Partial<Pick<BookingRequestState, 'when' | 'selectedDate' | 'selectedTime' | 'repeatBooking'>>) => void;
  selectHelper: (helper: MatchCandidate) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  reset: () => void;
}

const initialState: BookingRequestState = {
  cleanType: 'deep',
  bedrooms: '3',
  bathrooms: 2,
  extras: ['Inside fridge', 'Windows'],
  photos: [],
  when: 'schedule',
  selectedDate: 'Sat 4 Oct',
  selectedTime: '9:00 AM',
  repeatBooking: false,
  selectedHelper: null,
  paymentMethod: 'card',
};

const BookingRequestContext = createContext<BookingRequestContextValue | null>(null);

export function BookingRequestProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BookingRequestState>(initialState);

  const value: BookingRequestContextValue = {
    ...state,
    setJobDetails: (fields) => setState((s) => ({ ...s, ...fields })),
    setSchedule: (fields) => setState((s) => ({ ...s, ...fields })),
    selectHelper: (selectedHelper) => setState((s) => ({ ...s, selectedHelper })),
    setPaymentMethod: (paymentMethod) => setState((s) => ({ ...s, paymentMethod })),
    reset: () => setState(initialState),
  };

  return <BookingRequestContext.Provider value={value}>{children}</BookingRequestContext.Provider>;
}

export function useBookingRequest() {
  const ctx = useContext(BookingRequestContext);
  if (!ctx) throw new Error('useBookingRequest must be used within BookingRequestProvider');
  return ctx;
}
