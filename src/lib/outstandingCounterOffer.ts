// Tracks a helper's most recent submitted counter-offer across navigation —
// HelperJobRequest.tsx's own in-screen polling only detects a decline while
// the helper stays on that exact screen; the moment they tap "Close" or
// Back (nothing stops them), there's nothing left watching for the
// customer's response. localStorage (not sessionStorage) so this also
// survives the helper fully closing and reopening the app before the
// customer responds.

const KEY = 'urgenthelp.outstandingCounterOffer';

export interface OutstandingCounterOffer {
  bookingId: string;
  proposedPrice: number;
  categoryName: string | null;
  address: string;
}

export function getOutstandingCounterOffer(): OutstandingCounterOffer | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function setOutstandingCounterOffer(info: OutstandingCounterOffer) {
  try {
    localStorage.setItem(KEY, JSON.stringify(info));
  } catch {
    // Storage unavailable — the helper just won't get the fallback
    // notification if they navigate away before the customer responds.
  }
}

export function clearOutstandingCounterOffer() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing to clean up if storage was never available.
  }
}
