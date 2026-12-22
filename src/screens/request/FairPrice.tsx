import { useEffect, useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ListChecks, Clock, MapPin, Info, Wrench } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useBookingRequest } from '@/context/BookingRequestContext';
import { useAuth } from '@/context/AuthContext';
import { createBooking, ApiError } from '@/lib/api';
import { getServiceCategory } from '@/data/serviceCategories';

function StepHeader({ title }: { title: string }) {
  const navigate = useNavigate();
  return (
    <header className="flex items-center justify-between px-5 md:px-8 pt-4 pb-1">
      <button
        type="button"
        onClick={() => navigate(-1)}
        aria-label="Back"
        className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink shrink-0"
      >
        ←
      </button>
      <div className="text-center">
        <div className="font-display font-semibold text-[18px] tracking-[-0.0111em] text-ink">{title}</div>
        <div className="text-xs text-ink-soft font-medium">Step 3 of 3</div>
      </div>
      <span className="w-11 h-11 shrink-0" />
    </header>
  );
}

const STEPS = [
  { title: 'Up to 3 verified helpers send offers', desc: 'They can adjust the price a little — never more than 30%.' },
  { title: 'You compare and choose', desc: 'See ratings, reviews and arrival time side by side.' },
  { title: 'Pay safely', desc: 'We hold your money until you confirm the job is done.' },
];

