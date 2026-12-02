import { useNavigate } from 'react-router-dom';
import { Banknote, CircleCheck, TriangleAlert, ShieldOff, Gift } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
const CHANGES = [
  { icon: CircleCheck, text: 'Cash reconciliation is not available from the backend.', tone: 'good' as const },
  { icon: ShieldOff, text: 'This app cannot record or confirm a cash payment.', tone: 'warn' as const },
  { icon: Gift, text: 'No cash payment operation is advertised as complete.', tone: 'good' as const },
];

export function PayWithCash() {
  const navigate = useNavigate();

  function confirmCash() {
    // Cash reconciliation is not a supported backend operation.
    navigate('/request/payment-failed');
  }

  return (
    <FlowScreenShell>
      <FlowHeader title="Paying cash" />
      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <div className="w-14 h-14 rounded-full bg-[#EDF2FC] flex items-center justify-center">
          <Banknote className="w-7 h-7 text-brand" />
        </div>
        <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink mt-4">
          Cash payment unavailable
        </h1>
        <p className="text-ink-soft text-base mt-2">
          The backend does not support cash reconciliation for a booking.
        </p>

        <div className="flex flex-col gap-3 mt-6">
          {CHANGES.map((c, i) => (
            <div key={i} className="flex items-start gap-3 bg-panel border border-line rounded-card-lg p-4">
              <c.icon className={`w-5 h-5 mt-0.5 shrink-0 ${c.tone === 'warn' ? 'text-amber-500' : 'text-brand'}`} />
              <p className="text-ink text-sm">{c.text}</p>
            </div>
          ))}
        </div>

        <div className="bg-amber-50 rounded-card-lg p-3.5 flex items-center gap-3 mt-4">
          <TriangleAlert className="w-5 h-5 text-amber-600 shrink-0" />
          <p className="text-amber-800 text-sm">Do not continue as though a cash payment was recorded.</p>
        </div>

        <div className="mt-auto pb-8 pt-8 flex flex-col gap-2.5">
          <button onClick={confirmCash} className="btn btn-primary w-full">
            Cash unavailable
          </button>
          <button onClick={() => navigate(-1)} className="btn btn-ghost w-full">
            Go back
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
