import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { CreditCard, ShieldCheck, Lock } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { Skeleton } from '@/components/Skeleton';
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
import { extractPaystackAccessCode, isMockCheckoutUrl, resumePaystackTransaction } from '@/lib/paystack';
import { formatNgn } from '@/lib/currency';

type CheckoutDetails = Pick<
  InitiatePaymentResponse,
  'provider' | 'authorization_url' | 'access_code' | 'amount_ngn' | 'customer_fee_ngn' | 'total_charged_ngn'
>;

function checkoutDetails(payment: PaymentDetailResponse): CheckoutDetails | null {
  if (!payment.authorization_url || isMockCheckoutUrl(payment.authorization_url)) return null;
  return {
    provider: payment.provider,
    authorization_url: payment.authorization_url,
    access_code: extractPaystackAccessCode(payment.authorization_url),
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
  const [openingPopup, setOpeningPopup] = useState(false);
  const [checkout, setCheckout] = useState<CheckoutDetails | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [statusOnlyRetry, setStatusOnlyRetry] = useState(false);

  useEffect(() => {
    if (routeBookingId && routeBookingId !== contextBookingId) setBookingId(routeBookingId);
  }, [contextBookingId, routeBookingId, setBookingId]);

  // Fetch the real amount and checkout session as soon as the screen opens —
  // standard checkout UX shows the price immediately rather than making the
  // customer click once just to "unlock" it before they can pay.
  useEffect(() => {
    if (bookingId && accessToken) void startCheckout();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bookingId, accessToken]);

  async function startCheckout() {
    if (!bookingId || !accessToken) {
      setError('A live booking is required before payment can start.');
      return;
    }
    setPaying(true);
    setError(null);
    setStatusOnlyRetry(false);
    try {
      let existingPayment: PaymentDetailResponse | null = null;
      try {
        const existing = await getBookingPaymentSummary(bookingId, accessToken);
        existingPayment = existing.payment;
        if (existingPayment.status === 'paid') {
          navigate(`/request/payment-return/${encodeURIComponent(bookingId)}`);
          return;
        }
      } catch (err) {
        if (!(err instanceof ApiError) || err.status !== 404) throw err;
      }

      const booking = await getBooking(bookingId, accessToken);
      // The live backend now requires escrow payment to be settled before a
      // helper can even go en-route (confirmed 2026-12-22: en-route/start
      // both 402 until paid) — so payment must be available starting from
      // 'accepted', not gated until 'in_progress' like before. Gating it to
      // in_progress was a deadlock: the booking could never reach in_progress
      // without payment, but payment never appeared until it did.
      if (booking.status !== 'accepted' && booking.status !== 'en_route' && booking.status !== 'in_progress') {
        if (booking.status === 'completed' || booking.status === 'awaiting_confirmation') {
          throw new ApiError(409, 'NOT_ELIGIBLE', 'This booking is already completed.');
        }
        if (booking.status === 'cancelled' || booking.status === 'disputed') {
          throw new ApiError(409, 'NOT_ELIGIBLE', `Payment is not available for a ${booking.status} booking.`);
        }
        throw new ApiError(409, 'NOT_ELIGIBLE', 'You can pay once a helper has accepted your booking.');
      }

      if (existingPayment?.status === 'pending') {
        if (!isMockCheckoutUrl(existingPayment.authorization_url)) {
          const pendingCheckout = checkoutDetails(existingPayment);
          if (!pendingCheckout) {
            setStatusOnlyRetry(true);
            setError('Payment is pending, but no provider checkout URL is available. Refresh the status or contact support.');
            return;
          }
          sessionStorage.setItem('urgenthelp_pending_payment_booking', bookingId);
          setCheckout(pendingCheckout);
          return;
        }
      }
      if (existingPayment?.status === 'refunded') {
        throw new ApiError(409, 'PAYMENT_REFUNDED', 'This payment was refunded. Contact support before trying again.');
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

  async function openPaystackPopup() {
    if (!bookingId || !checkout?.access_code) return;
    setOpeningPopup(true);
    setError(null);
    try {
      await resumePaystackTransaction(checkout.access_code, {
        onSuccess: () => {
          navigate(`/request/payment-return/${encodeURIComponent(bookingId)}`);
        },
        onCancel: () => {
          setOpeningPopup(false);
          setError('Payment was cancelled. You can try again whenever you are ready.');
        },
        onError: (err) => {
          setOpeningPopup(false);
          setError(err.message || 'Could not complete Paystack checkout. Please try again.');
        },
      });
    } catch (err) {
      setOpeningPopup(false);
      setError(err instanceof Error ? err.message : 'Could not load Paystack checkout.');
    }
  }

  const canUseEmbeddedPopup =
    Boolean(checkout?.access_code) &&
    checkout?.provider === 'paystack' &&
    !isMockCheckoutUrl(checkout.authorization_url);

  // The checkout session loads automatically on mount, so this only reflects
  // that very first fetch — never a user-initiated action needing a button.
  const priceLoading = paying && !checkout;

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
        <div className="flex items-center gap-3 p-4 rounded-card-lg border border-line bg-panel mt-3">
          <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5 text-brand" />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block font-semibold text-ink text-base">Card or bank transfer</span>
            <span className="block text-ink-soft text-sm">
              {checkout ? `Secure ${checkout.provider} checkout` : 'Secure provider checkout'} · wallet and cash
              coming soon
            </span>
          </span>
        </div>

        <div className="bg-panel border border-line rounded-card-lg p-4 mt-6">
          <div className="flex justify-between items-center text-sm">
            <span className="text-ink-soft">Service</span>
            {priceLoading ? (
              <Skeleton className="h-4 w-20" />
            ) : (
              <span className="font-semibold text-ink">{checkout ? formatNgn(checkout.amount_ngn) : '—'}</span>
            )}
          </div>
          <div className="flex justify-between items-center text-sm mt-3">
            <span className="text-ink-soft">Customer fee</span>
            {priceLoading ? (
              <Skeleton className="h-4 w-16" />
            ) : (
              <span className="font-semibold text-ink">{checkout ? formatNgn(checkout.customer_fee_ngn) : '—'}</span>
            )}
          </div>
          <div className="h-px bg-line my-3" />
          <div className="flex justify-between items-center">
            <span className="font-semibold text-ink text-base">Total</span>
            {priceLoading ? (
              <Skeleton className="h-6 w-24" />
            ) : (
              <span className="font-display font-semibold text-xl text-ink">
                {checkout ? formatNgn(checkout.total_charged_ngn) : '—'}
              </span>
            )}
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
            isMockCheckoutUrl(checkout.authorization_url) ? (
              // The backend returned a placeholder authorization_url (its
              // provider keys aren't configured in this environment) — real
              // Paystack domains 403 on these paths (confirmed live
              // 2026-12-22), so showing that link would silently dead-end
              // the customer instead of completing anything.
              <div className="w-full rounded-card-lg bg-amber-50 border border-amber-200 p-4 text-sm text-amber-900">
                <div className="font-semibold">Payment isn't available in this environment yet</div>
                <p className="mt-1">
                  The payment provider isn't fully configured on the backend right now, so checkout can't be
                  completed. Please try again later or contact support.
                </p>
              </div>
            ) : canUseEmbeddedPopup ? (
              <div className="w-full flex flex-col items-center gap-2.5">
                <button
                  type="button"
                  onClick={openPaystackPopup}
                  disabled={openingPopup}
                  className="btn btn-primary w-full disabled:opacity-60 gap-2"
                >
                  {openingPopup ? <Spinner className="w-[18px] h-[18px]" /> : <Lock className="w-[18px] h-[18px]" />}
                  {openingPopup ? 'Opening secure checkout…' : `Pay ${formatNgn(checkout.total_charged_ngn)} securely`}
                </button>
                <a
                  href={checkout.authorization_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-ink-soft hover:text-ink underline underline-offset-2"
                >
                  Popup not responding? Open Paystack in a new tab
                </a>
              </div>
            ) : (
              <a href={checkout.authorization_url} className="btn btn-primary w-full gap-2">
                <Lock className="w-[18px] h-[18px]" />
                Continue to {checkout.provider}
              </a>
            )
          ) : error ? (
            <button onClick={startCheckout} disabled={paying} className="btn btn-primary w-full disabled:opacity-60 gap-2">
              {paying ? <Spinner className="w-[18px] h-[18px]" /> : <Lock className="w-[18px] h-[18px]" />}
              {paying ? 'Retrying…' : statusOnlyRetry ? 'Refresh payment status' : 'Try again'}
            </button>
          ) : (
            <div className="w-full flex items-center justify-center gap-2 text-ink-soft text-sm py-3">
              <Spinner className="w-[18px] h-[18px]" />
              Preparing secure checkout…
            </div>
          )}
        </div>
      </div>
    </FlowScreenShell>
  );
}
