import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CreditCard, ShieldCheck, Lock } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useBookingRequest } from '@/context/BookingRequestContext';
import { useAuth } from '@/context/AuthContext';
import {
  ApiError,
  getBooking,
  getBookingPaymentSummary,
  initiatePayment,
  type InitiatePaymentResponse,
  type PaymentDetailResponse,
} from '@/lib/api';

type CheckoutDetails = Pick<
  InitiatePaymentResponse,
  'provider' | 'authorization_url' | 'amount_ngn' | 'customer_fee_ngn' | 'total_charged_ngn'
>;

function checkoutDetails(payment: PaymentDetailResponse): CheckoutDetails | null {
  if (!payment.authorization_url) return null;
  return {
    provider: payment.provider,
    authorization_url: payment.authorization_url,
    amount_ngn: payment.amount_kobo / 100,
    customer_fee_ngn: payment.customer_fee_kobo / 100,
    total_charged_ngn: payment.total_charged_kobo / 100,
  };
}

function StepHeader() {
  const navigate = useNavigate();
  return (
    <header className="flex items-center justify-between px-5 md:px-8 pt-4 pb-1">
      <button
        onClick={() => navigate(-1)}
        aria-label="Back"
        className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink shrink-0"
      >
        ←
      </button>
      <div className="font-display font-semibold text-[18px] tracking-[-0.0111em] text-ink">Review and pay</div>
      <span className="w-11 h-11 shrink-0" />
    </header>
  );
}

