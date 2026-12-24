import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { X, MapPin, Hourglass, Handshake } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { useHelperPendingJobOptional } from '@/context/HelperPendingJobContext';
import {
  getBooking,
  getHelperBookings,
  acceptBooking,
  declineBooking,
  counterOffer,
  ApiError,
  type BookingResponse,
} from '@/lib/api';
import { setOutstandingCounterOffer, clearOutstandingCounterOffer } from '@/lib/outstandingCounterOffer';
import { formatNgn } from '@/lib/currency';

const ACTIVE_HELPER_STATUSES = ['en_route', 'in_progress'] as const;

async function hasActiveJob(accessToken: string) {
  const { items } = await getHelperBookings({ page_size: 50 }, accessToken);
  return items.some((b) => ACTIVE_HELPER_STATUSES.includes(b.status as (typeof ACTIVE_HELPER_STATUSES)[number]));
}

export function HelperJobRequest() {
  const navigate = useNavigate();
  const { bookingId } = useParams<{ bookingId: string }>();
  const { accessToken, profile } = useAuth();
  const pendingJobCtx = useHelperPendingJobOptional();
  // Read via a ref inside the polling effect below so a fresh pendingJob
  // arriving from the provider's own poll (every 4s, independent of this
  // screen's effect) is always checked against, without making the ref
  // itself a dependency that would restart this effect's interval.
  const pendingJobCtxRef = useRef(pendingJobCtx);
  pendingJobCtxRef.current = pendingJobCtx;
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payoutRequired, setPayoutRequired] = useState(false);
  // Checked once on mount (and again right before accepting, as a race
  // guard) — the backend itself only enforces this at the en-route
  // transition, which meant a helper could accept a job, only to hit
  // HELPER_BUSY the moment they tried to head out. Surfacing it up front at
  // Accept-time instead avoids that dead end.
  const [busy, setBusy] = useState(false);
  // Counter-offer is a distinct third path, not yet live on the backend
  // (see PRICE_NEGOTIATION_BACKEND_SPEC.md) — kept as its own state so
  // opening it doesn't disturb the accept/decline error state, and so a
  // sent counter can show its own quiet "waiting on the customer" screen
  // instead of acting like Accept did (which navigates away immediately).
  const [countering, setCountering] = useState(false);
  const [counterPrice, setCounterPrice] = useState('');
  const [counterError, setCounterError] = useState<string | null>(null);
  const [counterSent, setCounterSent] = useState(false);
  // Pauses polling once the helper has tapped accept/decline — respond()
  // navigates away right after, so there's nothing left here to poll for.
  const actingOrDone = useRef(false);

  // Polls while this pending offer sits on screen — if the customer cancels,
  // or (auto-match) another helper accepts first, 'status' moves off
  // 'matched'/'requested' entirely. Catches that live instead of only
  // discovering it when the helper taps Accept and the call fails.
  useEffect(() => {
    if (!accessToken || !bookingId) return;
    let cancelled = false;

    function load() {
      getBooking(bookingId!, accessToken!)
        .then((b) => {
          if (cancelled || actingOrDone.current) return;
          // Once a counter is sent, check this helper's own offer before the
          // generic status gate below — accepting a counter-offer advances
          // the booking straight from 'matched' to 'accepted', which the
          // generic check would otherwise misread as the job having been
          // cancelled or taken by someone else, masking the actual win.
          if (counterSent) {
            const myOffer = b.offers.find((o) => o.helper_id === profile?.id);
            if (myOffer?.status === 'accepted') {
              clearOutstandingCounterOffer();
              navigate(`/helper/job-won/${bookingId}`);
              return;
            }
            if (myOffer && ['declined', 'superseded', 'expired'].includes(myOffer.status)) {
              clearOutstandingCounterOffer();
              navigate('/helper/not-chosen');
              return;
            }
          }
          if (b.status !== 'matched' && b.status !== 'requested') {
            setBooking(null);
            setError('This job is no longer available — it may have been cancelled or taken by another helper.');
            return;
          }
          setBooking(b);
          // Landing on this screen for the exact job the bell is tracking —
          // via the bell's own "View", the Home card, or a direct link —
          // counts as having seen the alert, so its badge doesn't keep
          // showing once the helper is already looking right at it.
          const pjCtx = pendingJobCtxRef.current;
          if (pjCtx?.pendingJob?.id === b.id) pjCtx.markSeen();
        })
        .catch((err) => {
          if (cancelled || actingOrDone.current) return;
          setBooking(null);
          setError(
            err instanceof ApiError && (err.status === 403 || err.status === 404)
              ? 'This job is no longer available — it may have been cancelled.'
              : err instanceof ApiError
                ? err.message
                : 'Could not load this job. Please try again.'
          );
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
        });
    }

    hasActiveJob(accessToken).then((b) => !cancelled && setBusy(b)).catch(() => {});

    load();
    const timer = window.setInterval(() => {
      if (!actingOrDone.current && document.visibilityState === 'visible') load();
    }, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [accessToken, bookingId, counterSent, profile?.id, navigate]);

  async function respond(action: 'accept' | 'decline') {
    if (!accessToken || !bookingId || acting) return;
    actingOrDone.current = true;
    setActing(true);
    setError(null);
    setPayoutRequired(false);
    try {
      if (action === 'accept') {
        const stillBusy = await hasActiveJob(accessToken);
        if (stillBusy) {
          setBusy(true);
          setError('You have an active job in progress — finish it before accepting a new one.');
          actingOrDone.current = false;
          return;
        }
      }
      const result = action === 'accept' ? await acceptBooking(bookingId, accessToken) : await declineBooking(bookingId, accessToken);
      if (action === 'decline') {
        navigate('/helper/home');
        return;
      }
      // Offers are first-accepted-wins: a 200 doesn't guarantee this helper
      // got it if another candidate accepted first — check helper_id against
      // our own id. [ASSUMPTION] helper_id on a booking is the helper's USER
      // id (matching customer_id's own convention), not a separate helper-
      // profile row id — unconfirmed against a real booking yet.
      if (result.helper_id === profile?.id) {
        navigate(`/helper/job-won/${bookingId}`);
      } else {
        navigate('/helper/not-chosen');
      }
    } catch (err) {
      // Didn't navigate away — the helper is still on this screen, so resume
      // polling (e.g. they're about to go add a payout account and come back).
      actingOrDone.current = false;
      setError(err instanceof ApiError ? err.message : `Could not ${action} this job. Please try again.`);
      setPayoutRequired(action === 'accept' && err instanceof ApiError && err.code === 'HELPER_PAYOUT_ACCOUNT_REQUIRED');
    } finally {
      setActing(false);
    }
  }

  async function submitCounter() {
    if (!accessToken || !bookingId || acting) return;
    const price = Number(counterPrice);
    if (!counterPrice || Number.isNaN(price) || price <= 0) {
      setCounterError('Enter a valid amount.');
      return;
    }
    if (counterRange && (price < counterRange.min || price > counterRange.max)) {
      setCounterError(`Counter-offer must be between ${formatNgn(counterRange.min)} and ${formatNgn(counterRange.max)}.`);
      return;
    }
    setActing(true);
    setCounterError(null);
    setPayoutRequired(false);
    try {
      await counterOffer(bookingId, price, accessToken);
      setCountering(false);
      setCounterSent(true);
      // Covers the case where the helper navigates away (Close, Back, or
      // just closing the app) before the customer responds — this screen's
      // own polling above only catches a decline while still mounted.
      setOutstandingCounterOffer({
        bookingId,
        proposedPrice: price,
        categoryName: booking?.category_name ?? null,
        address: booking?.address ?? '',
      });
    } catch (err) {
      // Confirmed live: counter-offer requires the same verified payout
      // account as accept does — not obvious from the endpoint's own
      // description, only from actually calling it.
      setCounterError(err instanceof ApiError ? err.message : 'Could not send your counter offer. Please try again.');
      setPayoutRequired(err instanceof ApiError && err.code === 'HELPER_PAYOUT_ACCOUNT_REQUIRED');
    } finally {
      setActing(false);
    }
  }

  if (loading) {
    return (
      <FlowScreenShell>
        <div className="flex-1 flex items-center justify-center">
          <Spinner className="w-6 h-6 text-brand" />
        </div>
      </FlowScreenShell>
    );
  }

  if (!booking) {
    return (
      <FlowScreenShell>
        <div className="px-5 md:px-8 pt-10 flex-1 flex flex-col items-center text-center">
          <p className="text-ink-soft text-base">{error ?? 'This job is no longer available.'}</p>
          <button onClick={() => navigate('/helper/home')} className="btn btn-primary w-full mt-6">
            Back to home
          </button>
        </div>
      </FlowScreenShell>
    );
  }

  // Bounds a counter-offer to ±30% of the recommended price — the backend
  // doesn't enforce a range itself, so without this a helper could send an
  // obviously-unreasonable number with no feedback until the customer sees it.
  const counterRange =
    booking.recommended_price != null && booking.recommended_price > 0
      ? { min: Math.ceil(booking.recommended_price * 0.7), max: Math.floor(booking.recommended_price * 1.3) }
      : null;

  return (
    <FlowScreenShell>
      <header className="flex items-center justify-between px-5 md:px-8 pt-4 pb-1">
        <button
          onClick={() => navigate('/helper/home')}
          aria-label="Close"
          className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink"
        >
          <X className="w-5 h-5" />
        </button>
        <span className="inline-flex items-center gap-1.5 text-ink-soft font-semibold text-sm">
          <Hourglass className="w-4 h-4" />
          New request
        </span>
        <span className="w-11 h-11" />
      </header>

      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <h1 className="font-display font-semibold text-xl text-ink">{booking.category_name ?? 'Service request'}</h1>
        <div className="text-ink-soft text-sm mt-1">
          {booking.urgency === 'urgent' ? 'Urgent' : 'Standard'} · {booking.duration_hours}h
        </div>

        <div className="bg-panel border border-line rounded-card-lg p-4 mt-5">
          <div className="flex items-center gap-2 text-ink-soft text-sm">
            <MapPin className="w-4 h-4 shrink-0" />
            {booking.address}
          </div>
          {booking.notes && <p className="text-ink text-sm mt-3">{booking.notes}</p>}
        </div>

        {(booking.customer_offer_price != null || booking.min_price != null || booking.recommended_price != null) && (
          <div className="bg-[#EDF2FC] rounded-card-lg p-4 mt-4">
            <span className="text-brand font-semibold text-sm">
              {booking.customer_offer_price != null ? "Customer's offer" : 'Fair price range'}
            </span>
            <div className="font-display font-semibold text-[28px] text-ink mt-1">
              {booking.customer_offer_price != null
                ? formatNgn(booking.customer_offer_price)
                : booking.min_price != null && booking.max_price != null
                  ? `${formatNgn(booking.min_price)} – ${formatNgn(booking.max_price)}`
                  : booking.recommended_price != null
                    ? formatNgn(booking.recommended_price)
                    : ''}
            </div>
            {booking.customer_offer_price != null && booking.min_price != null && booking.max_price != null && (
              <div className="text-ink-soft text-xs mt-1">
                Fair price range: {formatNgn(booking.min_price)} – {formatNgn(booking.max_price)}
              </div>
            )}
          </div>
        )}

        {busy && !error && (
          <div className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
            You have an active job in progress — finish it before accepting a new one. You can still decline this request.
          </div>
        )}

        {error && (
          <div className="mt-4">
            <p aria-live="polite" className="text-red-600 text-sm">{error}</p>
            {payoutRequired && (
              <button
                type="button"
                onClick={() => {
                  if (bookingId) navigate(`/helper/payout?bookingId=${encodeURIComponent(bookingId)}`);
                }}
                className="btn btn-ghost w-full mt-2"
              >
                Add and verify payout account
              </button>
            )}
          </div>
        )}

        {counterSent ? (
          <div className="mt-auto pb-8 pt-8 flex flex-col items-center text-center gap-2">
            <span className="w-11 h-11 rounded-full bg-[#EDF2FC] flex items-center justify-center text-brand">
              <Handshake className="w-5 h-5" />
            </span>
            <p className="font-semibold text-ink text-base">
              You offered {formatNgn(Number(counterPrice))}
            </p>
            <p className="text-ink-soft text-sm max-w-xs">
              Waiting for the customer to respond — we'll let you know as soon as they do.
            </p>
          </div>
        ) : countering ? (
          <div className="mt-auto pb-8 pt-8 flex flex-col gap-2.5">
            <label className="block">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold text-ink">Your price</span>
                {counterRange && (
                  <span className="text-xs text-ink-soft">
                    {formatNgn(counterRange.min)} – {formatNgn(counterRange.max)}
                  </span>
                )}
              </div>
              <div className="mt-2 flex items-center gap-2.5 bg-white border-2 border-brand rounded-2xl px-4 h-14">
                <span className="text-ink font-semibold">₦</span>
                <span className="w-px h-6 bg-line" />
                <input
                  type="number"
                  inputMode="numeric"
                  autoFocus
                  min={counterRange?.min}
                  max={counterRange?.max}
                  value={counterPrice}
                  onChange={(e) => {
                    setCounterPrice(e.target.value);
                    setCounterError(null);
                  }}
                  placeholder={booking.recommended_price?.toString() ?? ''}
                  // Hides the browser's default up/down spinner — it renders
                  // in plain grey with no way to recolor it to match the
                  // brand-blue pill it sits inside, so it's removed rather
                  // than left clashing. ₦ + typed digits is plenty for entering
                  // a price; nobody needs to click-click-click to ₦10,800.
                  className="flex-1 bg-transparent outline-none text-ink placeholder:text-ink-faint [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                />
              </div>
            </label>
            {counterError && (
              <div>
                <p aria-live="polite" className="text-red-600 text-sm">{counterError}</p>
                {payoutRequired && (
                  <button
                    type="button"
                    onClick={() => {
                      if (bookingId) navigate(`/helper/payout?bookingId=${encodeURIComponent(bookingId)}`);
                    }}
                    className="btn btn-ghost w-full mt-2"
                  >
                    Add and verify payout account
                  </button>
                )}
              </div>
            )}
            <button onClick={submitCounter} disabled={acting} className="btn btn-primary w-full disabled:opacity-60">
              {acting ? (
                <>
                  <Spinner className="w-4 h-4" /> Sending…
                </>
              ) : (
                'Send counter offer'
              )}
            </button>
            <button
              onClick={() => {
                setCountering(false);
                setCounterError(null);
              }}
              disabled={acting}
              className="text-ink-soft font-semibold text-sm disabled:opacity-60"
            >
              Cancel
            </button>
          </div>
        ) : (
          <div className="mt-auto pb-8 pt-8 flex flex-col gap-2.5">
            <button onClick={() => respond('accept')} disabled={acting || busy} className="btn btn-primary w-full disabled:opacity-60">
              {acting ? (
                <>
                  <Spinner className="w-4 h-4" /> Responding…
                </>
              ) : busy ? (
                'Finish your active job first'
              ) : (
                'Accept'
              )}
            </button>
            {!busy && (
              <button
                onClick={() => {
                  setCounterPrice(booking.recommended_price?.toString() ?? '');
                  setCountering(true);
                }}
                disabled={acting}
                className="btn btn-ghost w-full disabled:opacity-60 gap-2"
              >
                <Handshake className="w-[18px] h-[18px]" />
                Counter offer
              </button>
            )}
            <button onClick={() => respond('decline')} disabled={acting} className="text-ink-soft font-semibold text-sm disabled:opacity-60">
              Decline
            </button>
          </div>
        )}
      </div>
    </FlowScreenShell>
  );
}
