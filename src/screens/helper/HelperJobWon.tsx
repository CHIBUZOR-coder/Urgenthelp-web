import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, Clock, Lock, MapPin, ShieldCheck } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { useLatestNotification } from '@/context/NotificationsContext';
import { getBooking, getBookingPaymentSummary, ApiError, type BookingResponse, type PaymentStatus } from '@/lib/api';
import { formatNgn } from '@/lib/currency';

export function HelperJobWon() {
  const navigate = useNavigate();
  const { bookingId } = useParams<{ bookingId: string }>();
  const { accessToken } = useAuth();
  const latestNotification = useLatestNotification();
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | null>(null);
  const [loading, setLoading] = useState(true);
  // The backend revokes the helper's access entirely once the customer
  // cancels (confirmed live: getBooking then 403s with "You do not have
  // access to this booking" instead of returning a 'cancelled' status) —
  // same finding HelperNavigate.tsx already relies on. Previously this was
  // caught and swallowed into `null`, leaving the screen stuck showing
  // stale pre-cancellation data and "Waiting for escrow payment…" forever.
  const [unavailable, setUnavailable] = useState(false);

  const refreshState = useCallback(async () => {
    if (!accessToken || !bookingId) {
      setLoading(false);
      return;
    }
    try {
      const [b, summary] = await Promise.all([
        getBooking(bookingId, accessToken)
          .then((res) => ({ ok: true as const, res }))
          .catch((err) => ({ ok: false as const, err })),
        getBookingPaymentSummary(bookingId, accessToken).catch(() => null),
      ]);
      if (b.ok) {
        setBooking(b.res);
        if (b.res.status === 'cancelled' || b.res.status === 'disputed') setUnavailable(true);
      } else if (b.err instanceof ApiError && (b.err.status === 403 || b.err.status === 404)) {
        setUnavailable(true);
      }
      setPaymentStatus(summary?.payment.status ?? null);
    } finally {
      setLoading(false);
    }
  }, [accessToken, bookingId]);

  useEffect(() => {
    void refreshState();
  }, [refreshState]);

  // Instant unlock on the SSE payment.received event instead of waiting for
  // the next poll tick.
  useEffect(() => {
    if (!latestNotification || !bookingId) return;
    const eventBookingId = latestNotification.data?.booking_id;
    if (eventBookingId && eventBookingId !== bookingId) return;
    if (latestNotification.event_type === 'payment.received' || latestNotification.event_type === 'booking.cancelled') {
      void refreshState();
    }
  }, [latestNotification, bookingId, refreshState]);

  // Gentle safety-net poll in case the SSE event is missed, while waiting
  // for the customer to fund escrow.
  useEffect(() => {
    if (!accessToken || !bookingId || paymentStatus === 'paid') return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshState();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [accessToken, bookingId, paymentStatus, refreshState]);

  if (loading) {
    return (
      <FlowScreenShell>
        <div className="flex-1 flex items-center justify-center">
          <Spinner className="w-6 h-6 text-brand" />
        </div>
      </FlowScreenShell>
    );
  }

  if (unavailable) {
    return (
      <FlowScreenShell>
        <div className="px-5 md:px-8 pt-10 flex-1 flex flex-col items-center text-center">
          <p className="text-ink-soft text-base">This job is no longer available — it may have been cancelled.</p>
          <button onClick={() => navigate('/helper/home')} className="btn btn-primary w-full mt-6">
            Back to home
          </button>
        </div>
      </FlowScreenShell>
    );
  }

  // The live backend now requires the customer's payment to be settled into
  // escrow before a helper can go en-route/start (confirmed 2026-12-22: both
  // endpoints reject with 402 until then). Gating "Navigate there" here means
  // the helper never reaches that rejection in the first place.
  const isEscrowPaid = paymentStatus === 'paid' || booking?.status === 'en_route' || booking?.status === 'in_progress';

  return (
    <FlowScreenShell>
      <div className="flex-1 flex flex-col bg-brand px-5 md:px-8 pt-6">
        <div className="flex flex-col items-center text-center pt-6">
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            className="w-[88px] h-[88px] rounded-full bg-white flex items-center justify-center"
          >
            <Check className="w-11 h-11 text-brand" />
          </motion.div>
          <h1 className="font-display font-semibold text-[36px] leading-[40px] tracking-[-0.0375em] text-white mt-4">
            You got the job
          </h1>
          <p className="text-white/85 text-base mt-2 max-w-xs">
            {isEscrowPaid
              ? 'Payment is secured in escrow — head over when you are ready.'
              : 'Waiting for the customer to secure payment in escrow before you leave.'}
          </p>
        </div>

        {booking && (
          <div className="bg-white rounded-card-lg p-4 mt-6 flex flex-col gap-3">
            <div className="flex items-center gap-3 py-1">
              <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center shrink-0">
                <MapPin className="w-5 h-5 text-brand" />
              </span>
              <div>
                <div className="font-semibold text-ink text-sm">{booking.address}</div>
                <div className="text-ink-soft text-sm">
                  {booking.category_name ?? 'Service request'}
                  {booking.agreed_price != null && ` · ${formatNgn(booking.agreed_price)} for this job`}
                </div>
              </div>
            </div>

            <div className="h-px bg-line" />

            {isEscrowPaid ? (
              <div className="flex items-center gap-2.5 text-emerald-700 text-sm font-semibold">
                <ShieldCheck className="w-4 h-4 shrink-0" />
                <span>
                  {booking.agreed_price != null
                    ? `${formatNgn(booking.agreed_price)} secured in escrow!`
                    : 'Payment secured in escrow!'}
                </span>
              </div>
            ) : (
              <div className="flex items-center gap-2.5 text-amber-800 text-sm font-medium">
                <Clock className="w-4 h-4 shrink-0 text-amber-600" />
                <span>
                  Waiting for customer to fund
                  {booking.agreed_price != null ? ` ${formatNgn(booking.agreed_price)}` : ''} escrow
                </span>
              </div>
            )}
          </div>
        )}

        <div className="mt-auto pb-8 pt-8 flex flex-col gap-2.5">
          <button
            onClick={() => navigate(`/helper/navigate/${bookingId}`)}
            disabled={!isEscrowPaid}
            className="btn btn-primary w-full !bg-white !text-brand gap-2 disabled:opacity-60"
          >
            {!isEscrowPaid && <Lock className="w-4 h-4" />}
            {isEscrowPaid ? 'Navigate there' : 'Waiting for escrow payment…'}
          </button>
          {!isEscrowPaid && (
            <button
              type="button"
              onClick={() => void refreshState()}
              className="text-white/90 text-xs font-semibold underline underline-offset-2 text-center"
            >
              Refresh payment status
            </button>
          )}
        </div>
      </div>
    </FlowScreenShell>
  );
}
