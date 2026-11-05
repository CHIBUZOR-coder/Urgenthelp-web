import { useNavigate } from 'react-router-dom';
import { Siren, MapPin, Headset, ShieldCheck, Users, ChevronRight } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';

const TOOLS = [
  { icon: MapPin, label: 'Share your live location', desc: 'Send a tracking link to a trusted contact' },
  { icon: Headset, label: 'Call Urgent Help support', desc: "We're here 24/7 for active bookings" },
  { icon: Users, label: 'Emergency contacts', desc: 'Manage who gets notified in an emergency' },
  { icon: ShieldCheck, label: 'Safety tips', desc: 'How we verify helpers and keep you safe' },
];

export function Safety() {
  const navigate = useNavigate();

  return (
    <FlowScreenShell>
      <FlowHeader title="Safety" />
      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <div className="bg-danger rounded-card-lg p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-white/15 flex items-center justify-center shrink-0">
            <Siren className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-display font-semibold text-lg text-white">In danger right now?</div>
            <div className="text-white/85 text-sm mt-0.5">Call emergency services immediately</div>
          </div>
        </div>
        <a href="tel:112" className="btn btn-danger w-full mt-3">
          Call for help
        </a>

        <h2 className="font-display font-semibold text-lg text-ink mt-7">Safety tools</h2>
        <div className="flex flex-col divide-y divide-line bg-panel border border-line rounded-card-lg mt-3 px-4">
          {TOOLS.map((t) => (
            <button key={t.label} type="button" className="flex items-center gap-3 py-3.5 text-left">
              <span className="w-10 h-10 rounded-full bg-panel-2 flex items-center justify-center text-ink-soft shrink-0">
                <t.icon className="w-5 h-5" />
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-ink text-base font-medium">{t.label}</span>
                <span className="block text-ink-soft text-sm">{t.desc}</span>
              </span>
              <ChevronRight className="w-4 h-4 text-ink-faint shrink-0" />
            </button>
          ))}
        </div>

        <div className="mt-auto pb-8 pt-8">
          <button onClick={() => navigate(-1)} className="btn btn-ghost w-full">
            Back
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
