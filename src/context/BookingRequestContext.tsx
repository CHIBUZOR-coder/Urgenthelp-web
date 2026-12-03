import { createContext, useContext, useState, type ReactNode } from 'react';
import type { MatchCandidate } from '@/types';
import type { PriceRange } from '@/lib/api';
import { DEFAULT_CATEGORY, getServiceCategory } from '@/data/serviceCategories';

export type PaymentMethod = 'card' | 'wallet' | 'cash';

interface BookingRequestState {
  category: string;
  // Which option the user picked from the selected category's own
  // issueOptions (see src/data/serviceCategories.ts) — e.g. 'deep' for
  // Cleaning, 'leak' for Plumbing. Drives duration_hours and the notes text
  // sent to the backend (see WhenAndWhere.tsx).
  issueId: string;
  bedrooms: string;
  bathrooms: number;
  extras: string[];
  photos: string[];
  when: 'asap' | 'schedule';
  // Display strings for the UI ("Sat 4 Oct", "9:00 AM") — kept separate from
  // the real values below because they're lossy (no year, no 24h time) and
  // were previously the *only* thing stored, which is why scheduling info had
  // nowhere correct to go when building a real timestamp for the backend.
  selectedDate: string;
  selectedTime: string;
  // The actual picked values: an unambiguous YYYY-MM-DD and 24h HH:mm, used
  // to build the ISO-8601 scheduled_at string the backend expects (see
  // src/lib/booking.ts toScheduledAt). Null until the user actually picks.
  selectedDateValue: string | null;
  selectedTimeValue: string | null;
  repeatBooking: boolean;
  selectedHelper: MatchCandidate | null;
  paymentMethod: PaymentMethod;
  // Real backend state for the booking created via POST /api/v1/bookings —
  // null until WhenAndWhere's submit creates it.
  bookingId: string | null;
  priceRange: PriceRange | null;
  // The customer's own chosen price within [priceRange.minimum, .maximum] —
  // defaults to .recommended once priceRange arrives. There's no backend
  // field to persist this (CreateBookingRequest has no price input, and
  // nothing lets a booking's price be edited after creation), so this is
  // client-side only: it drives what's *shown* through the rest of the flow
  // (candidate cards, review, confirmation) rather than anything sent to the
  // server. Flagged as a backend gap — see progress.md.
  offeredPrice: number | null;
  candidates: MatchCandidate[];
}

interface BookingRequestContextValue extends BookingRequestState {
  setCategory: (category: string) => void;
  setJobDetails: (fields: Partial<Pick<BookingRequestState, 'issueId' | 'bedrooms' | 'bathrooms' | 'extras' | 'photos'>>) => void;
  setSchedule: (
    fields: Partial<
      Pick<BookingRequestState, 'when' | 'selectedDate' | 'selectedTime' | 'selectedDateValue' | 'selectedTimeValue' | 'repeatBooking'>
    >
  ) => void;
  selectHelper: (helper: MatchCandidate) => void;
  setPaymentMethod: (method: PaymentMethod) => void;
  setBooking: (bookingId: string, priceRange: PriceRange) => void;
  setBookingId: (bookingId: string) => void;
  setOfferedPrice: (price: number) => void;
  setCandidates: (candidates: MatchCandidate[]) => void;
  reset: () => void;
}

function initialStateFor(category: string): BookingRequestState {
  const config = getServiceCategory(category);
  const today = new Date();
  return {
    category: config.key,
    issueId: config.issueOptions[0]?.id ?? '',
    bedrooms: '3',
    bathrooms: 2,
    extras: [],
    photos: [],
    when: 'schedule',
    // A real, valid default (today, not a stale mock date that could be in
    // the past) so submitting without touching the picker still works.
    selectedDate: today.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' }),
    selectedTime: '9:00 AM',
    selectedDateValue: `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`,
    selectedTimeValue: '09:00',
    repeatBooking: false,
    selectedHelper: null,
    paymentMethod: 'card',
    bookingId: null,
    priceRange: null,
    offeredPrice: null,
    candidates: [],
  };
}

const BookingRequestContext = createContext<BookingRequestContextValue | null>(null);

export function BookingRequestProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BookingRequestState>(() => initialStateFor(DEFAULT_CATEGORY));

  const value: BookingRequestContextValue = {
    ...state,
    setCategory: (category) =>
      setState((s) => {
        // Switching category resets issue/extras to that category's defaults —
        // e.g. a Laundry extra ("Same-day service") shouldn't linger onto a
        // Plumbing request.
        const config = getServiceCategory(category);
        return { ...s, category: config.key, issueId: config.issueOptions[0]?.id ?? '', extras: [] };
      }),
    setJobDetails: (fields) => setState((s) => ({ ...s, ...fields })),
    setSchedule: (fields) => setState((s) => ({ ...s, ...fields })),
    selectHelper: (selectedHelper) => setState((s) => ({ ...s, selectedHelper })),
    setPaymentMethod: (paymentMethod) => setState((s) => ({ ...s, paymentMethod })),
    setBooking: (bookingId, priceRange) => setState((s) => ({ ...s, bookingId, priceRange, offeredPrice: priceRange.recommended })),
    setBookingId: (bookingId) => setState((s) => ({ ...s, bookingId })),
    setOfferedPrice: (offeredPrice) => setState((s) => ({ ...s, offeredPrice })),
    setCandidates: (candidates) => setState((s) => ({ ...s, candidates })),
    reset: () => setState(initialStateFor(DEFAULT_CATEGORY)),
  };

  return <BookingRequestContext.Provider value={value}>{children}</BookingRequestContext.Provider>;
}

export function useBookingRequest() {
  const ctx = useContext(BookingRequestContext);
  if (!ctx) throw new Error('useBookingRequest must be used within BookingRequestProvider');
  return ctx;
}
