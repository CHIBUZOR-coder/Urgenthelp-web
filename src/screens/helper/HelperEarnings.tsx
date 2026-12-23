import { useEffect, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, Lock } from 'lucide-react';
import { AppShell, HELPER_NAV_ITEMS } from '@/components/shell/AppShell';
import { PaginationControls } from '@/components/Pagination';
import { usePaginatedList } from '@/hooks/usePaginatedList';
import { useAuth } from '@/context/AuthContext';
import { getHelperEarnings, getPayouts, type HelperEarningsResponse, type PayoutResponse } from '@/lib/api';
import { formatNgn } from '@/lib/currency';
import { Spinner } from '@/components/Spinner';

export function HelperEarnings() {
  const { accessToken } = useAuth();
  const [earnings, setEarnings] = useState<HelperEarningsResponse | null>(null);
  const payouts = usePaginatedList<PayoutResponse>({
    resetKey: 'payout-history',
    pageSize: 10,
    enabled: Boolean(accessToken),
    fetchPage: async (page, pageSize) => {
      const response = await getPayouts(page, pageSize, accessToken!);
      return { items: response.items, total: response.total };
    },
  });

  useEffect(() => {
    if (!accessToken) {
      setEarnings(null);
      return;
    }
    let cancelled = false;
    getHelperEarnings(accessToken)
      .then((res) => {
        if (!cancelled) setEarnings(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const thisWeekTotal = earnings ? earnings.this_week.settled_ngn + earnings.this_week.pending_ngn : null;

  return (
    <AppShell items={HELPER_NAV_ITEMS}>
      <div className="px-5 md:px-8 pt-4 pb-8 max-w-3xl">
        <h1 className="font-display font-semibold text-[22px] text-ink">Earnings</h1>

        <div className="bg-brand rounded-card-lg p-5 mt-4">
          <span className="text-white/80 text-sm">{earnings ? "This week's earnings" : 'Payout history'}</span>
          <div className="font-display font-semibold text-[30px] leading-[36px] text-white mt-1">
            {!accessToken
              ? 'Sign in required'
              : thisWeekTotal !== null
                ? formatNgn(Math.round(thisWeekTotal))
                : payouts.initialLoading
                  ? 'Loading…'
                  : `${payouts.total} payout${payouts.total === 1 ? '' : 's'}`}
          </div>
          {earnings && earnings.awaiting_confirmation_count > 0 && (
            <div className="mt-2 inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-medium text-white">
              <Lock className="w-3.5 h-3.5" />
              {formatNgn(Math.round(earnings.awaiting_confirmation_ngn))} in escrow ({earnings.awaiting_confirmation_count} awaiting confirmation)
            </div>
          )}
        </div>

        {!accessToken && (
          <div className="bg-amber-50 rounded-card-lg p-4 mt-4 text-amber-800 text-sm" role="alert">
            Sign in as a helper to view payout history.
          </div>
        )}

        {accessToken && earnings && (
          <div className="grid grid-cols-3 gap-2.5 mt-4">
            {([
              ['Today', earnings.today],
              ['This month', earnings.this_month],
              ['All time', earnings.all_time],
            ] as const).map(([label, bucket]) => (
              <div key={label} className="bg-panel border border-line rounded-card-lg p-3.5">
                <div className="text-xs text-ink-soft">{label}</div>
                <div className="font-display font-semibold text-lg text-ink mt-1">
                  {formatNgn(Math.round(bucket.settled_ngn + bucket.pending_ngn))}
                </div>
                <div className="text-[11px] text-ink-faint mt-0.5">
                  {bucket.jobs_count} job{bucket.jobs_count === 1 ? '' : 's'}
                </div>
              </div>
            ))}
          </div>
        )}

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
                <span className="font-display font-semibold text-sm text-ink shrink-0">{formatNgn(p.amount_ngn)}</span>
              </div>
            ))}
          </div>
        )}
        {accessToken && <PaginationControls list={payouts} />}
      </div>
    </AppShell>
  );
}
