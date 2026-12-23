import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Clock3, RefreshCw, Handshake } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { UserAvatar } from '@/components/UserAvatar';
import { useAuth } from '@/context/AuthContext';
import { useBookingRequest } from '@/context/BookingRequestContext';
import {
  getBooking,
  acceptCounterOffer,
  declineCounterOffer,
  ApiError,
  type BookingResponse,
  type BookingOfferSummary,
} from '@/lib/api';
import { formatNgn } from '@/lib/currency';

export function WaitingForHelper() {
  const navigate = useNavigate();
  const { bookingId: routeBookingId } = useParams<{ bookingId?: string }>();
  const { accessToken } = useAuth();
  const { bookingId: contextBookingId, setBookingId, selectedHelper } = useBookingRequest();
  const bookingId = routeBookingId ?? contextBookingId;
  const [persistentError, setPersistentError] = useState<string | null>(null);
  const [cancelled, setCancelled] = useState(false);
  const [pollPaused, setPollPaused] = useState(false);
  const [counterOffers, setCounterOffers] = useState<BookingOfferSummary[]>([]);
  const [respondingOfferId, setRespondingOfferId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const failures = useRef(0);
  const inFlight = useRef(false);
  const stopped = useRef(false);
  const controller = useRef<AbortController | null>(null);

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
      const booking: BookingResponse = await getBooking(bookingId, accessToken, controller.current.signal);
      failures.current = 0;
      setPersistentError(null);
      const acceptedOffer =
        Array.isArray(booking.offers) &&
        booking.offers.some(
          (offer) => offer.status === 'accepted' && (!booking.helper_id || offer.helper_id === booking.helper_id)
        );
      // Every helper's counter, not just the originally-selected one — in
      // 'auto' matching mode multiple candidates can each counter
      // independently, and only showing one risked acting on (or hiding) the
      // wrong offer. A counter moves an offer to 'countered', never
      // 'pending', which previously made this screen read "no pending offer"
      // as "nobody's available" and bounce the customer to /request/no-helpers
      // while a real counter was sitting there waiting on them.
      const liveCounterOffers = Array.isArray(booking.offers)
        ? booking.offers.filter(
            (offer): offer is BookingOfferSummary & { proposed_price: number } =>
              offer.status === 'countered' && offer.proposed_price != null
          )
        : [];
      const hasActionableOffer =
        Array.isArray(booking.offers) &&
        booking.offers.some((offer) => offer.status === 'pending' || offer.status === 'countered');

      if (booking.status === 'cancelled' || booking.status === 'disputed') {
        stopped.current = true;
        setCancelled(true);
        controller.current?.abort();
        return;
      }

      if (booking.status === 'accepted' || booking.status === 'en_route' || booking.status === 'in_progress' || acceptedOffer) {
        // Once accepted, stop making the customer babysit a polling screen —
        // send them back to Home, where the active-booking card (and Bookings'
        // "pending jobs" list) is how they check status from here, any time
        // they want, rather than being forced to watch it update live.
        stopAndNavigate('/home');
        return;
      }
      if (booking.status === 'completed') {
        stopAndNavigate('/request/job-done');
        return;
      }
      setCounterOffers(liveCounterOffers);
      if ((booking.status === 'matched' || booking.status === 'requested') && !hasActionableOffer) {
        stopAndNavigate('/request/no-helpers');
      }
    } catch (err) {
      if (stopped.current || (err instanceof DOMException && err.name === 'AbortError')) return;
      failures.current += 1;
      if (failures.current >= 3) {
        setPollPaused(true);
        setPersistentError(err instanceof ApiError ? err.message : 'Could not check the booking. Please try again.');
      }
    } finally {
      inFlight.current = false;
    }
  }, [accessToken, bookingId, stopAndNavigate]);

  useEffect(() => {
    stopped.current = false;
    if (routeBookingId && routeBookingId !== contextBookingId) setBookingId(routeBookingId);
    if (!accessToken || !bookingId) {
      navigate('/request/no-helpers', { replace: true });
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

  async function acceptCounter(offer: BookingOfferSummary) {
    if (!accessToken || !bookingId || respondingOfferId) return;
    setActionError(null);
    setRespondingOfferId(offer.id);
    try {
      const result = await acceptCounterOffer(bookingId, offer.id, accessToken);
      if (['accepted', 'en_route', 'in_progress'].includes(result.status)) {
        stopAndNavigate(`/request/tracking/${bookingId}`);
      } else {
        setActionError('Could not confirm this offer. Please try again.');
        setRespondingOfferId(null);
      }
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not accept this offer. Please try again.');
      setRespondingOfferId(null);
    }
  }

  async function declineCounter(offer: BookingOfferSummary) {
    if (!accessToken || !bookingId || respondingOfferId) return;
    setActionError(null);
    setRespondingOfferId(offer.id);
    try {
      await declineCounterOffer(bookingId, offer.id, accessToken);
      setCounterOffers((current) => current.filter((o) => o.id !== offer.id));
      // Immediately re-check the booking's resulting state (reverts to
      // 'requested' if no other offers remain, per the endpoint's own
      // description) instead of waiting for the next 3s poll tick — poll()
      // already redirects to /request/no-helpers once no actionable offer
      // is left.
      void poll();
    } catch (err) {
      setActionError(err instanceof ApiError ? err.message : 'Could not decline this offer. Please try again.');
    } finally {
      setRespondingOfferId(null);
    }
  }

  if (!bookingId || !accessToken) return null;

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

  const helperFirst = selectedHelper?.display_name.split(' ')[0] ?? 'your helper';

  return (
    <FlowScreenShell>
      <header className="flex items-center justify-between px-5 md:px-8 pt-4 pb-1">
        <button onClick={() => stopAndNavigate('/bookings')} aria-label="Back" className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink">
          <ChevronLeft className="w-5 h-5" />
        </button>
        <span className="font-bold text-ink">Waiting for helper</span>
        <span className="w-11 h-11" />
      </header>
      <div className="px-5 md:px-8 pt-10 flex-1 flex flex-col items-center text-center">
        {selectedHelper && (
          <UserAvatar
            src={selectedHelper.avatar_url}
            seed={selectedHelper.helper_id}
            name={selectedHelper.display_name}
            className="w-20 h-20 rounded-full object-cover"
          />
        )}
        <div className="w-14 h-14 rounded-full bg-[#EDF2FC] flex items-center justify-center mt-5">
          {persistentError ? <RefreshCw className="w-6 h-6 text-brand" /> : <Clock3 className="w-6 h-6 text-brand" />}
        </div>
        <h1 className="font-display font-semibold text-[26px] leading-[30px] text-ink mt-4">
          {counterOffers.length > 0 ? `${helperFirst} proposed a new price` : `Waiting for ${helperFirst}`}
        </h1>
        <p className="text-ink-soft text-base mt-2 max-w-xs">
          {counterOffers.length > 0
            ? "Accept to confirm the job at this price, or decline and we'll keep looking."
            : `An offer was sent. We'll only move forward after ${helperFirst} accepts.`}
        </p>
        {persistentError ? (
          <div className="mt-6 w-full">
            <p aria-live="polite" className="text-red-600 text-sm">{persistentError}</p>
            <button onClick={retry} className="btn btn-primary w-full mt-3">Retry</button>
          </div>
        ) : counterOffers.length > 0 ? (
          <div className="mt-6 w-full flex flex-col gap-3 text-left">
            {counterOffers.map((offer) => {
              const busy = respondingOfferId !== null;
              const thisBusy = respondingOfferId === offer.id;
              return (
                <div key={offer.id} className="bg-panel border-2 border-ai rounded-card-lg p-4">
                  <span className="inline-flex items-center gap-1 bg-ai/10 text-ai text-xs font-medium px-2 h-6 rounded-full mb-3">
                    <Handshake className="w-3.5 h-3.5" />
                    Countered your offer
                  </span>
                  <div className="font-display font-semibold text-2xl text-ink">
                    {formatNgn(offer.proposed_price!)}
                  </div>
                  <button
                    onClick={() => void acceptCounter(offer)}
                    disabled={busy}
                    className="h-11 px-[18px] rounded-full bg-ai text-white text-sm font-bold disabled:opacity-60 w-full mt-3"
                  >
                    {thisBusy ? 'Accepting…' : `Accept ${formatNgn(offer.proposed_price!)}`}
                  </button>
                  <button
                    onClick={() => void declineCounter(offer)}
                    disabled={busy}
                    className="text-danger font-semibold text-sm mt-2 w-full disabled:opacity-60"
                  >
                    Decline
                  </button>
                </div>
              );
            })}
            {actionError && <p aria-live="polite" className="text-red-600 text-xs">{actionError}</p>}
          </div>
        ) : (
          <div className="mt-6 flex items-center gap-2 text-ink-soft text-sm">
            <Clock3 className="w-4 h-4 text-brand" />
            Checking for a response…
          </div>
        )}
      </div>
    </FlowScreenShell>
  );
}
