import { useNavigate } from 'react-router-dom';
import { IdCard, ScanFace, MapPin, Users, ChevronRight } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';

const DOCS = [
  { icon: IdCard, label: 'Government ID (NIN)', done: true },
  { icon: ScanFace, label: 'Face match selfie', done: false },
  { icon: MapPin, label: 'Home address', done: true },
  { icon: Users, label: 'Guarantor details', done: false },
];

export function HelperVerifyIdentity() {
  const navigate = useNavigate();

  return (
    <FlowScreenShell>
      <FlowHeader title="Verify identity" step={3} totalSteps={5} />
      <div className="px-5 md:px-8 pt-4 flex-1 flex flex-col">
        <h2 className="font-display font-semibold text-lg text-ink">Customers only book verified helpers</h2>
        <p className="text-ink-soft text-sm mt-1">Complete each step below to start receiving job offers.</p>

        <div className="flex flex-col divide-y divide-line bg-panel border border-line rounded-card-lg mt-4 px-4">
          {DOCS.map((d) => (
            <button key={d.label} type="button" onClick={() => d.label.includes('selfie') && navigate('/helper/selfie')} className="flex items-center gap-3 py-3.5 text-left">
              <span
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  d.done ? 'bg-emerald-50 text-emerald-700' : 'bg-panel-2 text-ink-soft'
                }`}
              >
                <d.icon className="w-[18px] h-[18px]" />
              </span>
              <span className="flex-1 text-ink text-base font-medium">{d.label}</span>
              {d.done ? (
                <span className="text-emerald-700 text-xs font-bold">Done</span>
              ) : (
                <ChevronRight className="w-4 h-4 text-ink-faint shrink-0" />
              )}
            </button>
          ))}
        </div>

        <div className="mt-auto pb-8 pt-8">
          <button onClick={() => navigate('/helper/selfie')} className="btn btn-primary w-full">
            Continue
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
