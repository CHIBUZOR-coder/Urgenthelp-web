import { useNavigate } from 'react-router-dom';
import { Minus, Plus } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { useHelperJob } from '@/context/HelperJobContext';
import { CURRENT_JOB } from '@/mocks/helperJobs';

export function HelperCounterOffer() {
  const navigate = useNavigate();
  const { counterOffer, setCounterOffer } = useHelperJob();
  const amount = counterOffer ?? CURRENT_JOB.priceOffered + 2000;

  function submit() {
    setCounterOffer(amount);
    navigate('/helper/offer-sent');
  }

  return (
    <FlowScreenShell>
      <FlowHeader title="Counter-offer" />
      <div className="px-5 md:px-8 pt-4 flex-1 flex flex-col">
        <p className="text-ink-soft text-base">
          {CURRENT_JOB.customerName.split(' ')[0]} offered ₦{CURRENT_JOB.priceOffered.toLocaleString()} for {CURRENT_JOB.serviceName.toLowerCase()}.
          Propose a different price.
        </p>

        <div className="flex items-center justify-center gap-6 mt-8">
          <button
            type="button"
            onClick={() => setCounterOffer(Math.max(CURRENT_JOB.priceOffered, amount - 500))}
            className="w-12 h-12 rounded-full bg-panel border border-line flex items-center justify-center text-ink"
          >
            <Minus className="w-5 h-5" />
          </button>
          <span className="font-display font-semibold text-[40px] text-ink">₦{amount.toLocaleString()}</span>
          <button
            type="button"
            onClick={() => setCounterOffer(amount + 500)}
            className="w-12 h-12 rounded-full bg-panel border border-line flex items-center justify-center text-ink"
          >
            <Plus className="w-5 h-5" />
          </button>
        </div>
        <p className="text-center text-ink-soft text-sm mt-3">
          +₦{(amount - CURRENT_JOB.priceOffered).toLocaleString()} above the offered price
        </p>

        <h2 className="font-display font-semibold text-lg text-ink mt-8">Add a note</h2>
        <textarea
          placeholder="Let them know why, e.g. extra travel time"
          rows={3}
          className="mt-3 w-full bg-white border border-line rounded-2xl px-4 py-3 outline-none text-ink placeholder:text-ink-faint focus:border-brand focus:border-2 resize-none"
        />

        <div className="mt-auto pb-8 pt-8">
          <button onClick={submit} className="btn btn-primary w-full">
            Send counter-offer
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
