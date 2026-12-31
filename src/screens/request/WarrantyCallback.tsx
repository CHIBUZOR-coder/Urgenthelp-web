import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import {
  getBooking,
  openWarrantyCallback,
  resolveWarrantyCallback,
  ApiError,
  type BookingResponse,
} from '@/lib/api';

function formatDate(iso: string) {
  return new Date(iso).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
}

export function WarrantyCallback() {
  const navigate = useNavigate();
  const { bookingId } = useParams<{ bookingId: string }>();
  const { accessToken } = useAuth();
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || !bookingId) return;
    let cancelled = false;
    getBooking(bookingId, accessToken)
      .then((b) => {
        if (!cancelled) setBooking(b);
      })
      .catch((err) => {
        if (!cancelled) setLoadError(err instanceof ApiError ? err.message : 'Could not load this job.');
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, bookingId]);

  async function submitCallback() {
    if (!accessToken || !bookingId || reason.trim().length < 5 || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const updated = await openWarrantyCallback(bookingId, reason.trim(), accessToken);
      setBooking(updated);
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Could not request a callback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  async function markResolved() {
    if (!accessToken || !bookingId || submitting) return;
    setSubmitting(true);
    setSubmitError(null);
    try {
      const updated = await resolveWarrantyCallback(bookingId, accessToken);
      setBooking(updated);
    } catch (err) {
      setSubmitError(err instanceof ApiError ? err.message : 'Could not update this callback. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loadError) {
    return (
      <FlowScreenShell>
        <FlowHeader title="Service warranty" />
        <div className="px-5 md:px-8 pt-10 flex-1 flex flex-col items-center text-center">
          <p className="text-ink-soft text-base">{loadError}</p>
          <button onClick={() => navigate('/bookings')} className="btn btn-primary w-full mt-6">
            Back to bookings
          </button>
        </div>
      </FlowScreenShell>
    );
  }

  if (!booking) {
    return (
      <FlowScreenShell>
        <FlowHeader title="Service warranty" />
        <div className="flex-1 flex items-center justify-center">
          <Spinner className="w-6 h-6 text-brand" />
        </div>
      </FlowScreenShell>
    );
  }

  const expired = !booking.warranty_included || (booking.warranty_expires_at != null && new Date(booking.warranty_expires_at) < new Date());

  if (expired && booking.warranty_callback_status == null) {
    return (
      <FlowScreenShell>
        <FlowHeader title="Service warranty" />
        <div className="px-5 md:px-8 pt-10 flex-1 flex flex-col items-center text-center">
          <p className="text-ink-soft text-base">
            {booking.warranty_included
              ? 'The 2-day warranty window for this job has closed.'
              : "This job wasn't booked with a service warranty."}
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
      <FlowHeader title="Service warranty" />
      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        {booking.warranty_callback_status == null && (
          <>
            <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink">
              Something wrong with the job?
            </h1>
            <p className="text-ink-soft text-base mt-2">
              This job is covered by a 2-day warranty
              {booking.warranty_expires_at ? ` until ${formatDate(booking.warranty_expires_at)}` : ''}. Describe
              the issue and your helper will be asked to come back and fix it.
            </p>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="What's wrong? (e.g. the repaired pipe joint started leaking again)"
              rows={4}
              className="mt-5 w-full bg-white border border-line rounded-2xl px-4 py-3 outline-none text-ink placeholder:text-ink-faint focus:border-brand focus:border-2 resize-none"
            />
            {submitError && <p aria-live="polite" className="text-red-600 text-sm mt-3">{submitError}</p>}
            <div className="mt-auto pb-8 pt-8">
              <button
                onClick={submitCallback}
                disabled={reason.trim().length < 5 || submitting}
                className="btn btn-primary w-full disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <Spinner className="w-4 h-4" /> Requesting…
                  </>
                ) : (
                  'Request a callback'
                )}
              </button>
            </div>
          </>
        )}

        {booking.warranty_callback_status === 'open' && (
          <>
            <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink">
              Callback requested
            </h1>
            <p className="text-ink-soft text-base mt-2">
              {booking.warranty_callback_reason}
            </p>
            <p className="text-ink-soft text-sm mt-3">
              {booking.warranty_callback_due_at
                ? `Your helper has until ${formatDate(booking.warranty_callback_due_at)} to resolve this.`
                : 'Your helper has been notified.'}
            </p>
            {submitError && <p aria-live="polite" className="text-red-600 text-sm mt-3">{submitError}</p>}
            <div className="mt-auto pb-8 pt-8 flex flex-col gap-2.5">
              <button onClick={markResolved} disabled={submitting} className="btn btn-primary w-full disabled:opacity-60">
                {submitting ? (
                  <>
                    <Spinner className="w-4 h-4" /> Updating…
                  </>
                ) : (
                  "It's fixed, mark resolved"
                )}
              </button>
              <button onClick={() => navigate('/bookings')} className="btn btn-ghost w-full">
                Back to bookings
              </button>
            </div>
          </>
        )}

        {booking.warranty_callback_status === 'resolved' && (
          <div className="pt-10 flex-1 flex flex-col items-center text-center">
            <p className="text-ink-soft text-base">
              This callback was resolved
              {booking.warranty_callback_resolved_at ? ` on ${formatDate(booking.warranty_callback_resolved_at)}` : ''}.
            </p>
            <button onClick={() => navigate('/bookings')} className="btn btn-primary w-full mt-6">
              Back to bookings
            </button>
          </div>
        )}

        {booking.warranty_callback_status === 'defaulted' && (
          <div className="pt-10 flex-1 flex flex-col items-center text-center">
            <p className="text-ink-soft text-base">
              Your helper didn't resolve this callback in time. Our support team has been notified.
            </p>
            <button onClick={() => navigate('/bookings')} className="btn btn-primary w-full mt-6">
              Back to bookings
            </button>
          </div>
        )}
      </div>
    </FlowScreenShell>
  );
}
