import { useNavigate } from 'react-router-dom';
import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { AppShell, HELPER_NAV_ITEMS } from '@/components/shell/AppShell';
import { AVAILABLE_BALANCE, DAILY_EARNINGS, PAYOUT_HISTORY } from '@/mocks/helperEarnings';

export function HelperEarnings() {
  const navigate = useNavigate();
  const max = Math.max(...DAILY_EARNINGS.map((d) => d.amount), 1);

  return (
    <AppShell items={HELPER_NAV_ITEMS}>
      <div className="px-5 md:px-8 pt-4 pb-8 max-w-3xl">
        <h1 className="font-display font-semibold text-[22px] text-ink">Earnings</h1>

        <div className="bg-brand rounded-card-lg p-5 mt-4">
          <span className="text-white/80 text-sm">Available balance</span>
          <div className="font-display font-semibold text-[36px] leading-[40px] text-white mt-1">
            ₦{AVAILABLE_BALANCE.toLocaleString()}
          </div>
          <button
            onClick={() => navigate('/helper/withdraw')}
            className="mt-4 inline-flex items-center gap-2 h-11 px-[18px] rounded-full bg-white text-brand text-sm font-bold"
          >
            Withdraw
          </button>
        </div>

        <h2 className="font-display font-semibold text-lg text-ink mt-6">This week</h2>
        <div className="bg-panel border border-line rounded-card-lg p-4 mt-3 flex items-end gap-3 h-36">
          {DAILY_EARNINGS.map((d) => (
            <div key={d.day} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
              <div
                className={`w-full rounded-lg ${d.amount > 0 ? 'bg-brand' : 'bg-panel-2'}`}
                style={{ height: `${Math.max(6, (d.amount / max) * 100)}%` }}
              />
              <span className="text-ink-faint text-xs">{d.day}</span>
            </div>
          ))}
        </div>

        <h2 className="font-display font-semibold text-lg text-ink mt-6">Recent payouts</h2>
        <div className="flex flex-col divide-y divide-line bg-panel border border-line rounded-card-lg mt-3 px-4">
          {PAYOUT_HISTORY.map((p) => (
            <div key={p.id} className="flex items-center gap-3 py-3.5">
              <span
                className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                  p.label.startsWith('Withdrawal') ? 'bg-panel-2 text-ink-soft' : 'bg-emerald-50 text-emerald-700'
                }`}
              >
                {p.label.startsWith('Withdrawal') ? (
                  <ArrowUpRight className="w-[18px] h-[18px]" />
                ) : (
                  <ArrowDownLeft className="w-[18px] h-[18px]" />
                )}
              </span>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-ink text-sm truncate">{p.label}</div>
                <div className="text-ink-soft text-xs">{p.detail} · {p.date}</div>
              </div>
              <span className="font-display font-semibold text-sm text-ink shrink-0">₦{p.amount.toLocaleString()}</span>
            </div>
          ))}
        </div>
      </div>
    </AppShell>
  );
}
