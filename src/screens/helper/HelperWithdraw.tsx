import { useNavigate } from 'react-router-dom';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';

export function HelperWithdraw() {
  const navigate = useNavigate();

  return (
    <FlowScreenShell>
      <FlowHeader title="Withdraw" />
      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <div className="mt-2 rounded-card-lg bg-amber-50 p-4 text-amber-800 text-sm">
          Manual withdrawal is not available. The backend provides payout records, but no withdrawal operation.
        </div>
        <div className="mt-auto pb-8 pt-8">
          <button type="button" onClick={() => navigate('/helper/earnings')} className="btn btn-primary w-full">
            View payout history
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
