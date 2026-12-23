import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Flag, ShieldCheck } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { UserAvatar } from '@/components/UserAvatar';
import { useAuth } from '@/context/AuthContext';
import { useBookingRequest } from '@/context/BookingRequestContext';
import {
  getBooking,
  getBookingPaymentSummary,
  type BookingResponse,
  type BookingPaymentSummaryResponse,
} from '@/lib/api';
import { formatNgn } from '@/lib/currency';

function payoutStatusLabel(status: string | undefined): string {
  switch (status) {
    case 'success':
      return 'Helper payout settled';
    case 'processing':
    case 'pending':
      return 'Helper payout initiated';
    case 'failed':
      return 'Helper payout pending retry';
    default:
      return 'Payment confirmed';
  }
}

export function JobDone() {
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const { selectedHelper, bookingId: contextBookingId } = useBookingRequest();
  const bookingId = contextBookingId ?? sessionStorage.getItem('urgenthelp_pending_payment_booking');

  const [loading, setLoading] = useState(Boolean(bookingId && accessToken));
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [summary, setSummary] = useState<BookingPaymentSummaryResponse | null>(null);

  useEffect(() => {
    if (!bookingId || !accessToken) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    Promise.all([
      Promise.resolve(getBooking(bookingId, accessToken)).catch(() => null),
      Promise.resolve(getBookingPaymentSummary(bookingId, accessToken)).catch(() => null),
    ])
      .then(([b, s]) => {
        if (cancelled) return;
        setBooking(b);
        setSummary(s);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [bookingId, accessToken]);

  const helperFirst = selectedHelper?.display_name.split(' ')[0] ?? 'Your helper';
  const serviceName = booking?.category_name ?? 'your job';
  const payment = summary?.payment ?? null;
  const payout = summary?.payout ?? null;
  const serviceAmountNgn =
    payment != null
      ? payment.amount_kobo / 100
      : (booking?.agreed_price ?? booking?.recommended_price ?? null);
  const totalPaidNgn = payment != null ? payment.total_charged_kobo / 100 : serviceAmountNgn;

  return (
    <FlowScreenShell>
      <div className="px-5 md:px-8 pt-6 flex-1 flex flex-col">
        <div className="flex flex-col items-center text-center">
          <div className="relative">
            <UserAvatar
              src={selectedHelper?.avatar_url ?? null}
              seed={booking?.helper_id ?? bookingId ?? 'helper'}
              className="w-16 h-16 rounded-full object-cover border-[3px] border-white shadow-card"
            />
            <span className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full bg-brand text-white flex items-center justify-center">
              <CheckCircle2 className="w-4 h-4" />
            </span>
          </div>
          <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink mt-4">
            {helperFirst} completed {serviceName}
          </h1>
          <p className="text-ink-soft text-base mt-2 max-w-xs">
            Your job is marked complete. Share a quick rating so other customers know what to expect.
          </p>
        </div>

        {loading ? (
          <div className="mt-8 flex items-center justify-center gap-2 text-ink-soft text-sm">
            <Spinner className="w-4 h-4" /> Loading payment summary…
          </div>
        ) : (
          <div className="bg-panel border border-line rounded-card-lg p-4 mt-6 flex flex-col gap-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="font-semibold text-ink text-base">
                  {totalPaidNgn != null
                    ? `${formatNgn(totalPaidNgn)} paid`
                    : 'Payment recorded'}
                </div>
                <div className="text-ink-soft text-sm mt-0.5">
                  {payoutStatusLabel(payout?.status)}
                </div>
              </div>
              <ShieldCheck className="w-5 h-5 text-brand shrink-0" />
            </div>

            {serviceAmountNgn != null && payment != null && (
              <>
                <div className="h-px bg-line" />
                <div className="flex justify-between text-sm">
                  <span className="text-ink-soft">Service price</span>
                  <span className="font-semibold text-ink">{formatNgn(serviceAmountNgn)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-ink-soft">Processing fee</span>
                  <span className="font-semibold text-ink">
                    {formatNgn(payment.customer_fee_kobo / 100)}
                  </span>
                </div>
                <div className="flex justify-between text-xs text-ink-soft">
                  <span>Reference</span>
                  <span className="font-mono">{payment.reference}</span>
                </div>
              </>
            )}
          </div>
        )}

        <div className="mt-auto pb-8 pt-8 flex flex-col items-center gap-3">
          <button onClick={() => navigate('/request/rate')} className="btn btn-primary w-full">
            Rate {helperFirst}
          </button>
          <button
            onClick={() => navigate('/bookings')}
            className="btn btn-ghost w-full"
          >
            Back to bookings
          </button>
          <button
            onClick={() => navigate('/request/report')}
            className="flex items-center gap-2 text-ink-soft font-semibold text-sm mt-1"
          >
            <Flag className="w-4 h-4" />
            Tell us about an issue instead
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
