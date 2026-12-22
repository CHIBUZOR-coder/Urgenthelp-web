import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Star, BadgeCheck } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { UserAvatar } from '@/components/UserAvatar';
import { useBookingRequest } from '@/context/BookingRequestContext';
import { useAuth } from '@/context/AuthContext';
import { submitReview, ApiError } from '@/lib/api';

const TAGS = ['On time', 'Very thorough', 'Friendly', 'Good communication', 'Would book again'];

export function RateHelper() {
  const navigate = useNavigate();
  const { selectedHelper, bookingId, reset } = useBookingRequest();
  const { accessToken } = useAuth();
  const helperFirst = selectedHelper?.display_name.split(' ')[0] ?? 'your helper';
  const [rating, setRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [tags, setTags] = useState<string[]>(['On time', 'Very thorough']);
  const [comment, setComment] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function toggleTag(t: string) {
    setTags((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]));
  }

  function finish() {
    reset();
    navigate('/home');
  }

  async function submit() {
    if (submitting) return;
    if (!bookingId || !accessToken) {
      // No real booking to attach this review to (e.g. a reloaded tab that
      // lost session state) — nothing honest to submit, just move on.
      finish();
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      // The backend has no separate field for "what stood out" tags — folding
      // them into the one real comment field it accepts is more honest than
      // collecting them and silently dropping them on submit.
      const tagsLine = tags.length > 0 ? `Stood out: ${tags.join(', ')}.` : '';
      const fullComment = [tagsLine, comment.trim()].filter(Boolean).join(' ');
      await submitReview(
        { booking_id: bookingId, rating, comment: fullComment || null },
        accessToken
      );
      finish();
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        // Already reviewed (or past the 14-day window) — nothing left to do
        // here either way, so don't block the customer on it.
        finish();
        return;
      }
      setError(err instanceof ApiError ? err.message : 'Could not submit your review. Please try again.');
      setSubmitting(false);
    }
  }

  return (
    <FlowScreenShell>
      <div className="px-5 md:px-8 pt-6 flex-1 flex flex-col">
        <div className="flex flex-col items-center text-center">
          <UserAvatar
            src={selectedHelper?.avatar_url ?? null}
            seed={selectedHelper?.helper_id ?? bookingId ?? 'helper'}
            name={selectedHelper?.display_name}
            className="w-16 h-16 rounded-full object-cover border-[3px] border-white shadow-card"
          />
          <div className="flex items-center gap-1 mt-3">
            <h1 className="font-display font-semibold text-xl text-ink">How was {helperFirst}?</h1>
            <BadgeCheck className="w-5 h-5 text-brand" />
          </div>
        </div>

        <div className="flex items-center justify-center gap-2 mt-6">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              onMouseEnter={() => setHoverRating(n)}
              onMouseLeave={() => setHoverRating(0)}
              aria-label={`${n} star`}
              className="p-1"
            >
              <Star
                className={`w-9 h-9 ${
                  n <= (hoverRating || rating) ? 'text-amber-400 fill-amber-400' : 'text-line fill-line'
                }`}
              />
            </button>
          ))}
        </div>

        <h2 className="font-display font-semibold text-lg text-ink mt-6">What stood out?</h2>
        <div className="flex flex-wrap gap-2 mt-3">
          {TAGS.map((t) => {
            const active = tags.includes(t);
            return (
              <button
                type="button"
                key={t}
                onClick={() => toggleTag(t)}
                className={`h-11 px-4 rounded-full text-sm font-bold border transition ${
                  active ? 'bg-brand border-brand text-white' : 'bg-panel border-line text-ink'
                }`}
              >
                {t}
              </button>
            );
          })}
        </div>

        <h2 className="font-display font-semibold text-lg text-ink mt-6">Leave a comment</h2>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder={`Tell others what it was like working with ${helperFirst}…`}
          rows={3}
          maxLength={1000}
          className="mt-3 w-full bg-white border border-line rounded-2xl px-4 py-3 outline-none text-ink placeholder:text-ink-faint focus:border-brand focus:border-2 resize-none"
        />

        {error && (
          <p aria-live="polite" className="text-red-600 text-sm mt-3">
            {error}
          </p>
        )}

        <div className="mt-auto pb-8 pt-8 flex flex-col items-center gap-2">
          <button onClick={submit} disabled={submitting} className="btn btn-primary w-full disabled:opacity-60">
            {submitting ? (
              <>
                <Spinner className="w-4 h-4" /> Submitting…
              </>
            ) : (
              'Submit review'
            )}
          </button>
          <button onClick={finish} disabled={submitting} className="text-ink-soft font-semibold text-sm disabled:opacity-60">
            Skip for now
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
