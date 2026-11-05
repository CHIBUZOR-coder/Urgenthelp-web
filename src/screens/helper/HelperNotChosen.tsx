import { useNavigate } from 'react-router-dom';
import { UserRoundCheck } from 'lucide-react';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { CURRENT_JOB } from '@/mocks/helperJobs';

export function HelperNotChosen() {
  const navigate = useNavigate();

  return (
    <FlowScreenShell>
      <div className="px-5 md:px-8 pt-10 flex-1 flex flex-col items-center text-center">
        <div className="w-20 h-20 rounded-full bg-panel-2 flex items-center justify-center">
          <UserRoundCheck className="w-9 h-9 text-ink-faint" />
        </div>
        <h1 className="font-display font-semibold text-[28px] leading-[32px] tracking-[-0.0286em] text-ink mt-5">
          {CURRENT_JOB.customerName.split(' ')[0]} chose another helper
        </h1>
        <p className="text-ink-soft text-base mt-2 max-w-xs">
          Keep an eye out — new jobs come in all the time.
        </p>

        <div className="mt-auto pb-8 pt-8 w-full">
          <button onClick={() => navigate('/helper/home')} className="btn btn-primary w-full">
            Back to home
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
