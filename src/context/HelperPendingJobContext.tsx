import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/context/AuthContext';
import { getHelperBookings, getBooking, ApiError, type BookingResponse } from '@/lib/api';
import { notify } from '@/lib/notify';
import { getOutstandingCounterOffer, clearOutstandingCounterOffer } from '@/lib/outstandingCounterOffer';

export interface DeclinedOfferInfo {
  bookingId: string;
  proposedPrice: number;
  categoryName: string | null;
  address: string;
}

interface HelperPendingJobContextValue {
  pendingJob: BookingResponse | null;
  // How many offers are actually sitting in 'matched' status for this
  // helper right now (the API's own total, not just the one preview job) —
  // what the bell's badge number reflects.
  pendingCount: number;
  error: string | null;
  // True once the badge for the *current* pendingJob has been dismissed
  // (bell opened, or the helper landed on that job's own request screen).
  // Keyed by job id, not a plain boolean, so a genuinely new offer — even
  // one replacing a just-seen one — lights the badge again on its own.
  seen: boolean;
  markSeen: () => void;
  // A counter-offer the helper sent that the customer has since declined,
  // discovered after the helper navigated away from HelperJobRequest.tsx
  // (that screen's own polling only catches it while still on-screen).
  // Null once dismissed or once nothing is outstanding.
  declinedOffer: DeclinedOfferInfo | null;
  dismissDeclinedOffer: () => void;
}

const HelperPendingJobContext = createContext<HelperPendingJobContextValue | null>(null);

// Polls once, centrally, for the whole /helper/* tree (mounted in
// HelperLayout) — not per-screen — so a new offer shows up within a few
// seconds no matter which screen the helper is currently on, without
// needing a reload and without each screen firing its own duplicate poll.
export function HelperPendingJobProvider({ children }: { children: ReactNode }) {
  const { accessToken, profile } = useAuth();
  const [pendingJob, setPendingJob] = useState<BookingResponse | null>(null);
  const [pendingCount, setPendingCount] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [seenJobId, setSeenJobId] = useState<string | null>(null);
  const [declinedOffer, setDeclinedOffer] = useState<DeclinedOfferInfo | null>(null);
  const inFlight = useRef(false);
  const lastNotifiedId = useRef<string | null>(null);

  useEffect(() => {
    if (!accessToken) {
      setPendingJob(null);
      setPendingCount(0);
      return;
    }
    let active = true;

    async function refresh() {
      if (inFlight.current) return;
      inFlight.current = true;
      try {
        const res = await getHelperBookings({ status: 'matched', page_size: 1 }, accessToken!);
        if (!active) return;
        const next = res.items[0] ?? null;
        if (next && next.id !== lastNotifiedId.current) {
          lastNotifiedId.current = next.id;
          void notify('New job nearby', {
            body: `${next.category_name ?? 'Service request'} · ${next.address}`,
            tag: `job-offer-${next.id}`,
          });
        }
        setPendingJob((current) =>
          current?.id === next?.id && current?.updated_at === next?.updated_at ? current : next
        );
        setPendingCount(res.total);
        setError(null);
      } catch (err) {
        if (!active) return;
        setError(err instanceof ApiError ? err.message : 'Could not check for new job offers. Please try again.');
      } finally {
        inFlight.current = false;
      }

      // Separate from the job-alert check above: a counter-offer the
      // customer has since declined isn't a "new job" and doesn't show up
      // in getHelperBookings at all once declined (the booking's helper_id
      // reverts to null, dropping it out of this helper's own bookings list
      // entirely — confirmed live) — so track the specific booking id from
      // the moment the counter was sent and poll it directly instead.
      const outstanding = getOutstandingCounterOffer();
      if (outstanding && accessToken && profile?.id) {
        try {
          const b = await getBooking(outstanding.bookingId, accessToken);
          const myOffer = b.offers.find((o) => o.helper_id === profile.id);
          if (myOffer && ['declined', 'superseded', 'expired'].includes(myOffer.status)) {
            clearOutstandingCounterOffer();
            if (!active) return;
            setDeclinedOffer({
              bookingId: outstanding.bookingId,
              proposedPrice: outstanding.proposedPrice,
              categoryName: outstanding.categoryName,
              address: outstanding.address,
            });
            void notify('Offer declined', {
              body: `The customer declined your ₦${outstanding.proposedPrice.toLocaleString()} offer${
                outstanding.categoryName ? ` for ${outstanding.categoryName}` : ''
              }.`,
              tag: `offer-declined-${outstanding.bookingId}`,
            });
          } else if (!myOffer || myOffer.status === 'accepted') {
            // Resolved in their favor, or the offer's gone — nothing to
            // notify, just stop tracking it.
            clearOutstandingCounterOffer();
          }
          // else still 'pending'/'countered' — keep waiting, try again next tick.
        } catch {
          // Transient fetch error — leave the record in place and retry.
        }
      }
    }

    void refresh();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refresh();
    }, 4000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [accessToken, profile?.id]);

  const seen = pendingJob == null || seenJobId === pendingJob.id;
  const markSeen = () => setSeenJobId(pendingJob?.id ?? null);
  const dismissDeclinedOffer = () => setDeclinedOffer(null);

  return (
    <HelperPendingJobContext.Provider
      value={{ pendingJob, pendingCount, error, seen, markSeen, declinedOffer, dismissDeclinedOffer }}
    >
      {children}
    </HelperPendingJobContext.Provider>
  );
}

export function useHelperPendingJob() {
  const ctx = useContext(HelperPendingJobContext);
  if (!ctx) throw new Error('useHelperPendingJob must be used within HelperPendingJobProvider');
  return ctx;
}

// For the shared JobAlertBell rendered from AppShell, which is mounted on
// both customer and helper screens — HelperPendingJobProvider only wraps
// /helper/*, so this lets the bell quietly render nothing on customer
// screens instead of throwing, the same pattern as useHelperJobOptional.
export function useHelperPendingJobOptional() {
  return useContext(HelperPendingJobContext);
}
