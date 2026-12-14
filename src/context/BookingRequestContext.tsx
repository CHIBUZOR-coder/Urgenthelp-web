import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { MatchCandidate } from '@/types';
import type { CreateBookingRequest, PriceRange } from '@/lib/api';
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
  // defaults to .recommended once priceRange arrives. CreateBookingRequest
  // now accepts this as customer_offer_price (live 2026-12-13), but there's
  // still no endpoint to edit an existing booking's price — so applying an
  // adjustment means creating the booking again with this value set (see
  // FairPrice.tsx), using lastBookingRequest below to replay the exact same
  // real payload rather than reconstructing/guessing it.
  offeredPrice: number | null;
  // The exact payload used for the most recent createBooking() call (minus
  // customer_offer_price) — kept so FairPrice.tsx can recreate the booking
  // with an adjusted price using the real original request, never a
  // client-side reconstruction of it.
  lastBookingRequest: CreateBookingRequest | null;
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
  setBooking: (bookingId: string, priceRange: PriceRange, request: CreateBookingRequest) => void;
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
    lastBookingRequest: null,
    candidates: [],
  };
}

const BookingRequestContext = createContext<BookingRequestContextValue | null>(null);

// Mobile browsers routinely reload a backgrounded tab, which would otherwise
// wipe this in-memory context mid-booking (the user never asked to start
// over — the tab just restarted). Persisting to sessionStorage means
// navigating "back" or returning to a reloaded tab restores exactly what was
// collected, not a fresh/default state. Cleared explicitly by reset().
const STORAGE_KEY = 'urgenthelp.bookingRequest';

function hydrate(): BookingRequestState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (raw) return { ...initialStateFor(DEFAULT_CATEGORY), ...JSON.parse(raw) };
  } catch {
    // Corrupt or inaccessible storage — fall through to a clean default state.
  }
  return initialStateFor(DEFAULT_CATEGORY);
}

export function BookingRequestProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<BookingRequestState>(hydrate);

  useEffect(() => {
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Storage full/unavailable (e.g. private browsing) — booking still
      // works for this tab session, it just won't survive a reload.
    }
  }, [state]);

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
    setBooking: (bookingId, priceRange, request) =>
      setState((s) => ({ ...s, bookingId, priceRange, offeredPrice: priceRange.recommended, lastBookingRequest: request })),
    setBookingId: (bookingId) => setState((s) => ({ ...s, bookingId })),
    setOfferedPrice: (offeredPrice) => setState((s) => ({ ...s, offeredPrice })),
    setCandidates: (candidates) => setState((s) => ({ ...s, candidates })),
    reset: () => {
      try {
        sessionStorage.removeItem(STORAGE_KEY);
      } catch {
        // Nothing to clean up if storage was never available.
      }
      setState(initialStateFor(DEFAULT_CATEGORY));
    },
  };

  return <BookingRequestContext.Provider value={value}>{children}</BookingRequestContext.Provider>;
}

export function useBookingRequest() {
  const ctx = useContext(BookingRequestContext);
  if (!ctx) throw new Error('useBookingRequest must be used within BookingRequestProvider');
  return ctx;
}
