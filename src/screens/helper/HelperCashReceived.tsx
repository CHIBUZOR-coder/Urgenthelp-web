import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Banknote } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { CURRENT_JOB } from '@/mocks/helperJobs';

export function HelperCashReceived() {
  const navigate = useNavigate();
  const [confirming, setConfirming] = useState(false);

  function confirm() {
    setConfirming(true);
    setTimeout(() => navigate('/helper/home'), 700);
  }

  return (
    <FlowScreenShell>
      <div className="px-5 md:px-8 pt-6 flex-1 flex flex-col">
        <div className="flex flex-col items-center text-center pt-4">
          <div className="w-16 h-16 rounded-full bg-[#EDF2FC] flex items-center justify-center">
            <Banknote className="w-8 h-8 text-brand" />
          </div>
          <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink mt-4">
            Did {CURRENT_JOB.customerName.split(' ')[0]} pay you ₦{CURRENT_JOB.priceOffered.toLocaleString()} in cash?
          </h1>
          <p className="text-ink-soft text-base mt-2 max-w-xs">
            Confirming closes out this job and keeps your earnings history accurate.
          </p>
        </div>

        <div className="mt-auto pb-8 pt-8 flex flex-col gap-2.5">
          <button onClick={confirm} disabled={confirming} className="btn btn-primary w-full disabled:opacity-60">
            {confirming ? (
              <>
                <Spinner className="w-4 h-4" /> Confirming…
              </>
            ) : (
              'Yes, I received it'
            )}
          </button>
          <button onClick={() => navigate('/helper/messages')} className="btn btn-ghost w-full">
            No, message the customer
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
