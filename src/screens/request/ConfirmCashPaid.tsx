import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banknote } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useBookingRequest } from '@/context/BookingRequestContext';

export function ConfirmCashPaid() {
  const navigate = useNavigate();
  const { selectedHelper } = useBookingRequest();
  const [submitting, setSubmitting] = useState(false);
  const helperFirst = selectedHelper?.display_name.split(' ')[0] ?? 'Adaeze';
  const price = selectedHelper?.price_quote ?? 21500;

  function confirm(paid: boolean) {
    if (!paid) {
      navigate('/request/report');
      return;
    }
    setSubmitting(true);
    setTimeout(() => navigate('/request/rate'), 700);
  }

  return (
    <FlowScreenShell>
      <div className="px-5 md:px-8 pt-6 flex-1 flex flex-col">
        <div className="flex flex-col items-center text-center pt-4">
          <div className="w-16 h-16 rounded-full bg-[#EDF2FC] flex items-center justify-center">
            <Banknote className="w-8 h-8 text-brand" />
          </div>
          <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink mt-4">
            Did you pay {helperFirst} ₦{price.toLocaleString()} in cash?
          </h1>
          <p className="text-ink-soft text-base mt-2 max-w-xs">
            Confirming helps us keep your booking history and receipts accurate.
          </p>
        </div>

        <div className="mt-auto pb-8 pt-8 flex flex-col gap-2.5">
          <button onClick={() => confirm(true)} disabled={submitting} className="btn btn-primary w-full disabled:opacity-60">
            {submitting ? (
              <>
                <Spinner className="w-4 h-4" /> Confirming…
              </>
            ) : (
              'Yes, I paid in cash'
            )}
          </button>
          <button onClick={() => confirm(false)} className="btn btn-ghost w-full">
            No, something's wrong
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
