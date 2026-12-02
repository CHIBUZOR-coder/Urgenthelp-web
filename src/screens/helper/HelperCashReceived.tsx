import { useNavigate } from 'react-router-dom';
import { TriangleAlert } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';

export function HelperCashReceived() {
  const navigate = useNavigate();
  return (
    <FlowScreenShell>
      <div className="px-5 md:px-8 pt-6 flex-1 flex flex-col">
        <div className="flex flex-col items-center text-center pt-4">
          <div className="w-16 h-16 rounded-full bg-amber-100 flex items-center justify-center">
            <TriangleAlert className="w-8 h-8 text-amber-700" />
          </div>
          <h1 className="font-display font-semibold text-[26px] leading-[30px] tracking-[-0.0286em] text-ink mt-4">
            Cash reconciliation unavailable
          </h1>
          <p className="text-ink-soft text-base mt-2 max-w-xs">
            This app cannot record or confirm a cash payment.
          </p>
        </div>

        <div className="mt-auto pb-8 pt-8 flex flex-col gap-2.5">
          <button onClick={() => navigate('/helper/home')} className="btn btn-primary w-full">
            Back to home
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
