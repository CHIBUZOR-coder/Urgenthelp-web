import { useEffect, useState } from 'react';
import { RefreshCw, RotateCcw, Wallet } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { useAdminAuth } from '../AdminAuthContext';
import {
  adminListPayouts,
  adminRetryPayout,
  adminSyncPayout,
  ApiError,
  type AdminPayoutItem,
  type AdminPayoutStatus,
} from '@/lib/api';
import { formatNgn } from '@/lib/currency';

const PAGE_SIZE = 20;
const TABS: { value: AdminPayoutStatus; label: string }[] = [
  { value: 'failed', label: 'Failed' },
  { value: 'processing', label: 'Processing' },
  { value: 'pending', label: 'Pending' },
  { value: 'success', label: 'Success' },
];

const STATUS_BADGE: Record<AdminPayoutStatus, string> = {
  pending: 'bg-panel-2 text-ink-soft',
  processing: 'bg-sky-100 text-sky-700',
  success: 'bg-emerald-100 text-emerald-700',
  failed: 'bg-red-100 text-red-700',
};

export function AdminPayouts() {
  const { accessToken } = useAdminAuth();
  const [items, setItems] = useState<AdminPayoutItem[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<AdminPayoutStatus>('failed');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  // Per-payout, not global — retrying one stuck transfer shouldn't disable
  // the Sync button on every other row while it's in flight.
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    adminListPayouts({ status, page, page_size: PAGE_SIZE }, accessToken)
      .then((res) => {
        if (cancelled) return;
        setItems(res.items);
        setTotal(res.total);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load payouts.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, status, page]);

  async function runAction(payoutId: string, action: 'retry' | 'sync') {
    if (!accessToken || busyId) return;
    setBusyId(payoutId);
    setActionError(null);
    try {
      const updated = await (action === 'retry' ? adminRetryPayout : adminSyncPayout)(payoutId, accessToken);
      // The payout may no longer belong to the tab we're viewing (e.g. a
      // successful retry moves it out of "Failed") — drop it from this list
      // rather than show a stale status the backend has already moved past.
      if (updated.status === status) {
        setItems((prev) => prev.map((p) => (p.id === payoutId ? updated : p)));
      } else {
        setItems((prev) => prev.filter((p) => p.id !== payoutId));
        setTotal((prev) => Math.max(0, prev - 1));
      }
    } catch (err) {
      setActionError(
        err instanceof ApiError ? err.message : `Could not ${action} this payout. Please try again.`
      );
    } finally {
      setBusyId(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="p-6 max-w-5xl">
      <h1 className="font-display font-semibold text-xl text-ink">Payouts</h1>
      <p className="text-ink-soft text-sm mt-1">
        Helper payout transfers that need ops attention — successful payouts never land here.
      </p>

      <div className="flex gap-2 mt-4">
        {TABS.map((t) => (
          <button
            key={t.value}
            onClick={() => {
              setPage(1);
              setStatus(t.value);
            }}
            className={`h-9 px-4 rounded-full text-sm font-semibold border ${
              status === t.value ? 'bg-brand border-brand text-white' : 'bg-panel border-line text-ink-soft'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {error && <p className="text-red-600 text-sm mt-4">{error}</p>}
      {actionError && <p className="text-red-600 text-sm mt-4">{actionError}</p>}
      {loading && (
        <div className="flex justify-center py-10">
          <Spinner className="w-6 h-6 text-ink-faint" />
        </div>
      )}
      {!loading && items.length === 0 && !error && (
        <p className="text-ink-soft text-sm mt-6">No {status} payouts.</p>
      )}

      <div className="flex flex-col gap-3 mt-4">
        {items.map((p) => (
          <div key={p.id} className="bg-panel border border-line rounded-card-lg p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2 min-w-0">
                <span className="w-7 h-7 rounded-full bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
                  <Wallet className="w-3.5 h-3.5" />
                </span>
                <div className="min-w-0">
                  <div className="font-semibold text-ink text-sm truncate">{p.helper_name ?? 'Unknown helper'}</div>
                  <div className="text-ink-soft text-xs mt-0.5">
                    {p.helper_phone ?? '—'} · {p.payout_type === 'cancellation_compensation' ? 'Compensation' : 'Job settlement'}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                <div className="font-display font-semibold text-ink text-base">{formatNgn(p.amount_ngn)}</div>
                <span className={`inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${STATUS_BADGE[p.status]}`}>
                  {p.status}
                </span>
              </div>
            </div>

            {p.failure_reason && (
              <p className="text-red-600 text-xs mt-2 bg-red-50 rounded-lg px-2.5 py-1.5">{p.failure_reason}</p>
            )}
            {p.requires_review && (
              <p className="text-amber-700 text-xs mt-2 bg-amber-50 rounded-lg px-2.5 py-1.5">Flagged for manual review</p>
            )}

            <div className="flex items-center justify-between mt-3">
              <div className="text-ink-faint text-xs">
                Ref {p.transfer_reference} · Updated {new Date(p.updated_at).toLocaleString()}
              </div>
              <div className="flex gap-2">
                {p.status === 'failed' && (
                  <button
                    onClick={() => runAction(p.id, 'retry')}
                    disabled={busyId === p.id}
                    className="h-8 px-3 rounded-lg border border-line text-xs font-semibold text-ink-soft hover:bg-panel-2 disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {busyId === p.id ? <Spinner className="w-3.5 h-3.5" /> : <RotateCcw className="w-3.5 h-3.5" />}
                    Retry
                  </button>
                )}
                {(p.status === 'pending' || p.status === 'processing') && (
                  <button
                    onClick={() => runAction(p.id, 'sync')}
                    disabled={busyId === p.id}
                    className="h-8 px-3 rounded-lg border border-line text-xs font-semibold text-ink-soft hover:bg-panel-2 disabled:opacity-50 flex items-center gap-1.5"
                  >
                    {busyId === p.id ? <Spinner className="w-3.5 h-3.5" /> : <RefreshCw className="w-3.5 h-3.5" />}
                    Sync
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between mt-4 text-sm text-ink-soft">
          <span>
            Page {page} of {totalPages} · {total} payouts
          </span>
          <div className="flex gap-2">
            <button disabled={page <= 1} onClick={() => setPage((p) => p - 1)} className="px-3 h-9 rounded-xl border border-line disabled:opacity-40">
              Previous
            </button>
            <button disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)} className="px-3 h-9 rounded-xl border border-line disabled:opacity-40">
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
