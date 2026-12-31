import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { useBookingRequest } from '@/context/BookingRequestContext';
import {
  cancelBooking,
  getCancelPreview,
  ApiError,
  type BookingStatus,
  type CancellationPreviewResponse,
} from '@/lib/api';
import { formatNgn } from '@/lib/currency';

const REASONS = [
  'Change of plans',
  "Found another helper",
  'Price is too high',
  "Helper isn't responding",
  'Booked by mistake',
  'Other',
];

export function CancelBooking() {
  const navigate = useNavigate();
  const { bookingId: routeBookingId } = useParams<{ bookingId?: string }>();
  const { bookingId: contextBookingId, reset } = useBookingRequest();
  const bookingId = routeBookingId ?? contextBookingId;
  const { accessToken } = useAuth();
  const [reason, setReason] = useState(REASONS[0]);
  const [comment, setComment] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [blockedStatus, setBlockedStatus] = useState<BookingStatus | null>(null);
  const [blockedMessage, setBlockedMessage] = useState<string | null>(null);
  const [preview, setPreview] = useState<CancellationPreviewResponse | null>(null);

  useEffect(() => {
    if (!accessToken || !bookingId) {
      setChecking(false);
      return;
    }
    let cancelled = false;
    getCancelPreview(bookingId, accessToken)
      .then((res) => {
        if (cancelled) return;
        if (!res.cancellable) {
          setBlockedStatus(res.status);
          setBlockedMessage(res.message);
        } else {
          setPreview(res);
        }
      })
      .catch(() => {
        // Can't confirm eligibility/fees up front — let the real cancel
        // attempt below surface whatever the backend says, rather than
        // blocking the user here.
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, bookingId]);

  async function confirmCancel() {
    if (!accessToken || !bookingId || cancelling) return;
    setCancelling(true);
    setError(null);
    try {
      const fullReason = comment.trim() ? `${reason}: ${comment.trim()}` : reason;
      await cancelBooking(bookingId, fullReason, accessToken);
      reset();
      navigate('/bookings');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not cancel this booking. Please try again.');
    } finally {
      setCancelling(false);
    }
  }

  if (checking) {
    return (
      <FlowScreenShell>
        <FlowHeader title="Cancel booking" />
        <div className="flex-1 flex items-center justify-center">
          <Spinner className="w-6 h-6 text-brand" />
        </div>
      </FlowScreenShell>
    );
  }

  if (blockedStatus) {
    return (
      <FlowScreenShell>
        <FlowHeader title="Cancel booking" />
        <div className="px-5 md:px-8 pt-10 flex-1 flex flex-col items-center text-center">
          <p className="text-ink-soft text-base">
            {blockedMessage ?? `This booking is already ${blockedStatus}.`}
          </p>
          <button onClick={() => navigate('/bookings')} className="btn btn-primary w-full mt-6">
            Back to bookings
          </button>
        </div>
      </FlowScreenShell>
    );
  }

  return (
    <FlowScreenShell>
      <FlowHeader title="Cancel booking" />
      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink">
          Why are you cancelling?
        </h1>
        <p className="text-ink-soft text-base mt-2">
          {preview
            ? preview.message
            : 'A refund (minus any amount already in progress) is sent back to your original payment method.'}
        </p>

        {preview && preview.agreed_amount_ngn > 0 && (
          <div className="bg-panel-2 border border-line rounded-card-lg p-4 mt-4">
            <div className="flex items-center justify-between text-sm">
              <span className="text-ink-soft">You paid</span>
              <span className="text-ink font-medium">{formatNgn(preview.agreed_amount_ngn)}</span>
            </div>
            {preview.fee_applies && (
              <div className="flex items-center justify-between text-sm mt-1.5">
                <span className="text-ink-soft">Cancellation fee</span>
                <span className="text-ink font-medium">-{formatNgn(preview.cancellation_fee_ngn)}</span>
              </div>
            )}
            <div className="flex items-center justify-between text-sm mt-1.5 pt-1.5 border-t border-line">
              <span className="text-ink font-semibold">You'll get back</span>
              <span className="text-emerald-700 font-semibold">{formatNgn(preview.refund_ngn)}</span>
            </div>
          </div>
        )}

        <div className="flex flex-col gap-2.5 mt-5">
          {REASONS.map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setReason(r)}
              className={`flex items-center gap-3 p-4 rounded-card border text-left transition ${
                reason === r ? 'border-2 border-brand bg-panel' : 'border-line bg-panel'
              }`}
            >
              <span className="flex-1 text-ink text-base font-medium">{r}</span>
              <span
                className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${
                  reason === r ? 'border-brand' : 'border-line'
                }`}
              >
                {reason === r && <span className="w-3 h-3 rounded-full bg-brand" />}
              </span>
            </button>
          ))}
        </div>

        <h2 className="font-display font-semibold text-lg text-ink mt-6">Anything else?</h2>
        <textarea
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          placeholder="Tell us more (optional)"
          rows={3}
          className="mt-3 w-full bg-white border border-line rounded-2xl px-4 py-3 outline-none text-ink placeholder:text-ink-faint focus:border-brand focus:border-2 resize-none"
        />

        {error && <p aria-live="polite" className="text-red-600 text-sm mt-4">{error}</p>}

        <div className="mt-auto pb-8 pt-8 flex flex-col gap-2.5">
          <button onClick={confirmCancel} disabled={cancelling || !bookingId} className="btn btn-danger w-full disabled:opacity-60">
            {cancelling ? (
              <>
                <Spinner className="w-4 h-4" /> Cancelling…
              </>
            ) : preview && preview.agreed_amount_ngn > 0 ? (
              `Cancel & refund ${formatNgn(preview.refund_ngn)}`
            ) : (
              'Cancel booking'
            )}
          </button>
          <button onClick={() => navigate(-1)} className="btn btn-ghost w-full">
            Keep booking
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
