import { Landmark } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { useHelperJob } from '@/context/HelperJobContext';

export function HelperWithdraw() {
  const { payoutBank, payoutAccount } = useHelperJob();

  return (
    <FlowScreenShell>
      <FlowHeader title="Withdraw" />
      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <div className="mt-2 rounded-card-lg bg-amber-50 p-4 text-amber-800 text-sm">
          Manual withdrawal is not available. The backend provides payout records, but no withdrawal operation.
        </div>
        <div className="bg-panel border border-line rounded-card-lg p-4 flex items-center gap-3 mt-4">
          <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center shrink-0">
            <Landmark className="w-5 h-5 text-brand" />
          </span>
          <div className="min-w-0">
            <div className="font-semibold text-ink text-sm">{payoutBank || 'Payout bank not set'}</div>
            <div className="text-ink-soft text-sm">{payoutAccount ? `•••• ${payoutAccount.slice(-4)}` : 'No payout account linked'}</div>
          </div>
        </div>
      </div>
    </FlowScreenShell>
  );
}
