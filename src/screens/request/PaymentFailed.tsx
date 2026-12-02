import { useNavigate } from 'react-router-dom';
import { X, CircleAlert } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';

export function PaymentFailed() {
  const navigate = useNavigate();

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
        <span />
        <span className="w-11 h-11" />
      </header>

      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col items-center text-center">
        <div className="w-20 h-20 rounded-full bg-rose-50 flex items-center justify-center">
          <CircleAlert className="w-9 h-9 text-danger" />
        </div>
        <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink mt-5">
          Payment not confirmed
        </h1>
        <p className="text-ink-soft text-base mt-2 max-w-xs">
          The backend has not confirmed this payment as paid. Check the booking status before trying again.
        </p>

        <div className="mt-auto pb-8 pt-8 w-full flex flex-col gap-2.5">
          <button onClick={() => navigate('/bookings')} className="btn btn-primary w-full">
            Return to bookings
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
