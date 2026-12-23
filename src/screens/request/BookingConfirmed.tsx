import { useEffect, useRef, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, Lock, Info } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { useBookingRequest } from '@/context/BookingRequestContext';
import { useAuth } from '@/context/AuthContext';
import {
  ApiError,
  getBooking,
  getBookingPaymentSummary,
  type BookingStatus,
  type PaymentDetailResponse,
  type PaymentStatus,
} from '@/lib/api';
import { Spinner } from '@/components/Spinner';
import { formatNgn } from '@/lib/currency';

export function BookingConfirmed() {
  const navigate = useNavigate();
  const { bookingId: routeBookingId } = useParams<{ bookingId?: string }>();
  const [searchParams] = useSearchParams();
  const { bookingId: contextBookingId } = useBookingRequest();
  const { accessToken } = useAuth();
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | 'unavailable'>('unavailable');
  const [bookingStatus, setBookingStatus] = useState<BookingStatus | null>(null);
  const [payment, setPayment] = useState<PaymentDetailResponse | null>(null);
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const requestId = useRef(0);
  const bookingId = routeBookingId ?? searchParams.get('booking_id') ?? contextBookingId ??
    sessionStorage.getItem('urgenthelp_pending_payment_booking');
  const isPaid = paymentStatus === 'paid';

  async function checkStatus() {
    const currentRequestId = ++requestId.current;
    if (!bookingId || !accessToken) {
      if (currentRequestId === requestId.current) {
        setPaymentStatus('unavailable');
        setError('A booking identity is required to verify payment.');
        setChecking(false);
      }
      return;
    }
    setChecking(true);
    setError(null);
    setPayment(null);
    try {
      const [summary, booking] = await Promise.all([
        getBookingPaymentSummary(bookingId, accessToken),
        getBooking(bookingId, accessToken).catch(() => null),
      ]);
      if (currentRequestId !== requestId.current) return;
      setBookingStatus(booking?.status ?? null);
      setPayment(summary.payment);
      setPaymentStatus(summary.payment.status);
      if (summary.payment.status !== 'paid') {
        setError(
          summary.payment.status === 'pending'
            ? 'Payment is still pending. Refresh when the checkout has completed.'
            : `Payment status: ${summary.payment.status}.`
        );
      }
    } catch (err) {
      if (currentRequestId !== requestId.current) return;
      setPaymentStatus('unavailable');
      setError(err instanceof ApiError ? err.message : 'Could not verify payment status. Please try again.');
    } finally {
      if (currentRequestId === requestId.current) setChecking(false);
    }
  }

  useEffect(() => {
    void checkStatus();
    return () => { requestId.current++; };
  }, [bookingId, accessToken]);
  return (
    <FlowScreenShell>
      <div className="px-5 md:px-8 pt-6 flex-1 flex flex-col">
        <div className="flex flex-col items-center text-center pt-4">
          <motion.div
            initial={{ scale: 0.6, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', stiffness: 260, damping: 18 }}
            className={`w-[88px] h-[88px] rounded-full flex items-center justify-center ${isPaid ? 'bg-brand' : 'bg-amber-100'}`}
          >
            {isPaid ? <Check className="w-11 h-11 text-white" /> : <Info className="w-11 h-11 text-amber-700" />}
          </motion.div>
          <h1 className="font-display font-semibold text-[40px] leading-[44px] tracking-[-0.0375em] text-ink mt-4">
            {isPaid ? 'Payment confirmed' : 'Payment status'}
          </h1>
          <p className="text-ink-soft text-base mt-2 max-w-xs">
            {isPaid
              ? 'Your money is safely held in escrow and your helper has been notified.'
              : "We're confirming your payment with the provider — this usually takes just a few seconds."}
          </p>
          {!checking && !isPaid && error && (
            <div className="mt-4 w-full max-w-sm rounded-card-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
              {error}
              <button type="button" onClick={() => void checkStatus()} className="block mx-auto mt-2 font-semibold underline">
                Refresh status
              </button>
            </div>
          )}
          {checking && (
            <div className="mt-4 flex items-center gap-2 text-ink-soft text-sm">
              <Spinner className="w-4 h-4" /> Checking payment status
            </div>
          )}
        </div>

        <div className="bg-panel border border-line rounded-card-lg p-4 mt-6">
          <div className="flex items-center gap-3 py-3">
            <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-brand" />
            </span>
            <div>
              <div className="font-semibold text-ink text-sm">
                {payment
                  ? `${formatNgn(payment.total_charged_kobo / 100)}${isPaid ? ' paid' : ` · ${payment.status}`}`
                  : 'Payment details unavailable'}
              </div>
              <div className="text-ink-soft text-sm">
                {payment ? `Reference ${payment.reference}` : 'Refresh payment status to try again.'}
              </div>
            </div>
          </div>
        </div>

        <div className="mt-auto pb-8 pt-8 flex flex-col gap-2.5">
          {bookingId && bookingStatus === 'completed' && (
            <button onClick={() => navigate('/request/job-done')} className="btn btn-primary w-full">
              View job summary
            </button>
          )}
          {bookingId && (bookingStatus === 'in_progress' || bookingStatus === 'awaiting_confirmation') && (
            <button
              onClick={() => navigate(`/request/in-progress/${encodeURIComponent(bookingId)}`)}
              className="btn btn-primary w-full"
            >
              {bookingStatus === 'awaiting_confirmation' ? 'Confirm job completion' : 'View job in progress'}
            </button>
          )}
          {bookingId && bookingStatus !== 'completed' && bookingStatus !== 'in_progress' && bookingStatus !== 'awaiting_confirmation' && (
            <button onClick={() => navigate(`/request/tracking/${encodeURIComponent(bookingId)}`)} className="btn btn-primary w-full">
              Track this booking
            </button>
          )}
          <button onClick={() => navigate('/bookings')} className="btn btn-ghost w-full">
            Back to bookings
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
