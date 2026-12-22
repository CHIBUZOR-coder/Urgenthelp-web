import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { MatchCandidate } from '@/types';
import type { CreateBookingRequest, EstimateBookingPriceResponse, PriceRange } from '@/lib/api';
import { DEFAULT_CATEGORY, getServiceCategory } from '@/data/serviceCategories';

export type PaymentMethod = 'card' | 'wallet' | 'cash';
// The booking payload before a final price is attached — see
// setPendingEstimate below.
export type BookingDraft = Omit<CreateBookingRequest, 'customer_offer_price'>;

export const BOOKING_TIME_SLOTS = [
  { label: '8:00 AM', value: '08:00' },
  { label: '9:00 AM', value: '09:00' },
  { label: '10:00 AM', value: '10:00' },
  { label: '12:00 PM', value: '12:00' },
  { label: '2:00 PM', value: '14:00' },
  { label: '4:00 PM', value: '16:00' },
  { label: '6:00 PM', value: '18:00' },
] as const;

function formatDateLabel(d: Date): string {
  return d.toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
}

function formatDateValue(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// Picks the first time slot at least an hour from now, or tomorrow 9:00 AM
// if every slot today has already passed — so the default never submits a
// morning slot that's already behind us just because it's now the afternoon.
export function getDefaultSchedule(now: Date = new Date()) {
  const minLeadMs = now.getTime() + 60 * 60 * 1000;
  for (const slot of BOOKING_TIME_SLOTS) {
    const [h, m] = slot.value.split(':').map(Number);
    const candidate = new Date(now.getFullYear(), now.getMonth(), now.getDate(), h, m, 0, 0);
    if (candidate.getTime() >= minLeadMs) {
      return {
        selectedDate: formatDateLabel(now),
        selectedDateValue: formatDateValue(now),
        selectedTime: slot.label,
        selectedTimeValue: slot.value,
      };
    }
  }
  const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  return {
    selectedDate: formatDateLabel(tomorrow),
    selectedDateValue: formatDateValue(tomorrow),
    selectedTime: '9:00 AM',
    selectedTimeValue: '09:00',
  };
}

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
  // null until FairPrice's "Find helpers" submits it (see setBooking below).
  bookingId: string | null;
  // The booking payload priced via POST /bookings/estimate but not yet
  // created — set by WhenAndWhere, consumed (and cleared) by FairPrice's
  // single real createBooking() call once the final price is chosen.
  pendingBookingDraft: BookingDraft | null;
  priceRange: PriceRange | null;
  // ±30% offer bounds around priceRange.recommended, as returned by the
  // estimate endpoint — enforced client-side too so a customer sees the
  // real constraint before the backend would reject it.
  offerMin: number | null;
  offerMax: number | null;
  // The customer's own chosen price within [offerMin, offerMax] — defaults
  // to priceRange.recommended.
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
  setPendingEstimate: (draft: BookingDraft, estimate: EstimateBookingPriceResponse) => void;
  setBooking: (bookingId: string, priceRange: PriceRange) => void;
  setBookingId: (bookingId: string) => void;
  setOfferedPrice: (price: number) => void;
  setCandidates: (candidates: MatchCandidate[]) => void;
  reset: () => void;
}

function initialStateFor(category: string): BookingRequestState {
  const config = getServiceCategory(category);
  const defaultSchedule = getDefaultSchedule();
  return {
    category: config.key,
    issueId: config.issueOptions[0]?.id ?? '',
    bedrooms: '3',
    bathrooms: 2,
    extras: [],
    photos: [],
    when: 'schedule',
    selectedDate: defaultSchedule.selectedDate,
    selectedTime: defaultSchedule.selectedTime,
    selectedDateValue: defaultSchedule.selectedDateValue,
    selectedTimeValue: defaultSchedule.selectedTimeValue,
    repeatBooking: false,
    selectedHelper: null,
    paymentMethod: 'card',
    bookingId: null,
    pendingBookingDraft: null,
    priceRange: null,
    offerMin: null,
    offerMax: null,
    offeredPrice: null,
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
    setPendingEstimate: (pendingBookingDraft, estimate) =>
      setState((s) => ({
        ...s,
        bookingId: null,
        pendingBookingDraft,
        priceRange: estimate.price_range,
        offerMin: estimate.offer_min,
        offerMax: estimate.offer_max,
        offeredPrice: estimate.price_range.recommended,
      })),
    setBooking: (bookingId, priceRange) =>
      setState((s) => ({ ...s, bookingId, pendingBookingDraft: null, priceRange, offeredPrice: priceRange.recommended })),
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
