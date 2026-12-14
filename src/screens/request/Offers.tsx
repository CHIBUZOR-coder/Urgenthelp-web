import { useEffect, useRef, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { Info, Sparkles, Star, BadgeCheck, RefreshCw, Handshake } from 'lucide-react';
import { useBookingRequest } from '@/context/BookingRequestContext';
import { useAuth } from '@/context/AuthContext';
import { UserAvatar } from '@/components/UserAvatar';
import {
  selectHelper as selectHelperApi,
  acceptCounterOffer,
  declineCounterOffer,
  getBooking,
  ApiError,
  type BookingOfferSummary,
} from '@/lib/api';
import type { MatchCandidate } from '@/types';

function StepHeader() {
  const navigate = useNavigate();
  return (
    <header className="flex items-center justify-between px-5 md:px-8 pt-4 pb-1 max-w-5xl mx-auto w-full">
      <button
        onClick={() => navigate(-1)}
        aria-label="Back"
        className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink shrink-0"
      >
        ←
      </button>
      <div className="text-center">
        <div className="font-display font-semibold text-[18px] tracking-[-0.0111em] text-ink">Your offers</div>
        <div className="text-xs text-ink-soft font-medium">Deep clean · Sat 4 Oct</div>
      </div>
      <span className="w-11 h-11 shrink-0" />
    </header>
  );
}

export function Offers() {
  const { candidates, priceRange, bookingId } = useBookingRequest();
  const { accessToken } = useAuth();
  // Keyed by helper_id — the booking's live offer list is what can move to
  // 'countered' (live on the backend as of 2026-12-13); `candidates` itself
  // is a one-time snapshot from the initial match, so this polls the real
  // booking to catch a counter arriving while the customer is sitting here.
  const [offersByHelperId, setOffersByHelperId] = useState<Record<string, BookingOfferSummary>>({});
  const inFlight = useRef(false);

  useEffect(() => {
    if (!accessToken || !bookingId) return;
    let cancelled = false;

    async function poll() {
      if (inFlight.current) return;
      inFlight.current = true;
      try {
        const booking = await getBooking(bookingId!, accessToken!);
        if (cancelled) return;
        if (booking.status !== 'matched' && booking.status !== 'requested') return;
        setOffersByHelperId(Object.fromEntries(booking.offers.map((o) => [o.helper_id, o])));
      } catch {
        // Best-effort — the candidate cards still work from the initial
        // snapshot even if a poll fails.
      } finally {
        inFlight.current = false;
      }
    }

    void poll();
    const timer = window.setInterval(poll, 4000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [accessToken, bookingId]);

  return (
    <div className="min-h-screen bg-surface">
      <StepHeader />
      <div className="max-w-5xl mx-auto px-5 md:px-8 pt-3 pb-10">
        <div className="bg-[#EDF2FC] rounded-card-lg p-3.5 flex items-center gap-3">
          <Info className="w-5 h-5 text-brand shrink-0" />
          <div>
            <div className="font-semibold text-sm text-brand">
              Fair price: ₦{(priceRange?.minimum ?? 18000).toLocaleString()} – ₦{(priceRange?.maximum ?? 24000).toLocaleString()}
            </div>
            <div className="text-xs text-ink-soft mt-0.5">Prices can't change once you choose.</div>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 mt-4">
          {candidates.map((offer, i) => (
            <OfferCard key={offer.helper_id} offer={offer} best={i === 0} liveOffer={offersByHelperId[offer.helper_id]} />
          ))}
        </div>

        <div className="flex justify-center mt-5">
          <Link
            to="/request/no-helpers"
            className="h-11 px-[18px] rounded-full border border-line bg-panel text-brand text-sm font-bold flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" />
            Ask for more offers
          </Link>
        </div>
      </div>
    </div>
  );
}

// Every candidate shows the same booking-level recommended price (the
// backend has no per-candidate pricing), so it's within range by
// construction — no per-offer price comparison to make anymore.
const PRICE_NOTE = { text: 'Within fair range', className: 'text-brand' };

function OfferCard({
  offer,
  best,
  liveOffer,
}: {
  offer: MatchCandidate;
  best: boolean;
  liveOffer?: BookingOfferSummary;
}) {
  const navigate = useNavigate();
  const { bookingId, selectHelper } = useBookingRequest();
  const { accessToken } = useAuth();
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const countered = liveOffer?.status === 'countered' && liveOffer.proposed_price != null;

  function afterAssigned(status: string) {
    selectHelper(offer);
    if (status === 'matched') {
      navigate(`/request/waiting-for-helper/${bookingId}`);
    } else if (['accepted', 'en_route', 'in_progress'].includes(status)) {
      navigate(`/request/tracking/${bookingId}`);
    } else {
      setError('This helper is no longer available. Please choose another.');
      setChoosing(false);
    }
  }

  async function choose() {
    if (!accessToken || !bookingId || choosing) return;
    setError(null);
    setChoosing(true);
    try {
      const result = await selectHelperApi(bookingId, offer.helper_id, accessToken);
      afterAssigned(result.status);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not select this helper. Please try again.');
      setChoosing(false);
    }
  }

  async function acceptCounter() {
    if (!accessToken || !bookingId || !liveOffer || choosing) return;
    setError(null);
    setChoosing(true);
    try {
      const result = await acceptCounterOffer(bookingId, liveOffer.id, accessToken);
      afterAssigned(result.status);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not accept this offer. Please try again.');
      setChoosing(false);
    }
  }

  async function declineCounter() {
    if (!accessToken || !bookingId || !liveOffer || choosing) return;
    setError(null);
    setChoosing(true);
    try {
      await declineCounterOffer(bookingId, liveOffer.id, accessToken);
      // Booking reverts to 'requested' if no other offers remain (per the
      // endpoint's own description) — either way there's nothing left to
      // show on *this* card, so just drop back into the normal flow;
      // Offers.tsx's own poll picks up whatever the booking's real state is.
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not decline this offer. Please try again.');
    } finally {
      setChoosing(false);
    }
  }

  function view() {
    selectHelper(offer);
    navigate(`/request/helper/${offer.helper_id}`);
  }

  return (
    <div className={`bg-panel rounded-card-lg p-4 ${countered ? 'border-2 border-ai' : best ? 'border-2 border-brand' : 'border border-line'}`}>
      {countered ? (
        <span className="inline-flex items-center gap-1 bg-ai/10 text-ai text-xs font-medium px-2 h-6 rounded-full mb-3">
          <Handshake className="w-3.5 h-3.5" />
          Countered your offer
        </span>
      ) : (
        best && (
          <span className="inline-flex items-center gap-1 bg-[#EDF2FC] text-brand text-xs font-medium px-2 h-6 rounded-full mb-3">
            <Sparkles className="w-3.5 h-3.5" />
            Best match for you
          </span>
        )
      )}
      <div className="flex items-center gap-3">
        <UserAvatar
          src={offer.avatar_url}
          seed={offer.helper_id}
          name={offer.display_name}
          className="w-14 h-14 rounded-full object-cover shrink-0"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1">
            <span className="font-semibold text-ink text-base truncate">{offer.display_name}</span>
            {offer.verified && <BadgeCheck className="w-4 h-4 text-brand shrink-0" />}
          </div>
          <div className="flex items-center gap-1 text-sm text-ink-soft mt-0.5">
            <Star className="w-3.5 h-3.5 text-amber-400 fill-amber-400" />
            {offer.rating} · {offer.jobs_completed} jobs
          </div>
          <div className="text-xs text-emerald-700 font-medium mt-0.5">
            {offer.distance_km} km · arrives in {offer.eta_minutes} min
          </div>
        </div>
      </div>

      {countered ? (
        <div className="mt-4">
          <div className="font-display font-semibold text-xl text-ink">
            ₦{liveOffer!.proposed_price!.toLocaleString()}
          </div>
          <div className="text-xs font-medium text-ink-soft line-through">₦{offer.price_quote.toLocaleString()}</div>
          <button
            onClick={acceptCounter}
            disabled={choosing}
            className="h-11 px-[18px] rounded-full bg-ai text-white text-sm font-bold disabled:opacity-60 w-full mt-3"
          >
            {choosing ? 'Accepting…' : `Accept ₦${liveOffer!.proposed_price!.toLocaleString()}`}
          </button>
          <button
            onClick={declineCounter}
            disabled={choosing}
            className="text-danger font-semibold text-sm mt-2 w-full disabled:opacity-60"
          >
            Decline
          </button>
        </div>
      ) : (
        <div className="flex items-center justify-between mt-4">
          <div>
            <div className="font-display font-semibold text-xl text-ink">₦{offer.price_quote.toLocaleString()}</div>
            <div className={`text-xs font-medium ${PRICE_NOTE.className}`}>{PRICE_NOTE.text}</div>
          </div>
          {best ? (
            <button
              onClick={choose}
              disabled={choosing}
              className="h-11 px-[18px] rounded-full bg-brand text-white text-sm font-bold disabled:opacity-60"
            >
              {choosing ? 'Choosing…' : 'Choose'}
            </button>
          ) : (
            <button onClick={view} className="h-11 px-[18px] rounded-full bg-panel-2 text-ink text-sm font-bold">
              View
            </button>
          )}
        </div>
      )}
      {error && <p aria-live="polite" className="text-red-600 text-xs mt-2">{error}</p>}
    </div>
  );
}
