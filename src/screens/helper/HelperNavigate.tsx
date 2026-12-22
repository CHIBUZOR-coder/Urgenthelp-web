import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Phone, MessageCircle } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { getBooking, markBookingEnRoute, startBooking, ApiError, type BookingResponse, type BookingStatus } from '@/lib/api';
import { BookingMap } from '@/components/map/BookingMap';

export function HelperNavigate() {
  const navigate = useNavigate();
  const { bookingId } = useParams<{ bookingId: string }>();
  const { accessToken } = useAuth();
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // One-shot position, not live-tracked — there's no backend endpoint to
  // push a helper's live location against a booking (confirmed against the
  // live API spec), so this is just "where you are now" context, not a
  // moving dot.
  const [myPosition, setMyPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  // Guards against React StrictMode's dev-mode double-invoke firing this
  // effect's network call twice and racing itself.
  const enRouteFired = useRef(false);

  // Reaching this screen is the "I'm heading there now" moment — fire
  // en-route immediately rather than requiring a separate confirmation tap.
  // Best-effort only: if this fails (race, network blip), onArrived below
  // re-checks the real status and recovers instead of assuming it worked.
  // The one case that can't recover: the customer cancelled moments ago —
  // the backend revokes the helper's access entirely on cancel (confirmed
  // live: a direct fetch 403s with "You do not have access to this
  // booking"), so both calls below fail and there's nothing to show. Surface
  // that clearly instead of leaving "Loading address…" up forever.
  useEffect(() => {
    if (!accessToken || !bookingId || enRouteFired.current) return;
    enRouteFired.current = true;
    markBookingEnRoute(bookingId, accessToken)
      .then(setBooking)
      .catch((enRouteErr) => {
        // Live backend now requires escrow payment before a helper can go
        // en-route (confirmed 2026-12-22: 402 here until the customer pays).
        // HelperJobWon already gates "Navigate there" on that, so reaching
        // this screen before payment should be rare, but bounce back there
        // instead of showing a raw/misleading error if it happens anyway.
        if (enRouteErr instanceof ApiError && enRouteErr.status === 402) {
          navigate(`/helper/job-won/${encodeURIComponent(bookingId)}`, { replace: true });
          return;
        }
        return getBooking(bookingId, accessToken)
          .then(setBooking)
          .catch((err) => {
            setError(
              err instanceof ApiError && (err.status === 403 || err.status === 404)
                ? 'This job is no longer available — it may have been cancelled.'
                : 'Could not load this job. Please try again.'
            );
          });
      });
  }, [accessToken, bookingId, navigate]);

  useEffect(() => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => setMyPosition({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => {},
      { timeout: 4000 }
    );
  }, []);

  // No backend concept of an arrival code (POST .../start takes no body) —
  // "I've arrived" starts the job directly instead of going through a code
  // screen. Re-checks the booking's real status first rather than trusting
  // the mount effect above already got it to 'en_route' — that assumption
  // was the actual bug: when the en-route call silently failed, this button
  // jumped straight to 'start', which the backend correctly rejects as an
  // invalid 'accepted' → 'in_progress' transition.
  async function onArrived() {
    if (!accessToken || !bookingId || starting) return;
    setError(null);
    setStarting(true);
    try {
      const current = await getBooking(bookingId, accessToken);
      let status: BookingStatus = current.status;
      if (status === 'accepted') {
        const updated = await markBookingEnRoute(bookingId, accessToken);
        status = updated.status;
      }
      if (status !== 'in_progress') {
        await startBooking(bookingId, accessToken);
      }
      navigate(`/helper/job-in-progress/${bookingId}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 402) {
        navigate(`/helper/job-won/${encodeURIComponent(bookingId)}`, { replace: true });
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Could not start the job. Please try again.');
    } finally {
      setStarting(false);
    }
  }

  // The mount effect above couldn't load the booking at all (not just still
  // loading) — most likely it was cancelled. Show that plainly instead of a
  // permanent "Loading address…" with a broken form underneath.
  if (!booking && error) {
    return (
      <FlowScreenShell>
        <div className="px-5 md:px-8 pt-10 flex-1 flex flex-col items-center text-center">
          <p className="text-ink-soft text-base">{error}</p>
          <button onClick={() => navigate('/helper/home')} className="btn btn-primary w-full mt-6">
            Back to home
          </button>
        </div>
      </FlowScreenShell>
    );
  }

  return (
    <FlowScreenShell>
      <div className="relative h-[280px] md:h-[320px] bg-panel-2 overflow-hidden shrink-0">
        {booking ? (
          <BookingMap
            destination={{ latitude: booking.latitude, longitude: booking.longitude, label: booking.address }}
            you={myPosition}
            accessToken={accessToken}
            heightClassName="h-full"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Spinner className="w-5 h-5 text-ink-faint" />
          </div>
        )}
        <button
          onClick={() => navigate('/helper/home')}
          aria-label="Back"
          className="absolute left-5 top-5 w-11 h-11 rounded-full bg-white flex items-center justify-center shadow-card z-[1000]"
        >
          <ChevronLeft className="w-5 h-5 text-ink" />
        </button>
        <button className="absolute right-5 top-5 h-11 px-[18px] rounded-full bg-white flex items-center gap-2 shadow-card text-brand font-bold text-sm z-[1000]">
          <Phone className="w-4 h-4" />
          Call
        </button>
      </div>

      <div className="flex-1 flex flex-col bg-panel rounded-t-[28px] -mt-7 relative px-5 md:px-8 pt-5 pb-8">
        <div className="w-10 h-1 rounded-full bg-line mx-auto mb-4" />
        <div className="flex items-center gap-3">
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-semibold text-xl text-ink truncate">
              {booking ? booking.address : 'Loading address…'}
            </h1>
            <div className="text-ink-soft text-sm mt-0.5">{booking?.category_name ?? ''}</div>
          </div>
          <button
            onClick={() => bookingId && navigate(`/helper/chat/${bookingId}`)}
            aria-label="Message"
            className="w-11 h-11 rounded-full bg-panel-2 flex items-center justify-center text-ink shrink-0"
          >
            <MessageCircle className="w-5 h-5" />
          </button>
        </div>

        {error && <p aria-live="polite" className="text-red-600 text-sm mt-4">{error}</p>}

        <div className="mt-auto pt-8">
          <button onClick={onArrived} disabled={starting} className="btn btn-primary w-full disabled:opacity-60">
            {starting ? (
              <>
                <Spinner className="w-4 h-4" /> Starting…
              </>
            ) : (
              "I've arrived"
            )}
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
