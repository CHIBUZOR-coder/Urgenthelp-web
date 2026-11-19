import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Landmark } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useHelperJob } from '@/context/HelperJobContext';
import { AVAILABLE_BALANCE } from '@/mocks/helperEarnings';

export function HelperWithdraw() {
  const navigate = useNavigate();
  const { payoutBank, payoutAccount } = useHelperJob();
  const [amount, setAmount] = useState(String(AVAILABLE_BALANCE));
  const [withdrawing, setWithdrawing] = useState(false);
  const value = Number(amount) || 0;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setWithdrawing(true);
    setTimeout(() => navigate('/helper/earnings'), 800);
  }

  return (
    <FlowScreenShell>
      <FlowHeader title="Withdraw" />
      <form onSubmit={submit} className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <span className="text-ink-soft text-sm">Available balance</span>
        <div className="font-display font-semibold text-[32px] text-ink mt-1">₦{AVAILABLE_BALANCE.toLocaleString()}</div>

        <label className="mt-6 block">
          <span className="text-sm font-semibold text-ink">Amount to withdraw</span>
          <div className="mt-2 flex items-center gap-2 bg-white border-2 border-brand rounded-2xl px-4 h-14">
            <span className="text-ink font-semibold">₦</span>
            <input
              type="text"
              inputMode="numeric"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/\D/g, ''))}
              className="flex-1 bg-transparent outline-none text-ink font-display font-semibold text-xl"
            />
          </div>
        </label>

        <div className="bg-panel border border-line rounded-card-lg p-4 flex items-center gap-3 mt-4">
          <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center shrink-0">
            <Landmark className="w-5 h-5 text-brand" />
          </span>
          <div className="min-w-0">
            <div className="font-semibold text-ink text-sm">{payoutBank || 'GTBank'}</div>
            <div className="text-ink-soft text-sm">•••• {(payoutAccount || '0123456789').slice(-4)}</div>
          </div>
        </div>

        <div className="mt-auto pb-8 pt-8">
          <button
            type="submit"
            disabled={withdrawing || value <= 0 || value > AVAILABLE_BALANCE}
            className="btn btn-primary w-full disabled:opacity-40"
          >
            {withdrawing ? (
              <>
                <Spinner className="w-4 h-4" /> Processing…
              </>
            ) : (
              `Withdraw ₦${value.toLocaleString()}`
            )}
          </button>
        </div>
      </form>
    </FlowScreenShell>
  );
}
