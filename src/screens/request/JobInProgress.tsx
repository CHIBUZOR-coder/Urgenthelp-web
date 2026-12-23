import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { X, MessageCircle, Flag, ShieldCheck, Lock, Check } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { UserAvatar } from '@/components/UserAvatar';
import { useBookingRequest } from '@/context/BookingRequestContext';
import { useAuth } from '@/context/AuthContext';
import {
  ApiError,
  confirmBookingCompletion,
  getBooking,
  getBookingPaymentSummary,
  type BookingResponse,
  type PaymentStatus,
} from '@/lib/api';
import { notify } from '@/lib/notify';
import { formatNgn } from '@/lib/currency';

function elapsedLabel(sinceIso: string) {
  const elapsed = Math.max(0, Math.floor((Date.now() - new Date(sinceIso).getTime()) / 1000));
  const h = String(Math.floor(elapsed / 3600)).padStart(1, '0');
  const m = String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0');
  const s = String(elapsed % 60).padStart(2, '0');
  return `${h}:${m}:${s}`;
}

export function JobInProgress() {
  const navigate = useNavigate();
  const { bookingId: routeBookingId } = useParams<{ bookingId?: string }>();
  const { selectedHelper, bookingId: contextBookingId, setBookingId } = useBookingRequest();
  const bookingId = routeBookingId ?? contextBookingId;
  const { accessToken } = useAuth();
  const helperFirst = selectedHelper?.display_name.split(' ')[0] ?? 'Your helper';
  const [booking, setBooking] = useState<BookingResponse | null>(null);
  const [paymentStatus, setPaymentStatus] = useState<PaymentStatus | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [terminalState, setTerminalState] = useState<'cancelled' | 'disputed' | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [persistentError, setPersistentError] = useState<string | null>(null);
  const failures = useRef(0);
  const inFlight = useRef(false);
  const stopped = useRef(false);

  useEffect(() => {
    if (routeBookingId && routeBookingId !== contextBookingId) setBookingId(routeBookingId);
  }, [contextBookingId, routeBookingId, setBookingId]);

  const poll = useCallback(async () => {
    if (!accessToken || !bookingId || stopped.current || inFlight.current) return;
    inFlight.current = true;
    try {
      const b = await getBooking(bookingId, accessToken);
      failures.current = 0;
      setPersistentError(null);
      setBooking(b);
      if (b.status === 'completed') {
        stopped.current = true;
        void notify('Job complete', { body: `${b.category_name ?? 'Your job'} is done.`, tag: `booking-${bookingId}` });
        navigate('/request/job-done', { replace: true });
        return;
      }
      if (b.status === 'cancelled' || b.status === 'disputed') {
        stopped.current = true;
        setTerminalState(b.status);
        return;
      }
      try {
        const summary = await getBookingPaymentSummary(bookingId, accessToken);
        setPaymentStatus(summary.payment.status);
      } catch (err) {
        if (err instanceof ApiError && err.status === 404) setPaymentStatus(null);
      }
    } catch (err) {
      failures.current += 1;
      if (failures.current >= 3) {
        setPersistentError(err instanceof ApiError ? err.message : 'Could not refresh the booking status. Please try again.');
      }
    } finally {
      inFlight.current = false;
    }
  }, [accessToken, bookingId, navigate]);

  useEffect(() => {
    stopped.current = false;
    void poll();
    const statusTimer = window.setInterval(() => void poll(), 4000);
    const clockTimer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => {
      stopped.current = true;
      window.clearInterval(statusTimer);
      window.clearInterval(clockTimer);
    };
  }, [poll]);

  async function handleConfirmCompletion() {
    if (!accessToken || !bookingId || confirming) return;
    setConfirming(true);
    setConfirmError(null);
    try {
      await confirmBookingCompletion(bookingId, accessToken);
      stopped.current = true;
      navigate('/request/job-done', { replace: true });
    } catch (err) {
      setConfirmError(err instanceof ApiError ? err.message : 'Could not confirm completion. Please try again.');
    } finally {
      setConfirming(false);
    }
  }

  const isPaid = paymentStatus === 'paid';
  const isAwaitingConfirmation = booking?.status === 'awaiting_confirmation';
  void now;

  if (terminalState === 'disputed') {
    return (
      <FlowScreenShell>
        <div className="px-5 md:px-8 py-8 flex-1 flex flex-col items-center justify-center text-center">
          <h1 className="font-display font-semibold text-[26px] text-ink">Dispute under review</h1>
          <p className="text-ink-soft mt-2 max-w-xs">
            Your escrow payment is safely held while our support team reviews the dispute and reaches out.
          </p>
          <button onClick={() => navigate('/bookings')} className="btn btn-primary w-full mt-6">Back to bookings</button>
        </div>
      </FlowScreenShell>
    );
  }

  if (terminalState === 'cancelled') {
    return (
      <FlowScreenShell>
        <div className="px-5 md:px-8 py-8 flex-1 flex flex-col items-center justify-center text-center">
          <h1 className="font-display font-semibold text-[26px] text-ink">Booking cancelled</h1>
          <p className="text-ink-soft mt-2">This booking is no longer active.</p>
          <button onClick={() => navigate('/bookings')} className="btn btn-primary w-full mt-6">Back to bookings</button>
        </div>
      </FlowScreenShell>
    );
  }

  return (
    <FlowScreenShell>
      <header className="flex items-center justify-between px-5 md:px-8 pt-4 pb-1">
        <button
          onClick={() => navigate('/home')}
          aria-label="Close"
          className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink"
        >
          <X className="w-5 h-5" />
        </button>
        <span className="font-bold text-ink text-base">{isAwaitingConfirmation ? 'Confirm completion' : 'Job in progress'}</span>
        <button
          onClick={() => navigate('/request/safety')}
          aria-label="Safety"
          className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink"
        >
          <ShieldCheck className="w-5 h-5" />
        </button>
      </header>

      <div className="px-5 md:px-8 pt-4 flex-1 flex flex-col">
        <div className="flex flex-col items-center text-center pt-2">
          <span className="font-display font-semibold text-[48px] leading-none tracking-[-0.02em] text-ink">
            {booking ? elapsedLabel(booking.updated_at) : '0:00:00'}
          </span>
          <p className="text-ink-soft text-sm mt-2">
            {helperFirst} is working on your {booking?.category_name ?? 'job'}
          </p>
        </div>

        <div className="flex items-center gap-3 bg-panel border border-line rounded-card-lg p-4 mt-6">
          {selectedHelper && (
            <UserAvatar
              src={selectedHelper.avatar_url}
              seed={selectedHelper.helper_id}
              name={selectedHelper.display_name}
              className="w-12 h-12 rounded-full object-cover shrink-0"
            />
          )}
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-ink text-base truncate">{selectedHelper?.display_name ?? 'Your helper'}</div>
            <div className="text-ink-soft text-sm">{booking?.category_name ?? ''}</div>
          </div>
          <button
            onClick={() => bookingId && navigate(`/chat/${bookingId}`)}
            aria-label="Message"
            className="w-11 h-11 rounded-full bg-panel-2 flex items-center justify-center text-ink shrink-0"
          >
            <MessageCircle className="w-5 h-5" />
          </button>
        </div>

        {persistentError && (
          <div className="bg-red-50 rounded-card-lg p-3 mt-5 text-sm text-red-700" role="alert">
            {persistentError}
          </div>
        )}

        {isAwaitingConfirmation ? (
          <div className="bg-[#EDF2FC] border-2 border-brand rounded-card-lg p-5 mt-6">
            <div className="font-display font-semibold text-lg text-ink">{helperFirst} marked this job as done</div>
            <p className="text-ink-soft text-sm mt-1.5">
              Happy with the work? Confirm below to release{' '}
              {booking?.agreed_price != null ? formatNgn(booking.agreed_price) : 'payment'} to{' '}
              {helperFirst}&apos;s bank account.
            </p>
            {confirmError && (
              <p role="alert" className="text-red-600 text-sm mt-3">
                {confirmError}
              </p>
            )}
            <button
              type="button"
              onClick={() => void handleConfirmCompletion()}
              disabled={confirming}
              className="btn btn-primary w-full mt-4 gap-2 disabled:opacity-60"
            >
              {confirming ? <Spinner className="w-4 h-4" /> : <Check className="w-4 h-4" />}
              {confirming ? 'Releasing payment…' : 'Confirm & release payment'}
            </button>
          </div>
        ) : (
          <div className="bg-panel border border-line rounded-card-lg p-4 mt-6">
            <div className="flex items-center justify-between">
              <div>
                <div className="font-semibold text-ink text-sm">
                  {isPaid ? 'Payment secured in escrow' : 'Payment'}
                </div>
                <div className="text-ink-soft text-sm mt-0.5">
                  {isPaid
                    ? 'Your funds are protected until you confirm the job is done.'
                    : 'You can pay now that your helper has started the job.'}
                </div>
              </div>
              {isPaid && (
                <span className="w-9 h-9 rounded-full bg-brand flex items-center justify-center text-white shrink-0">
                  <Check className="w-5 h-5" />
                </span>
              )}
            </div>
            {!isPaid && bookingId && (
              <button
                onClick={() => navigate(`/request/review/${bookingId}`)}
                className="btn btn-primary w-full mt-4 gap-2"
              >
                <Lock className="w-[18px] h-[18px]" />
                Pay now
              </button>
            )}
          </div>
        )}

        <div className="mt-auto pb-8 pt-8 flex flex-col items-center gap-2">
          <button
            onClick={() => navigate(bookingId ? `/request/report/${encodeURIComponent(bookingId)}` : '/request/report')}
            className="flex items-center gap-2 text-ink-soft font-semibold text-sm"
          >
            <Flag className="w-4 h-4" />
            Report an issue
          </button>
          <span className="text-xs text-ink-soft flex items-center gap-1.5">
            {!booking && <Spinner className="w-3.5 h-3.5" />}{' '}
            {isAwaitingConfirmation
              ? 'Opening a dispute freezes escrow while support reviews.'
              : "We'll notify you when your helper marks this job done."}
          </span>
        </div>
      </div>
    </FlowScreenShell>
  );
}
