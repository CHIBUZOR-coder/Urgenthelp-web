import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Check, Calendar, MapPin, Lock, Info, CalendarPlus, MessageCircle } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { useBookingRequest } from '@/context/BookingRequestContext';
import { useAuth } from '@/context/AuthContext';
import { ApiError, getBookingPaymentSummary, type PaymentStatus } from '@/lib/api';
import { Spinner } from '@/components/Spinner';

export function BookingConfirmed() {
  const navigate = useNavigate();
  const { bookingId: routeBookingId } = useParams<{ bookingId?: string }>();
  const [searchParams] = useSearchParams();
  const { selectedHelper, selectedDate, selectedTime, bookingLocation, bookingId: contextBookingId } = useBookingRequest();
  const { profile, accessToken } = useAuth();
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | 'unavailable'>('unavailable');
  const [checking, setChecking] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const bookingId = routeBookingId ?? searchParams.get('booking_id') ?? contextBookingId ??
    sessionStorage.getItem('urgenthelp_pending_payment_booking');
  const isPaid = paymentStatus === 'paid';

  async function checkStatus() {
    if (!bookingId || !accessToken) {
      setPaymentStatus('unavailable');
      setError('A booking identity is required to verify payment.');
      setChecking(false);
      return;
    }
    setChecking(true);
    setError(null);
    try {
      const summary = await getBookingPaymentSummary(bookingId, accessToken);
      setPaymentStatus(summary.payment.status);
      if (summary.payment.status !== 'paid') {
        setError(
          summary.payment.status === 'pending'
            ? 'Payment is still pending. Refresh when the checkout has completed.'
            : `Payment status: ${summary.payment.status}.`
        );
      }
    } catch (err) {
      setPaymentStatus('unavailable');
      setError(err instanceof ApiError ? err.message : 'Could not verify payment status. Please try again.');
    } finally {
      setChecking(false);
    }
  }

  useEffect(() => {
    void checkStatus();
  }, [bookingId, accessToken]);
  const helperFirst = selectedHelper?.display_name.split(' ')[0] ?? 'Adaeze';
  const total = selectedHelper ? selectedHelper.price_quote + 800 : 22300;
  const locationDisplay = bookingLocation
    ? bookingLocation.address || 'Current location'
    : profile?.address || 'Your saved address';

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
            {isPaid ? "You're booked" : 'Payment status'}
          </h1>
          <p className="text-ink-soft text-base mt-2 max-w-xs">
            {isPaid
              ? `${helperFirst} will arrive on ${selectedDate || 'Sat 4 Oct'} at ${selectedTime || '9:00 AM'}. We'll remind you the evening before.`
              : 'We can confirm this booking only after the backend reports payment as paid.'}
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
          <div className="flex items-center gap-3 py-3 border-b border-line">
            <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center shrink-0">
              <Calendar className="w-5 h-5 text-brand" />
            </span>
            <div>
              <div className="font-semibold text-ink text-sm">{selectedDate || 'Sat 4 Oct'} · {selectedTime || '9:00 AM'}</div>
              <div className="text-ink-soft text-sm">About 4 hours</div>
            </div>
          </div>
          <div className="flex items-center gap-3 py-3 border-b border-line">
            <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center shrink-0">
              <MapPin className="w-5 h-5 text-brand" />
            </span>
            <div>
              <div className="font-semibold text-ink text-sm">{locationDisplay}</div>
            </div>
          </div>
          <div className="flex items-center gap-3 py-3">
            <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center shrink-0">
              <Lock className="w-5 h-5 text-brand" />
            </span>
            <div>
              <div className="font-semibold text-ink text-sm">₦{total.toLocaleString()} paid and held</div>
              <div className="text-ink-soft text-sm">Released only when you confirm</div>
            </div>
          </div>
        </div>

        <div className="bg-panel-2 rounded-card-lg p-3.5 flex items-center gap-3 mt-4">
          <Info className="w-5 h-5 text-ink-soft shrink-0" />
          <p className="text-ink-soft text-sm">
            {helperFirst} will message you once they're on the way.
          </p>
        </div>

        <div className="mt-auto pb-8 pt-8 flex flex-col gap-2.5">
          <button onClick={() => navigate('/request/tracking')} className="btn btn-primary w-full">
            Track this booking
          </button>
          <div className="flex gap-2.5">
            <button className="flex-1 h-11 rounded-full bg-panel-2 text-brand text-sm font-bold flex items-center justify-center gap-1.5">
              <CalendarPlus className="w-4 h-4" />
              Add to calendar
            </button>
            <button
              onClick={() => navigate('/chat/adaeze-okafor')}
              className="flex-1 h-11 rounded-full bg-panel-2 text-brand text-sm font-bold flex items-center justify-center gap-1.5"
            >
              <MessageCircle className="w-4 h-4" />
              Message
            </button>
          </div>
        </div>
      </div>
    </FlowScreenShell>
  );
}
