import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { X, MapPin, Hourglass } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { getBooking, getHelperBookings, acceptBooking, declineBooking, ApiError, type BookingResponse } from '@/lib/api';

const ACTIVE_HELPER_STATUSES = ['en_route', 'in_progress'] as const;

async function hasActiveJob(accessToken: string) {
  const { items } = await getHelperBookings({ page_size: 50 }, accessToken);
  return items.some((b) => ACTIVE_HELPER_STATUSES.includes(b.status as (typeof ACTIVE_HELPER_STATUSES)[number]));
}

export function HelperJobRequest() {
  const navigate = useNavigate();
  const { bookingId } = useParams<{ bookingId: string }>();
  const { accessToken, profile } = useAuth();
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
          if (b.status !== 'matched' && b.status !== 'requested') {
            setBooking(null);
            setError('This job is no longer available — it may have been cancelled or taken by another helper.');
            return;
          }
          setBooking(b);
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
  }, [accessToken, bookingId]);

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

        {(booking.min_price != null || booking.recommended_price != null) && (
          <div className="bg-[#EDF2FC] rounded-card-lg p-4 mt-4">
            <span className="text-brand font-semibold text-sm">Fair price range</span>
            <div className="font-display font-semibold text-[28px] text-ink mt-1">
              {booking.min_price != null && booking.max_price != null
                ? `₦${booking.min_price.toLocaleString()} – ₦${booking.max_price.toLocaleString()}`
                : booking.recommended_price != null
                  ? `₦${booking.recommended_price.toLocaleString()}`
                  : ''}
            </div>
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
          <button onClick={() => respond('decline')} disabled={acting} className="text-ink-soft font-semibold text-sm disabled:opacity-60">
            Decline
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
