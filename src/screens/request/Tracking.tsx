import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Phone, MessageCircle, ShieldCheck, Siren, RefreshCw } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useBookingRequest } from '@/context/BookingRequestContext';
import { useAuth } from '@/context/AuthContext';
import { getBooking, ApiError } from '@/lib/api';

export function Tracking() {
  const navigate = useNavigate();
  const { bookingId: routeBookingId } = useParams<{ bookingId?: string }>();
  const { bookingId: contextBookingId, setBookingId, selectedHelper } = useBookingRequest();
  const bookingId = routeBookingId ?? contextBookingId;
  const { accessToken } = useAuth();
  const [serverStatus, setServerStatus] = useState<'accepted' | 'en_route'>('accepted');
  const [persistentError, setPersistentError] = useState<string | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const [pollPaused, setPollPaused] = useState(false);
  const failures = useRef(0);
  const inFlight = useRef(false);
  const stopped = useRef(false);
  const controller = useRef<AbortController | null>(null);
  const helperFirst = selectedHelper?.display_name.split(' ')[0] ?? 'Your helper';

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
        setServerStatus('en_route');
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

  function retry() {
    failures.current = 0;
    setPersistentError(null);
    setPollPaused(false);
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
        <div className="absolute inset-0 opacity-60">
          <div className="absolute left-0 right-0 top-[30%] h-4 bg-white" />
          <div className="absolute left-0 right-0 top-[66%] h-3 bg-white" />
          <div className="absolute top-0 bottom-0 left-[28%] w-3.5 bg-white" />
          <div className="absolute top-0 bottom-0 left-[70%] w-4 bg-white" />
        </div>
        <button onClick={() => navigate(-1)} aria-label="Back" className="absolute left-5 top-5 w-11 h-11 rounded-full bg-white flex items-center justify-center shadow-card">
          <ChevronLeft className="w-5 h-5 text-ink" />
        </button>
        <button className="absolute right-5 top-5 h-11 px-[18px] rounded-full bg-white flex items-center gap-2 shadow-card text-brand font-bold text-sm">
          <Phone className="w-4 h-4" /> Call
        </button>
      </div>

      <div className="flex-1 flex flex-col bg-panel rounded-t-[28px] -mt-7 relative px-5 md:px-8 pt-5 pb-8">
        <div className="w-10 h-1 rounded-full bg-line mx-auto mb-4" />
        <div className="flex items-center gap-3">
          {selectedHelper && <img src={selectedHelper.avatar_url} alt="" className="w-14 h-14 rounded-full object-cover shrink-0" />}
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

        {persistentError ? (
          <div className="bg-red-50 rounded-card-lg p-4 mt-5">
            <div className="flex items-center gap-2 text-red-700"><RefreshCw className="w-4 h-4" /><span className="font-semibold text-sm">Status unavailable</span></div>
            <p aria-live="polite" className="text-red-700 text-sm mt-1">{persistentError}</p>
            <button onClick={retry} className="btn btn-primary w-full mt-3">Retry</button>
          </div>
        ) : (
          <div className="bg-[#EDF2FC] rounded-card-lg p-3.5 flex items-center gap-3 mt-5">
            <ShieldCheck className="w-5 h-5 text-brand shrink-0" />
            <p className="text-ink-soft text-sm flex items-center gap-2"><Spinner className="w-4 h-4" /> Checking live booking status</p>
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
