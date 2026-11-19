import { useEffect, useState } from 'react';
import { Plus, CreditCard, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { AppShell } from '@/components/shell/AppShell';
import { Spinner } from '@/components/Spinner';
import { Skeleton } from '@/components/Skeleton';
import { WALLET_BALANCE, WALLET_TRANSACTIONS } from '@/mocks/wallet';

export function Wallet() {
  const [adding, setAdding] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // TODO: replace with the real data fetch once Wallet pulls from the API instead of mocks.
    const t = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(t);
  }, []);

  function addMoney() {
    setAdding(true);
    setTimeout(() => setAdding(false), 900);
  }

  if (loading) {
    return (
      <AppShell>
        <div className="px-5 md:px-8 pt-4 pb-8 max-w-3xl">
          <h1 className="font-display font-semibold text-[22px] text-ink">Wallet</h1>
          <Skeleton className="mt-4 h-[148px] w-full rounded-card-lg" />
          <Skeleton className="mt-6 h-6 w-40" />
          <Skeleton className="mt-3 h-[72px] w-full rounded-card-lg" />
          <Skeleton className="mt-6 h-6 w-36" />
          <div className="flex flex-col gap-0 mt-3 bg-panel border border-line rounded-card-lg px-4 divide-y divide-line">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 py-3.5">
                <Skeleton className="w-10 h-10 rounded-full shrink-0" />
                <div className="flex-1 min-w-0 flex flex-col gap-2">
                  <Skeleton className="h-4 w-32" />
                  <Skeleton className="h-3 w-24" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="px-5 md:px-8 pt-4 pb-8 max-w-3xl">
        <h1 className="font-display font-semibold text-[22px] text-ink">Wallet</h1>

        <div className="bg-brand rounded-card-lg p-5 mt-4">
          <span className="text-white/80 text-sm">Available balance</span>
          <div className="font-display font-semibold text-[36px] leading-[40px] text-white mt-1">
            ₦{WALLET_BALANCE.toLocaleString()}
          </div>
          <button
            onClick={addMoney}
            disabled={adding}
            className="mt-4 inline-flex items-center gap-2 h-11 px-[18px] rounded-full bg-white text-brand text-sm font-bold disabled:opacity-70"
          >
            {adding ? <Spinner className="w-4 h-4" /> : <Plus className="w-4 h-4" />}
            {adding ? 'Adding…' : 'Add money'}
          </button>
        </div>

        <h2 className="font-display font-semibold text-lg text-ink mt-6">Payment methods</h2>
        <div className="bg-panel border border-line rounded-card-lg p-4 flex items-center gap-3 mt-3">
          <span className="w-10 h-10 rounded-full bg-[#EDF2FC] flex items-center justify-center shrink-0">
            <CreditCard className="w-5 h-5 text-brand" />
          </span>
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-ink text-base">Visa •••• 4821</div>
            <div className="text-ink-soft text-sm">Expires 09/27</div>
          </div>
          <button className="text-brand text-sm font-bold shrink-0">Manage</button>
        </div>

        <h2 className="font-display font-semibold text-lg text-ink mt-6">Recent activity</h2>
        <div className="flex flex-col divide-y divide-line bg-panel border border-line rounded-card-lg mt-3 px-4">
          {WALLET_TRANSACTIONS.map((t) => (
            <div key={t.id} className="flex items-center gap-3 py-3.5">
              <span
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  t.kind === 'credit' ? 'bg-emerald-50 text-emerald-700' : 'bg-panel-2 text-ink-soft'
                }`}
              >
                {t.kind === 'credit' ? <ArrowDownLeft className="w-[18px] h-[18px]" /> : <ArrowUpRight className="w-[18px] h-[18px]" />}
              </span>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-ink text-sm truncate">{t.label}</div>
                <div className="text-ink-soft text-xs">{t.detail} · {t.date}</div>
              </div>
              <span className={`font-display font-semibold text-sm shrink-0 ${t.kind === 'credit' ? 'text-emerald-700' : 'text-ink'}`}>
                {t.kind === 'credit' ? '+' : '-'}₦{t.amount.toLocaleString()}
              </span>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
