import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Phone, MessageCircle, ShieldCheck, Siren, RefreshCw, Lock, CheckCircle2, Navigation, ShieldAlert } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { UserAvatar } from '@/components/UserAvatar';
import { useBookingRequest } from '@/context/BookingRequestContext';
import { useAuth } from '@/context/AuthContext';
import {
  getBooking,
  getBookingPaymentSummary,
  requestNoShowRematch,
  rejectFaceMismatch,
  ApiError,
  type PaymentStatus,
} from '@/lib/api';
import { notify } from '@/lib/notify';
import { JourneyMap } from '@/components/map/JourneyMap';
import { useBookingTracking } from '@/hooks/useBookingTracking';
import { formatNgn } from '@/lib/currency';
import { formatEta, formatDistance } from '@/lib/formatRoute';

export function Tracking() {
  const navigate = useNavigate();
  const { bookingId: routeBookingId } = useParams<{ bookingId?: string }>();
  const { bookingId: contextBookingId, setBookingId, selectedHelper } = useBookingRequest();
  const bookingId = routeBookingId ?? contextBookingId;
  const { accessToken } = useAuth();
  const [serverStatus, setServerStatus] = useState<'accepted' | 'en_route'>('accepted');
  const [persistentError, setPersistentError] = useState<string | null>(null);
  // Gates the "Checking live booking status" banner to before the first
  // successful poll only — it had no way to ever turn off, so it kept
  // showing "Checking..." forever even once the real status above it had
  // already loaded and settled.
  const [loaded, setLoaded] = useState(false);
  const [cancelled, setCancelled] = useState(false);
  const [pollPaused, setPollPaused] = useState(false);
  const [destination, setDestination] = useState<{ latitude: number; longitude: number } | null>(null);
  // Needed for the pay-into-escrow prompt below (amount, button label) —
  // the rest of this screen only ever needed destination/status from the
  // booking, not the whole object.
  const [agreedPrice, setAgreedPrice] = useState<number | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | null>(null);
  const [noShowBusy, setNoShowBusy] = useState(false);
  const [noShowNotice, setNoShowNotice] = useState<string | null>(null);
  const [helperVerifiedAvatarUrl, setHelperVerifiedAvatarUrl] = useState<string | null>(null);
  const [showMismatchConfirm, setShowMismatchConfirm] = useState(false);
  const [mismatchBusy, setMismatchBusy] = useState(false);
  const [mismatchError, setMismatchError] = useState<string | null>(null);
  const failures = useRef(0);
  const inFlight = useRef(false);
  const stopped = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const helperFirst = selectedHelper?.display_name.split(' ')[0] ?? 'Your helper';

  // Confirmed live 2026-12-26: the backend's WS tracking route now does a
  // real authorization check (403 for a mismatched/not-yet-en_route
  // booking) instead of 404ing outright — it's live. Only connects once
  // the booking is actually 'en_route'; a real helper GPS feed replaces
  // the one-shot "you are here" pin this screen used to show instead.
  const tracking = useBookingTracking({
    bookingId,
    bookingStatus: serverStatus,
    role: 'customer',
    accessToken,
    enabled: !cancelled,
  });

  const stopAndNavigate = useCallback((path: string) => {
    stopped.current = true;
    controller.current?.abort();
    navigate(path, { replace: true });
  }, [navigate]);

  const poll = useCallback(async () => {
    if (!accessToken || !bookingId || stopped.current || inFlight.current) return;
    inFlight.current = true;
    controller.current?.abort();
    controller.current = new AbortController();
    try {
      const booking = await getBooking(bookingId, accessToken, controller.current.signal);
      failures.current = 0;
      setPersistentError(null);
      setLoaded(true);
      setDestination({ latitude: booking.latitude, longitude: booking.longitude });
      setAgreedPrice(booking.agreed_price);
      setHelperVerifiedAvatarUrl(booking.helper_verified_avatar_url);
      const acceptedOffer =
        Array.isArray(booking.offers) &&
        booking.offers.some(
          (offer) => offer.status === 'accepted' && (!booking.helper_id || offer.helper_id === booking.helper_id)
        );
      if (booking.status === 'cancelled' || booking.status === 'disputed') {
        stopped.current = true;
        setCancelled(true);
        controller.current?.abort();
      } else if (booking.status === 'completed') {
        stopAndNavigate('/request/job-done');
      } else if (booking.status === 'in_progress') {
        stopAndNavigate(`/request/in-progress/${bookingId}`);
      } else if (booking.status === 'en_route') {
        setServerStatus((current) => {
          if (current !== 'en_route') void notify(`${helperFirst} is on the way`, { tag: `booking-${bookingId}` });
          return 'en_route';
        });
      } else if (booking.status === 'accepted' || acceptedOffer) {
        setServerStatus('accepted');
      } else if ((booking.status === 'matched' || booking.status === 'requested') && !acceptedOffer) {
        stopAndNavigate(`/request/waiting-for-helper/${bookingId}`);
      }
    } catch (err) {
      if (stopped.current || (err instanceof DOMException && err.name === 'AbortError')) return;
      failures.current += 1;
      if (failures.current >= 3) {
        setPollPaused(true);
        setPersistentError(err instanceof ApiError ? err.message : 'Could not refresh the booking status. Please try again.');
      }
    } finally {
      inFlight.current = false;
    }
  }, [accessToken, bookingId, stopAndNavigate]);

  useEffect(() => {
    stopped.current = false;
    if (routeBookingId && routeBookingId !== contextBookingId) setBookingId(routeBookingId);
    if (!accessToken || !bookingId) {
      navigate('/request/waiting-for-helper', { replace: true });
      return;
    }
    void poll();
    if (pollPaused) return;
    const timer = window.setInterval(() => void poll(), 3000);
    return () => {
      stopped.current = true;
      window.clearInterval(timer);
      controller.current?.abort();
    };
  }, [accessToken, bookingId, contextBookingId, navigate, poll, pollPaused, routeBookingId, setBookingId]);

  // Surfaces the pay-into-escrow prompt right here instead of leaving the
  // customer to discover it in the Bookings list — matches the backend's
  // own gate (helper can't go en-route until this is paid). 404s (no
  // payment record exists yet, i.e. never initiated) count as unpaid rather
  // than an error.
  useEffect(() => {
    if (!accessToken || !bookingId || serverStatus !== 'accepted' || cancelled) return;
    let active = true;
    function checkPayment() {
      getBookingPaymentSummary(bookingId!, accessToken!)
        .then((summary) => {
          if (active) setPaymentStatus(summary.payment.status);
        })
        .catch(() => {
          if (active) setPaymentStatus(null);
        });
    }
    checkPayment();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') checkPayment();
    }, 10000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [accessToken, bookingId, serverStatus, cancelled]);

  function retry() {
    failures.current = 0;
    setPersistentError(null);
    setPollPaused(false);
  }

  async function handleNoShow() {
    if (!accessToken || !bookingId) return;
    setNoShowBusy(true);
    setNoShowNotice(null);
    try {
      await requestNoShowRematch(bookingId, accessToken);
      stopAndNavigate(`/request/waiting-for-helper/${bookingId}`);
    } catch (err) {
      if (err instanceof ApiError && err.code === 'BOOKING_NO_SHOW_GRACE_ACTIVE') {
        setNoShowNotice('Your helper may still be getting ready to head over. Try again in a few minutes.');
      } else {
        setNoShowNotice(err instanceof ApiError ? err.message : 'Could not start a rematch. Please try again.');
      }
    } finally {
      setNoShowBusy(false);
    }
  }

  async function handleFaceMismatch() {
    if (!accessToken || !bookingId) return;
    setMismatchBusy(true);
    setMismatchError(null);
    try {
      await rejectFaceMismatch(bookingId, accessToken);
      stopAndNavigate('/bookings');
    } catch (err) {
      setMismatchError(err instanceof ApiError ? err.message : 'Could not report this. Please try again.');
      setMismatchBusy(false);
    }
  }

  if (cancelled) {
    return (
      <FlowScreenShell>
        <div className="px-5 md:px-8 py-8 flex-1 flex flex-col items-center justify-center text-center">
          <h1 className="font-display font-semibold text-[26px] text-ink">Booking cancelled</h1>
          <p className="text-ink-soft mt-2">This booking is no longer active.</p>
          <button onClick={() => navigate('/bookings')} className="btn btn-primary w-full mt-6">Back to bookings</button>
        </div>
      </FlowScreenShell>
    );
  }

  return (
    <FlowScreenShell>
      <div className="relative h-[280px] md:h-[320px] bg-panel-2 overflow-hidden shrink-0">
        {destination ? (
          <JourneyMap
            destination={{ ...destination, label: 'Job address' }}
            helperLocation={serverStatus === 'en_route' ? tracking.location : null}
            route={serverStatus === 'en_route' ? tracking.route : null}
            isLocationStale={serverStatus === 'en_route' ? tracking.isLocationStale : false}
            locationAgeSeconds={serverStatus === 'en_route' ? tracking.locationAgeSeconds : null}
            heightClassName="h-full"
          />
        ) : (
          <div className="absolute inset-0 flex items-center justify-center">
            <Spinner className="w-5 h-5 text-ink-faint" />
          </div>
        )}
        <button onClick={() => navigate(-1)} aria-label="Back" className="absolute left-5 top-5 w-11 h-11 rounded-full bg-white flex items-center justify-center shadow-card z-[1000]">
          <ChevronLeft className="w-5 h-5 text-ink" />
        </button>
        <button className="absolute right-5 top-5 h-11 px-[18px] rounded-full bg-white flex items-center gap-2 shadow-card text-brand font-bold text-sm z-[1000]">
          <Phone className="w-4 h-4" /> Call
        </button>
      </div>

      <div className="flex-1 flex flex-col bg-panel rounded-t-[28px] -mt-7 relative px-5 md:px-8 pt-5 pb-8">
        <div className="w-10 h-1 rounded-full bg-line mx-auto mb-4" />
        <div className="flex items-center gap-3">
          {selectedHelper && (
            <UserAvatar
              src={selectedHelper.avatar_url}
              seed={selectedHelper.helper_id}
              name={selectedHelper.display_name}
              className="w-14 h-14 rounded-full object-cover shrink-0"
            />
          )}
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-semibold text-xl text-ink truncate">
              {serverStatus === 'en_route' ? `${helperFirst} is on the way` : `${helperFirst} accepted`}
            </h1>
            <div className="text-ink-soft text-sm mt-0.5">
              {serverStatus === 'en_route' ? 'Status confirmed by the live booking.' : 'Waiting for helper to mark en-route.'}
            </div>
          </div>
          {selectedHelper && (
            <button onClick={() => bookingId && navigate(`/chat/${bookingId}`)} aria-label="Message" className="w-11 h-11 rounded-full bg-panel-2 flex items-center justify-center text-ink shrink-0">
              <MessageCircle className="w-5 h-5" />
            </button>
          )}
        </div>

        {serverStatus === 'en_route' && tracking.route && (
          <div
            data-testid="tracking-eta-card"
            className="bg-[#EDF2FC] rounded-card-lg p-4 mt-5 flex items-center gap-3"
          >
            <Navigation className="w-5 h-5 text-brand shrink-0" aria-hidden="true" />
            <div>
              <div className="text-xs font-medium text-ink-soft">Estimated arrival</div>
              <div className="font-display font-semibold text-lg text-ink">
                {formatEta(tracking.route.duration_seconds)} · {formatDistance(tracking.route.distance_meters)}
              </div>
            </div>
          </div>
        )}

        {serverStatus === 'en_route' && (
          <div className="bg-panel-2 border border-line rounded-card-lg p-4 mt-5">
            <div className="flex items-center gap-3">
              {helperVerifiedAvatarUrl ? (
                <img
                  src={helperVerifiedAvatarUrl}
                  alt="Your verified helper"
                  className="w-12 h-12 rounded-full object-cover shrink-0 border-2 border-brand"
                />
              ) : (
                <ShieldCheck className="w-6 h-6 text-ink-faint shrink-0" />
              )}
              <div className="flex-1 min-w-0">
                <p className="text-ink font-semibold text-sm">Check it's really {helperFirst}</p>
                <p className="text-ink-soft text-xs mt-0.5">
                  {helperVerifiedAvatarUrl
                    ? "Compare this ID-verified photo to whoever arrives at your door."
                    : "This helper hasn't completed ID verification, so there's no photo to compare against."}
                </p>
              </div>
            </div>

            {mismatchError && <p aria-live="polite" className="text-red-600 text-xs mt-3">{mismatchError}</p>}

            {showMismatchConfirm ? (
              <div className="mt-3">
                <p className="text-ink text-xs font-medium">
                  This cancels the job and refunds you in full. Only do this if the person at your door doesn't
                  match.
                </p>
                <div className="flex gap-2 mt-2.5">
                  <button
                    onClick={handleFaceMismatch}
                    disabled={mismatchBusy}
                    className="btn btn-danger flex-1 text-sm disabled:opacity-60"
                  >
                    {mismatchBusy ? <Spinner className="w-4 h-4" /> : "Doesn't match, reject"}
                  </button>
                  <button
                    onClick={() => setShowMismatchConfirm(false)}
                    disabled={mismatchBusy}
                    className="btn btn-ghost flex-1 text-sm"
                  >
                    Never mind
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setShowMismatchConfirm(true)}
                className="mt-3 flex items-center gap-1.5 text-danger font-semibold text-xs"
              >
                <ShieldAlert className="w-3.5 h-3.5" /> This doesn't look right
              </button>
            )}
          </div>
        )}

        {persistentError ? (
          <div className="bg-red-50 rounded-card-lg p-4 mt-5">
            <div className="flex items-center gap-2 text-red-700"><RefreshCw className="w-4 h-4" /><span className="font-semibold text-sm">Status unavailable</span></div>
            <p aria-live="polite" className="text-red-700 text-sm mt-1">{persistentError}</p>
            <button onClick={retry} className="btn btn-primary w-full mt-3">Retry</button>
          </div>
        ) : !loaded || (serverStatus === 'en_route' && !tracking.route) ? (
          <div className="bg-[#EDF2FC] rounded-card-lg p-3.5 flex items-center gap-3 mt-5">
            <ShieldCheck className="w-5 h-5 text-brand shrink-0" />
            <p className="text-ink-soft text-sm flex items-center gap-2">
              <Spinner className="w-4 h-4" />
              {!loaded
                ? 'Checking live booking status'
                : tracking.connectionState === 'error'
                  ? `Live tracking unavailable${tracking.lastError ? `: ${tracking.lastError.detail}` : '.'}`
                  : tracking.connectionState === 'reconnecting'
                    ? 'Reconnecting to live tracking…'
                    : tracking.connectionState === 'connected'
                      ? "Connected · waiting for your helper's first GPS update…"
                      : 'Waiting for live helper GPS route…'}
            </p>
          </div>
        ) : null}

        {serverStatus === 'accepted' && loaded && (
          <div className="bg-panel-2 border border-line rounded-card-lg p-4 mt-5">
            {paymentStatus === 'paid' ? (
              <>
                <div className="flex items-center gap-2.5 text-emerald-700 font-semibold text-sm">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Escrow funded{agreedPrice != null ? ` (${formatNgn(agreedPrice)})` : ''} · waiting for{' '}
                    {helperFirst} to head over
                  </span>
                </div>
                <p className="text-ink-soft text-xs mt-1.5">
                  Your payment is held safely until you confirm the job is done.
                </p>
                {noShowNotice && <p aria-live="polite" className="text-amber-700 text-xs mt-2">{noShowNotice}</p>}
                <button
                  onClick={handleNoShow}
                  disabled={noShowBusy}
                  className="mt-2 text-brand font-semibold text-xs disabled:opacity-50"
                >
                  {noShowBusy ? 'Checking…' : "Helper taking too long? Find me another helper"}
                </button>
              </>
            ) : (
              <>
                <div className="flex items-center gap-2 text-ink font-semibold text-sm">
                  <Lock className="w-4 h-4 text-brand shrink-0" />
                  <span>Fund escrow to dispatch {helperFirst}</span>
                </div>
                <p className="text-ink-soft text-xs mt-1">
                  Pay into escrow now so your helper can head over. Funds are only released after you confirm the
                  job is done.
                </p>
                {bookingId && (
                  <button
                    onClick={() => navigate(`/request/review/${encodeURIComponent(bookingId)}`)}
                    className="btn btn-primary w-full mt-3 gap-2"
                  >
                    <Lock className="w-4 h-4" />
                    Pay{agreedPrice != null ? ` ${formatNgn(agreedPrice)}` : ''} into escrow
                  </button>
                )}
              </>
            )}
          </div>
        )}

        <div className="mt-auto pt-8 flex items-center justify-center gap-5">
          <button onClick={() => navigate('/request/safety')} className="flex items-center gap-1.5 text-ink-soft font-semibold text-sm"><Siren className="w-4 h-4" /> Safety</button>
          <button onClick={() => navigate('/request/cancel')} className="text-danger font-semibold text-sm">Cancel booking</button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
