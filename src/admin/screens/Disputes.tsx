import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { useAdminAuth } from '../AdminAuthContext';
import { ADMIN_BASE } from '../adminPath';
import { adminListDisputes, ApiError, type AdminDisputeItem, type DisputeStatus } from '@/lib/api';
import { formatNgn } from '@/lib/currency';

const PAGE_SIZE = 20;
const TABS: { value: DisputeStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'resolved_completed', label: 'Released to helper' },
  { value: 'resolved_cancelled', label: 'Refunded' },
];

export function AdminDisputes() {
  const navigate = useNavigate();
  const { accessToken } = useAdminAuth();
  const [items, setItems] = useState<AdminDisputeItem[]>([]);
  const [total, setTotal] = useState(0);
  const [status, setStatus] = useState<DisputeStatus>('open');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    adminListDisputes({ status, page, page_size: PAGE_SIZE }, accessToken)
      .then((res) => {
        if (cancelled) return;
        setItems(res.items);
        setTotal(res.total);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load disputes.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, status, page]);

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="p-6 max-w-4xl">
      <h1 className="font-display font-semibold text-xl text-ink">Disputes</h1>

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
      {loading && (
        <div className="flex justify-center py-10">
          <Spinner className="w-6 h-6 text-ink-faint" />
        </div>
      )}
      {!loading && items.length === 0 && !error && <p className="text-ink-soft text-sm mt-6">No disputes here.</p>}

      <div className="flex flex-col gap-3 mt-4">
        {items.map((d) => (
          <div
            key={d.id}
            onClick={() => navigate(`${ADMIN_BASE}/disputes/${d.id}`, { state: { dispute: d } })}
            className="bg-panel border border-line rounded-card-lg p-4 cursor-pointer hover:border-brand"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-2">
                <span className="w-7 h-7 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-3.5 h-3.5" />
                </span>
                <div>
                  <div className="font-semibold text-ink text-sm">{d.category_name ?? 'Service'}</div>
                  <div className="text-ink-soft text-xs mt-0.5">
                    {d.customer_name ?? '—'} · {d.helper_name ?? 'No helper'}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0">
                {d.agreed_price != null && (
                  <div className="font-display font-semibold text-ink text-base">{formatNgn(d.agreed_price)}</div>
                )}
                <div className="text-ink-faint text-xs">{new Date(d.created_at).toLocaleDateString()}</div>
              </div>
            </div>
            <p className="text-ink-soft text-xs mt-2 capitalize">{d.reason.replace(/_/g, ' ')}</p>
          </div>
        ))}
      </div>

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between mt-4 text-sm text-ink-soft">
          <span>
            Page {page} of {totalPages} · {total} disputes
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
