import { useNavigate } from 'react-router-dom';
import { Check, Sparkles, Shirt, Wrench, Zap, Fuel } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { useHelperJob } from '@/context/HelperJobContext';

const SERVICES = [
  { icon: Sparkles, label: 'Cleaning' },
  { icon: Shirt, label: 'Laundry' },
  { icon: Wrench, label: 'Plumbing' },
  { icon: Zap, label: 'Electrical' },
  { icon: Fuel, label: 'Generator' },
];

export function HelperServices() {
  const navigate = useNavigate();
  const { services, toggleService } = useHelperJob();

  return (
    <FlowScreenShell>
      <FlowHeader title="Your services" step={1} totalSteps={5} />
      <div className="px-5 md:px-8 pt-4 flex-1 flex flex-col">
        <h2 className="font-display font-semibold text-lg text-ink">What do you offer?</h2>
        <p className="text-ink-soft text-sm mt-1">Pick as many as you like — you can change this anytime.</p>

        <div className="flex flex-col divide-y divide-line bg-panel border border-line rounded-card-lg mt-4 px-4">
          {SERVICES.map((s) => {
            const active = services.includes(s.label);
            return (
              <button key={s.label} type="button" onClick={() => toggleService(s.label)} className="flex items-center gap-3 py-3.5 text-left">
                <span className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${active ? 'bg-brand text-white' : 'bg-panel-2 text-ink-soft'}`}>
                  <s.icon className="w-[18px] h-[18px]" />
                </span>
                <span className="flex-1 text-ink text-base font-medium">{s.label}</span>
                <span className={`w-6 h-6 rounded-full border-2 flex items-center justify-center shrink-0 ${active ? 'border-brand bg-brand' : 'border-line'}`}>
                  {active && <Check className="w-3.5 h-3.5 text-white" />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="mt-auto pb-8 pt-8">
          <button
            onClick={() => navigate('/helper/area-hours')}
            disabled={services.length === 0}
            className="btn btn-primary w-full disabled:opacity-40"
          >
            Continue
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
