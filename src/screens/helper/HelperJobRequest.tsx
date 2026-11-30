import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { X, MapPin, Hourglass } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { getBooking, acceptBooking, declineBooking, ApiError, type BookingResponse } from '@/lib/api';

export function HelperJobRequest() {
  const navigate = useNavigate();
  const { bookingId } = useParams<{ bookingId: string }>();
  const { accessToken, profile } = useAuth();
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [acting, setActing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [payoutRequired, setPayoutRequired] = useState(false);

  useEffect(() => {
    if (!accessToken || !bookingId) return;
    getBooking(bookingId, accessToken)
      .then(setBooking)
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load this job. Please try again.'))
      .finally(() => setLoading(false));
  }, [accessToken, bookingId]);

  async function respond(action: 'accept' | 'decline') {
    if (!accessToken || !bookingId || acting) return;
    setActing(true);
    setError(null);
    setPayoutRequired(false);
    try {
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
          <button onClick={() => respond('accept')} disabled={acting} className="btn btn-primary w-full disabled:opacity-60">
            {acting ? (
              <>
                <Spinner className="w-4 h-4" /> Responding…
              </>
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
