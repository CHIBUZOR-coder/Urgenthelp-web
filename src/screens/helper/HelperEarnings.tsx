import { ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { AppShell, HELPER_NAV_ITEMS } from '@/components/shell/AppShell';
import { PaginationControls } from '@/components/Pagination';
import { usePaginatedList } from '@/hooks/usePaginatedList';
import { useAuth } from '@/context/AuthContext';
import { getPayouts, type PayoutResponse } from '@/lib/api';
import { Spinner } from '@/components/Spinner';

export function HelperEarnings() {
  const { accessToken } = useAuth();
  const payouts = usePaginatedList<PayoutResponse>({
    resetKey: 'payout-history',
    pageSize: 10,
    enabled: Boolean(accessToken),
    fetchPage: async (page, pageSize) => {
      const response = await getPayouts(page, pageSize, accessToken!);
      return { items: response.items, total: response.total };
    },
  });

  return (
    <AppShell items={HELPER_NAV_ITEMS}>
      <div className="px-5 md:px-8 pt-4 pb-8 max-w-3xl">
        <h1 className="font-display font-semibold text-[22px] text-ink">Earnings</h1>

        <div className="bg-brand rounded-card-lg p-5 mt-4">
          <span className="text-white/80 text-sm">Payout history</span>
          <div className="font-display font-semibold text-[30px] leading-[36px] text-white mt-1">
            {!accessToken ? 'Sign in required' : payouts.initialLoading ? 'Loading…' : `${payouts.total} payout${payouts.total === 1 ? '' : 's'}`}
          </div>
        </div>

        {!accessToken && (
          <div className="bg-amber-50 rounded-card-lg p-4 mt-4 text-amber-800 text-sm" role="alert">
            Sign in as a helper to view payout history.
          </div>
        )}
        <div className="bg-panel-2 rounded-card-lg p-4 mt-4 text-ink-soft text-sm">
          The backend currently provides payout history, but no weekly earnings breakdown.
        </div>

        <h2 className="font-display font-semibold text-lg text-ink mt-6">Recent payouts</h2>
        {accessToken && payouts.initialLoading && (
          <div className="mt-3 rounded-card-lg bg-panel border border-line p-6 flex justify-center text-ink-soft">
            <Spinner className="w-5 h-5" />
          </div>
        )}
        {accessToken && !payouts.initialLoading && !payouts.error && payouts.items.length === 0 && (
          <div className="mt-3 rounded-card-lg bg-panel border border-line p-6 text-center text-ink-soft text-sm">
            No payouts yet.
          </div>
        )}
        {accessToken && payouts.items.length > 0 && (
          <div className="flex flex-col divide-y divide-line bg-panel border border-line rounded-card-lg mt-3 px-4">
            {payouts.items.map((p) => (
              <div key={p.id} className="flex items-center gap-3 py-3.5">
                <span className="w-10 h-10 rounded-full flex items-center justify-center shrink-0 bg-panel-2 text-ink-soft">
                  {p.status === 'success' ? <ArrowDownLeft className="w-[18px] h-[18px]" /> : <ArrowUpRight className="w-[18px] h-[18px]" />}
                </span>
                <div className="flex-1 min-w-0">
                  <div className={`font-semibold text-sm truncate capitalize ${
                    p.status === 'success' ? 'text-emerald-700' :
                    p.status === 'failed' ? 'text-danger' :
                    p.status === 'processing' ? 'text-blue-700' : 'text-amber-700'
                  }`}>{p.status}</div>
                  <div className="text-ink-soft text-xs">
                    Ref {p.transfer_reference}
                    {` · Created ${new Date(p.created_at).toLocaleDateString()}`}
                    {p.settled_at ? ` · Settled ${new Date(p.settled_at).toLocaleDateString()}` : ''}
                    {p.failure_reason ? ` · ${p.failure_reason}` : ''}
                  </div>
                </div>
                <span className="font-display font-semibold text-sm text-ink shrink-0">₦{p.amount_ngn.toLocaleString()}</span>
              </div>
            ))}
          </div>
        )}
        {accessToken && <PaginationControls list={payouts} />}
      </div>
    </AppShell>
  );
}