export function ReviewAndPay() {
  const navigate = useNavigate();
  const { bookingId: routeBookingId } = useParams<{ bookingId?: string }>();
  const { bookingId: contextBookingId, setBookingId } = useBookingRequest();
  const bookingId = routeBookingId ?? contextBookingId;
  const { accessToken } = useAuth();
  const [paying, setPaying] = useState(false);
  const [checkout, setCheckout] = useState<CheckoutDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusOnlyRetry, setStatusOnlyRetry] = useState(false);

  useEffect(() => {
    if (routeBookingId && routeBookingId !== contextBookingId) setBookingId(routeBookingId);
  }, [contextBookingId, routeBookingId, setBookingId]);

  async function startCheckout() {
    if (!bookingId || !accessToken) {
      setError('A live booking is required before payment can start.');
      return;
    }
    setPaying(true);
    setError(null);
    setStatusOnlyRetry(false);
    try {
      const booking = await getBooking(bookingId, accessToken);
      // Product decision, not a backend limit — the API itself allows payment
      // as soon as 'accepted' (once agreed_price is set). We only surface the
      // option once the helper has actually started the job, so the customer
      // isn't asked to pay before work has visibly begun.
      if (booking.status !== 'in_progress') {
        throw new ApiError(409, 'NOT_ELIGIBLE', "You can pay once your helper has started the job.");
      }
      try {
        const existing = await getBookingPaymentSummary(bookingId, accessToken);
        if (existing.payment.status === 'paid') {
          navigate(`/request/payment-return/${encodeURIComponent(bookingId)}`);
          return;
        }
        if (existing.payment.status === 'pending') {
          const pendingCheckout = checkoutDetails(existing.payment);
          if (!pendingCheckout) {
            setStatusOnlyRetry(true);
            setError('Payment is pending, but no provider checkout URL is available. Refresh the status or contact support.');
            return;
          }
          sessionStorage.setItem('urgenthelp_pending_payment_booking', bookingId);
          setCheckout(pendingCheckout);
          return;
        }
        if (existing.payment.status === 'refunded') {
          throw new ApiError(409, 'PAYMENT_REFUNDED', 'This payment was refunded. Contact support before trying again.');
        }
      } catch (err) {
        if (!(err instanceof ApiError) || err.status !== 404) throw err;
      }

      const response = await initiatePayment(bookingId, accessToken);
      if (response.status === 'paid') {
        navigate(`/request/payment-return/${encodeURIComponent(bookingId)}`);
        return;
      }
      if (response.status !== 'pending') {
        throw new ApiError(409, 'PAYMENT_NOT_PENDING', `Payment status is ${response.status}; refresh the booking status before retrying.`);
      }
      if (!response.authorization_url) {
        throw new ApiError(502, 'NO_CHECKOUT_URL', 'The payment provider did not return a checkout URL.');
      }
      sessionStorage.setItem('urgenthelp_pending_payment_booking', response.booking_id);
      setCheckout(response);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not start payment. Please try again.');
    } finally {
      setPaying(false);
    }
  }

  return (
    <FlowScreenShell>
      <StepHeader />
      <div className="px-5 md:px-8 pt-4 flex-1 flex flex-col">
        <div className="bg-panel border border-line rounded-card-lg p-4 flex items-center gap-3">
          <div className="min-w-0">
            <div className="font-semibold text-ink text-base truncate">Secure payment for your booking</div>
            <div className="text-ink-soft text-sm mt-0.5">Booking {bookingId?.slice(0, 8) ?? 'not selected'}</div>
          </div>
        </div>

        <h2 className="font-display font-semibold text-lg text-ink mt-6">Pay with</h2>
        <div className="flex flex-col gap-2.5 mt-3">
          <div className="flex items-center gap-3 p-4 rounded-card-lg border-2 border-brand bg-panel">
            <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center shrink-0">
              <CreditCard className="w-5 h-5 text-brand" />
            </span>
            <span className="flex-1 min-w-0">
              <span className="block font-semibold text-ink text-base">Card or bank transfer</span>
              <span className="block text-ink-soft text-sm">
                {checkout ? `Secure ${checkout.provider} checkout` : 'Secure provider checkout'}
              </span>
            </span>
            <span className="w-6 h-6 rounded-full border-2 border-brand flex items-center justify-center shrink-0">
              <span className="w-3 h-3 rounded-full bg-brand" />
            </span>
          </div>

          <p className="text-ink-soft text-sm px-1">
            Wallet and cash checkout are not currently available.
          </p>
        </div>

        <div className="bg-panel border border-line rounded-card-lg p-4 mt-6">
          <div className="flex justify-between text-sm">
            <span className="text-ink-soft">Service</span>
            <span className="font-semibold text-ink">
              {checkout ? `₦${checkout.amount_ngn.toLocaleString()}` : 'Calculated securely'}
            </span>
          </div>
          <div className="flex justify-between text-sm mt-3">
            <span className="text-ink-soft">Customer fee</span>
            <span className="font-semibold text-ink">
              {checkout ? `₦${checkout.customer_fee_ngn.toLocaleString()}` : 'Shown before checkout'}
            </span>
          </div>
          <div className="h-px bg-line my-3" />
          <div className="flex justify-between">
            <span className="font-semibold text-ink text-base">Total</span>
            <span className="font-display font-semibold text-xl text-ink">
              {checkout ? `₦${checkout.total_charged_ngn.toLocaleString()}` : 'Shown before checkout'}
            </span>
          </div>
        </div>

        <div className="bg-[#EDF2FC] rounded-card-lg p-3.5 flex items-center gap-3 mt-4">
          <ShieldCheck className="w-[22px] h-[22px] text-brand shrink-0" />
          <div>
            <div className="font-semibold text-sm text-brand">Your money is protected</div>
            <div className="text-xs text-ink-soft mt-0.5">
              Complete payment with the provider. The app will confirm its status with the backend afterward.
            </div>
          </div>
        </div>

        <div className="mt-auto pb-8 pt-8 flex flex-col items-center gap-3">
          {error && (
            <div className="w-full rounded-card-lg bg-red-50 p-3 text-sm text-red-700" role="alert">
              {error}
            </div>
          )}
          {checkout ? (
            <a href={checkout.authorization_url} className="btn btn-primary w-full gap-2">
              <Lock className="w-[18px] h-[18px]" />
              Continue to {checkout.provider}
            </a>
          ) : (
            <button onClick={startCheckout} disabled={paying} className="btn btn-primary w-full disabled:opacity-60 gap-2">
              {paying ? <Spinner className="w-[18px] h-[18px]" /> : <Lock className="w-[18px] h-[18px]" />}
              {paying
                ? 'Preparing secure checkout…'
                : statusOnlyRetry
                  ? 'Refresh payment status'
                  : 'Get secure payment amount'}
            </button>
          )}
        </div>
      </div>
    </FlowScreenShell>
  );
}