export function FairPrice() {
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const {
    category,
    issueId,
    bedrooms,
    bathrooms,
    extras,
    when,
    selectedDate,
    selectedTime,
    bookingId,
    pendingBookingDraft,
    priceRange,
    offerMin,
    offerMax,
    setBooking,
    setOfferedPrice,
  } = useBookingRequest();

  const categoryConfig = getServiceCategory(category);
  const issue = categoryConfig.issueOptions.find((o) => o.id === issueId) ?? categoryConfig.issueOptions[0];

  const [offerInput, setOfferInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // priceRange only comes from a real estimate the backend just priced (see
  // WhenAndWhere.tsx). If it's missing here — e.g. this tab was reloaded and
  // even sessionStorage didn't have it (private browsing, storage cleared) —
  // there is no real price to show. Showing a fabricated number instead of
  // recovering was the bug reported 2026-12-14 (saw ₦7,200, went back, saw a
  // hardcoded ₦21,000). Restart the flow honestly instead.
  useEffect(() => {
    if (!priceRange || (!pendingBookingDraft && !bookingId)) {
      navigate('/request/job-details', { replace: true });
    }
  }, [priceRange, pendingBookingDraft, bookingId, navigate]);

  if (!priceRange || (!pendingBookingDraft && !bookingId)) return null;

  const { minimum, recommended, maximum } = priceRange;
  const allowedMin = offerMin ?? Math.round(recommended * 0.7);
  const allowedMax = offerMax ?? Math.round(recommended * 1.3);

  // Drives the draggable slider below — clamped so a value typed directly
  // into the offer field (validated on submit, not per keystroke) never
  // hands the native range input an out-of-bounds value. Falls back to the
  // recommended price while the field is empty, same as the placeholder.
  const parsedOfferForSlider = Number(offerInput);
  const sliderValue =
    offerInput.trim() !== '' && Number.isFinite(parsedOfferForSlider)
      ? Math.min(Math.max(parsedOfferForSlider, allowedMin), allowedMax)
      : recommended;
  const sliderRangeSpan = Math.max(1, allowedMax - allowedMin);
  const sliderFillPercent = ((sliderValue - allowedMin) / sliderRangeSpan) * 100;
  const recommendedPercent = ((recommended - allowedMin) / sliderRangeSpan) * 100;

  const roomsText = categoryConfig.hasRoomCounts
    ? ` · ${bedrooms} bedroom${bedrooms === '1' ? '' : 's'} · ${bathrooms} bathroom${bathrooms === 1 ? '' : 's'}`
    : '';
  const durationHours = pendingBookingDraft?.duration_hours ?? issue?.durationHours ?? 2;
  const covers = [
    { icon: Wrench, text: `${issue?.name ?? categoryConfig.headerTitle}${roomsText}` },
    ...(extras.length > 0 ? [{ icon: ListChecks, text: `Extras: ${extras.join(', ')}` }] : []),
    {
      icon: Clock,
      text:
        when === 'asap'
          ? `Est. ${durationHours}-hour job · Starting as soon as possible`
          : `Est. ${durationHours}-hour job · ${selectedDate}, ${selectedTime}`,
    },
    ...(pendingBookingDraft?.address ? [{ icon: MapPin, text: pendingBookingDraft.address }] : []),
  ];

  async function handleFindHelpers(e: FormEvent) {
    e.preventDefault();
    if (!pendingBookingDraft) {
      // No fresh estimate to create a booking from, but one was already
      // created earlier this session (e.g. back-navigation) — nothing left
      // to do here but continue to matching.
      if (bookingId) {
        navigate('/request/finding-helpers');
        return;
      }
      setError('Please confirm when and where you need help first.');
      return;
    }
    if (!accessToken) {
      setError('Please sign in to create your request.');
      return;
    }

    const trimmedOffer = offerInput.trim();
    let parsedOffer: number | undefined;
    if (trimmedOffer !== '') {
      const value = Number(trimmedOffer);
      if (!Number.isFinite(value) || !Number.isInteger(value) || value <= 0) {
        setError('Please enter a valid whole-number offer price in ₦, or leave it blank.');
        return;
      }
      if (value < allowedMin || value > allowedMax) {
        setError(
          `Your offer must be between ₦${allowedMin.toLocaleString()} and ₦${allowedMax.toLocaleString()} (±30% of ₦${recommended.toLocaleString()}).`
        );
        return;
      }
      parsedOffer = value;
    }

    setError(null);
    setSubmitting(true);
    try {
      const booking = await createBooking(
        {
          ...pendingBookingDraft,
          ...(parsedOffer != null ? { customer_offer_price: parsedOffer } : {}),
        },
        accessToken
      );
      setBooking(booking.id, booking.price_range);
      if (booking.customer_offer_price != null) {
        setOfferedPrice(booking.customer_offer_price);
      }
      navigate('/request/finding-helpers');
    } catch (err) {
      if (err instanceof ApiError || err instanceof Error) setError(err.message);
      else setError('Could not create your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <FlowScreenShell>
      <StepHeader title={categoryConfig.headerTitle} />
      <form onSubmit={handleFindHelpers} noValidate className="px-5 md:px-8 pt-4 flex-1 flex flex-col">
        <div className="flex gap-1.5">
          <span className="flex-1 h-1 rounded-pill bg-brand" />
          <span className="flex-1 h-1 rounded-pill bg-brand" />
          <span className="flex-1 h-1 rounded-pill bg-brand" />
        </div>

        <div className="flex flex-col items-center text-center pt-5 pb-1">
          <span className="text-ink-soft font-semibold text-sm">Your fair price</span>
          <span className="font-display font-semibold text-[32px] leading-[36px] tracking-[-0.0313em] text-ink mt-2">
            ₦{minimum.toLocaleString()} – ₦{maximum.toLocaleString()}
          </span>
          <p className="text-ink-soft text-sm mt-2 max-w-xs">
            Recommended price for this job is about{' '}
            <strong className="text-ink font-semibold">₦{recommended.toLocaleString()}</strong>.
          </p>
        </div>

        <p className="text-ink-faint text-xs text-center mt-1">
          You can still offer up to 30% below or above the recommended price.
        </p>

        <div className="relative h-10 mt-2">
          <input
            type="range"
            aria-label="Your offer price"
            className="fair-price-slider absolute inset-x-0 top-2 w-full"
            min={allowedMin}
            max={allowedMax}
            step={1}
            value={sliderValue}
            onChange={(e) => setOfferInput(e.target.value)}
            style={{ background: `linear-gradient(to right, #1E4BB8 ${sliderFillPercent}%, #E5E7EB ${sliderFillPercent}%)` }}
          />
          <span className="absolute left-0 top-[26px] text-xs text-ink-soft">₦{allowedMin.toLocaleString()}</span>
          <span
            className="absolute top-[26px] text-xs text-ink-soft -translate-x-1/2"
            style={{ left: `${recommendedPercent}%` }}
          >
            Typical
          </span>
          <span className="absolute right-0 top-[26px] text-xs text-ink-soft">₦{allowedMax.toLocaleString()}</span>
        </div>

        <div className="bg-panel border border-line rounded-card-lg p-4 mt-6">
          <label htmlFor="customer-offer-price" className="block font-semibold text-ink text-base">
            Your offer price (optional)
          </label>
          <p className="text-ink-soft text-xs mt-0.5">
            Leave blank to use ₦{recommended.toLocaleString()}, or enter an offer between{' '}
            <strong className="text-ink font-semibold">
              ₦{allowedMin.toLocaleString()} – ₦{allowedMax.toLocaleString()}
            </strong>{' '}
            (±30%).
          </p>
          <input
            id="customer-offer-price"
            type="number"
            inputMode="numeric"
            min={allowedMin}
            max={allowedMax}
            step={1}
            placeholder={`e.g. ${recommended}`}
            value={offerInput}
            onChange={(e) => setOfferInput(e.target.value)}
            className="w-full h-11 px-3 mt-2.5 rounded-xl border border-line bg-white text-ink text-sm"
          />
        </div>

        <div className="bg-panel border border-line rounded-card-lg p-4 mt-4">
          <h2 className="font-display font-semibold text-lg text-ink">What this price covers</h2>
          <div className="flex flex-col gap-3 mt-3">
            {covers.map((c) => (
              <div key={c.text} className="flex items-center gap-2.5">
                <c.icon className="w-[18px] h-[18px] text-ink-soft shrink-0" />
                <span className="text-ink text-sm">{c.text}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-panel border border-line rounded-card-lg p-4 mt-4">
          <h2 className="font-display font-semibold text-lg text-ink">What happens next</h2>
          <div className="flex flex-col gap-3 mt-3">
            {STEPS.map((s, i) => (
              <div key={s.title} className="flex gap-3">
                <span className="w-7 h-7 rounded-full bg-[#EDF2FC] text-brand font-bold text-sm flex items-center justify-center shrink-0">
                  {i + 1}
                </span>
                <div>
                  <div className="font-semibold text-ink text-sm">{s.title}</div>
                  <div className="text-ink-soft text-sm mt-0.5">{s.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5 mt-4 text-ink-soft text-xs">
          <Info className="w-4 h-4 shrink-0" />
          Based on typical rates for {categoryConfig.headerTitle.toLowerCase()} jobs.
        </div>

        {error && (
          <p aria-live="polite" className="text-red-600 text-sm mt-4" role="alert">
            {error}
          </p>
        )}

        <div className="mt-auto pb-8 pt-8 flex flex-col items-center gap-2">
          <button type="submit" disabled={submitting} className="btn btn-primary w-full disabled:opacity-60 gap-2">
            {submitting ? (
              <>
                <Spinner className="w-4 h-4" /> Creating request…
              </>
            ) : (
              'Find helpers'
            )}
          </button>
          <span className="text-xs text-ink-soft">Free to ask. You only pay when you choose someone.</span>
        </div>
      </form>
    </FlowScreenShell>
  );
}
