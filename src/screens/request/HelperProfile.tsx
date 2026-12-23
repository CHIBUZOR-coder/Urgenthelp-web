import { useEffect, useState } from 'react';
import { useNavigate, useParams, Navigate } from 'react-router-dom';
import { ChevronLeft, Heart, BadgeCheck, Star } from 'lucide-react';
import { useBookingRequest } from '@/context/BookingRequestContext';
import { useAuth } from '@/context/AuthContext';
import { UserAvatar } from '@/components/UserAvatar';
import {
  selectHelper as selectHelperApi,
  getHelperReviews,
  ApiError,
  type PaginatedHelperReviewsResponse,
} from '@/lib/api';
import { formatNgn } from '@/lib/currency';

export function HelperProfile() {
  const { helperId } = useParams();
  const navigate = useNavigate();
  const [saved, setSaved] = useState(false);
  const [choosing, setChoosing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reviews, setReviews] = useState<PaginatedHelperReviewsResponse | null>(null);
  const { candidates, bookingId, selectHelper } = useBookingRequest();
  const { accessToken } = useAuth();
  const helper = helperId ? candidates.find((c) => c.helper_id === helperId) ?? null : null;

  useEffect(() => {
    if (!helperId) return;
    let cancelled = false;
    getHelperReviews(helperId, { page_size: 10 })
      .then((res) => {
        if (!cancelled) setReviews(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [helperId]);

  if (!helper) return <Navigate to="/request/offers" replace />;

  async function choose() {
    if (!accessToken || !bookingId || !helper || choosing) return;
    setError(null);
    setChoosing(true);
    try {
      const result = await selectHelperApi(bookingId, helper.helper_id, accessToken);
      selectHelper(helper);
      if (result.status === 'matched') {
        navigate(`/request/waiting-for-helper/${bookingId}`);
      } else if (['accepted', 'en_route', 'in_progress'].includes(result.status)) {
        navigate(`/request/tracking/${bookingId}`);
      } else {
        setError('This helper is no longer available. Please choose another.');
        setChoosing(false);
      }
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not select this helper. Please try again.');
      setChoosing(false);
    }
  }

  return (
    <div className="min-h-screen bg-surface md:flex md:items-center md:justify-center md:py-10">
      <div className="bg-panel w-full md:max-w-3xl md:max-h-[85vh] md:rounded-card-lg md:shadow-lg2 md:border md:border-line overflow-y-auto">
        <div className="relative">
          <UserAvatar
            src={helper.avatar_url}
            seed={helper.helper_id}
            name={helper.display_name}
            className="w-full h-[280px] md:h-[320px] object-cover"
          />
          <button
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="absolute left-5 top-5 w-11 h-11 rounded-full bg-white flex items-center justify-center shadow-card"
          >
            <ChevronLeft className="w-5 h-5 text-ink" />
          </button>
          <button
            onClick={() => setSaved((s) => !s)}
            aria-label="Save helper"
            className="absolute right-5 top-5 w-11 h-11 rounded-full bg-white flex items-center justify-center shadow-card"
          >
            <Heart className={`w-5 h-5 ${saved ? 'fill-rose-500 text-rose-500' : 'text-ink'}`} />
          </button>
        </div>

        <div className="rounded-t-[28px] -mt-7 relative bg-panel px-5 md:px-8 pt-6 pb-32 md:pb-28 md:grid md:grid-cols-[1fr_280px] md:gap-8">
          <div>
            <div className="flex items-center gap-2">
              <h1 className="font-display font-semibold text-[28px] text-ink">{helper.display_name}</h1>
              {helper.verified && <BadgeCheck className="w-[22px] h-[22px] text-brand shrink-0" />}
            </div>

            <div className="grid grid-cols-2 gap-2 mt-5 md:max-w-sm">
              <div className="bg-surface rounded-2xl py-3.5 text-center">
                <div className="font-display font-semibold text-xl text-ink">{helper.rating}</div>
                <div className="text-xs text-ink-soft mt-0.5">Rating</div>
              </div>
              <div className="bg-surface rounded-2xl py-3.5 text-center">
                <div className="font-display font-semibold text-xl text-ink">{helper.jobs_completed}</div>
                <div className="text-xs text-ink-soft mt-0.5">Jobs done</div>
              </div>
            </div>

            {helper.verified && (
              <>
                <h2 className="font-display font-semibold text-lg text-ink mt-6">Checked by Urgent Help</h2>
                <div className="flex items-center gap-2.5 py-2.5">
                  <span className="w-[22px] h-[22px] rounded-full bg-[#EDF2FC] flex items-center justify-center shrink-0">
                    <Star className="w-3.5 h-3.5 text-brand" />
                  </span>
                  <span className="text-ink text-base">Government ID verified</span>
                </div>
              </>
            )}

            {reviews && reviews.items.length > 0 && (
              <>
                <h2 className="font-display font-semibold text-lg text-ink mt-6">
                  Reviews ({reviews.total_reviews})
                </h2>
                <div className="flex flex-col gap-3 mt-3">
                  {reviews.items.map((review) => (
                    <div key={review.id} className="bg-surface rounded-2xl p-3.5">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-ink text-sm">
                          {review.reviewer_name ?? 'Verified customer'}
                        </span>
                        <span className="flex items-center gap-0.5 text-amber-500 text-xs font-bold shrink-0">
                          <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-400" />
                          {review.rating}
                        </span>
                      </div>
                      {review.comment && (
                        <p className="text-ink-soft text-sm mt-1.5">{review.comment}</p>
                      )}
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          <div>
            <div className="bg-[#EDF2FC] rounded-card-lg p-4 mt-6 md:mt-0">
              <span className="text-brand font-semibold text-sm">Fair price</span>
              <div className="font-display font-semibold text-[32px] text-ink mt-1">
                {formatNgn(helper.price_quote)}
              </div>
              <p className="text-ink-soft text-sm mt-1">{helper.distance_km} km away · arrives in {helper.eta_minutes} min</p>
            </div>
          </div>
        </div>

        {error && (
          <p aria-live="polite" className="text-red-600 text-sm px-5 md:px-8 pb-2">
            {error}
          </p>
        )}

        <div className="fixed md:sticky bottom-0 left-0 right-0 bg-panel border-t border-line px-5 md:px-8 py-3 flex items-center gap-4">
          <div>
            <div className="font-display font-semibold text-xl text-ink">{formatNgn(helper.price_quote)}</div>
            <div className="text-ink-soft text-xs">Held until done</div>
          </div>
          <button onClick={choose} disabled={choosing} className="btn btn-primary flex-1 disabled:opacity-60">
            {choosing ? 'Choosing…' : `Choose ${helper.display_name.split(' ')[0]}`}
          </button>
        </div>
      </div>
    </div>
  );
}
