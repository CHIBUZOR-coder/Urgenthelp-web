import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { X, MapPin, Calendar, Hourglass } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { CURRENT_JOB } from '@/mocks/helperJobs';

export function HelperJobRequest() {
  const navigate = useNavigate();
  const [seconds, setSeconds] = useState(90);

  useEffect(() => {
    const t = setInterval(() => setSeconds((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(t);
  }, []);

  return (
    <FlowScreenShell>
      <header className="flex items-center justify-between px-5 md:px-8 pt-4 pb-1">
        <button
          onClick={() => navigate('/helper/home')}
          aria-label="Close"
          className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink"
        >
          <X className="w-5 h-5" />
        </button>
        <span className="inline-flex items-center gap-1.5 text-ink-soft font-semibold text-sm">
          <Hourglass className="w-4 h-4" />
          Respond in {seconds}s
        </span>
        <span className="w-11 h-11" />
      </header>

      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <div className="flex items-center gap-3">
          <img src={CURRENT_JOB.customerAvatar} alt="" className="w-14 h-14 rounded-full object-cover shrink-0" />
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-semibold text-xl text-ink truncate">{CURRENT_JOB.customerName}</h1>
            <div className="text-ink-soft text-sm">New customer · no reviews yet</div>
          </div>
        </div>

        <div className="bg-panel border border-line rounded-card-lg p-4 mt-5">
          <div className="font-semibold text-ink text-base">{CURRENT_JOB.serviceName}</div>
          <div className="flex items-center gap-2 mt-3 text-ink-soft text-sm">
            <Calendar className="w-4 h-4 shrink-0" />
            {CURRENT_JOB.when}
          </div>
          <div className="flex items-center gap-2 mt-1.5 text-ink-soft text-sm">
            <MapPin className="w-4 h-4 shrink-0" />
            {CURRENT_JOB.distanceKm} km away · exact address after you accept
          </div>
        </div>

        <div className="bg-[#EDF2FC] rounded-card-lg p-4 mt-4">
          <span className="text-brand font-semibold text-sm">Fair price range</span>
          <div className="font-display font-semibold text-[28px] text-ink mt-1">{CURRENT_JOB.priceRangeLabel}</div>
          <p className="text-ink-soft text-sm mt-1">Accept at the recommended price, or send your own.</p>
        </div>

        <div className="mt-auto pb-8 pt-8 flex flex-col gap-2.5">
          <button onClick={() => navigate('/helper/offer-sent')} className="btn btn-primary w-full">
            Accept ₦{CURRENT_JOB.priceOffered.toLocaleString()}
          </button>
          <button onClick={() => navigate('/helper/counter-offer')} className="btn btn-ghost w-full">
            Send a counter-offer
          </button>
          <button onClick={() => navigate('/helper/home')} className="text-ink-soft font-semibold text-sm">
            Decline
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
