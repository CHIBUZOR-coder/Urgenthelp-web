import { useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { Check, Hourglass } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';

const STEPS = [
  { text: 'Government ID checked', done: true },
  { text: 'Face match confirmed', done: true },
  { text: 'Guarantor review', done: false },
];

export function HelperUnderReview() {
  const navigate = useNavigate();

  useEffect(() => {
    const t = setTimeout(() => navigate('/helper/home'), 2800);
    return () => clearTimeout(t);
  }, [navigate]);

  return (
    <FlowScreenShell>
      <div className="px-5 md:px-8 pt-10 flex-1 flex flex-col items-center text-center">
        <div className="w-20 h-20 rounded-full bg-[#EDF2FC] flex items-center justify-center">
          <Hourglass className="w-9 h-9 text-brand" />
        </div>
        <h1 className="font-display font-semibold text-[28px] leading-[32px] tracking-[-0.0286em] text-ink mt-5">
          You're under review
        </h1>
        <p className="text-ink-soft text-base mt-2 max-w-xs">
          This usually takes less than a day. We'll notify you the moment you can start accepting jobs.
        </p>

        <div className="bg-panel border border-line rounded-card-lg p-4 w-full mt-6 text-left">
          {STEPS.map((s) => (
            <div key={s.text} className="flex items-center gap-2.5 py-1.5">
              <span
                className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                  s.done ? 'bg-brand text-white' : 'bg-panel-2 text-ink-soft'
                }`}
              >
                {s.done ? <Check className="w-3.5 h-3.5" /> : <Hourglass className="w-3.5 h-3.5" />}
              </span>
              <span className={`text-sm ${s.done ? 'text-ink' : 'text-ink-soft'}`}>{s.text}</span>
            </div>
          ))}
        </div>

        <p className="text-xs text-ink-soft mt-auto pb-8 pt-8">Taking you to your dashboard…</p>
      </div>
    </FlowScreenShell>
  );
}
