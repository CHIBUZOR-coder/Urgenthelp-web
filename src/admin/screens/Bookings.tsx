import { useEffect, useState } from 'react';
import { Spinner } from '@/components/Spinner';
import { useAdminAuth } from '../AdminAuthContext';
import { adminListBookings, adminGetBookingStats, ApiError, type AdminBookingItem, type BookingStatsResponse, type BookingStatus } from '@/lib/api';

const PAGE_SIZE = 20;
const STATUSES: BookingStatus[] = ['requested', 'matched', 'accepted', 'en_route', 'in_progress', 'completed', 'cancelled', 'disputed'];

export function AdminBookings() {
  const { accessToken } = useAdminAuth();
  const [stats, setStats] = useState<BookingStatsResponse | null>(null);
  const [bookings, setBookings] = useState<AdminBookingItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [status, setStatus] = useState<BookingStatus | ''>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    adminGetBookingStats(accessToken).catch(() => {}).then((res) => res && setStats(res));
  }, [accessToken]);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setLoading(true);
    adminListBookings({ status: status || null, page, page_size: PAGE_SIZE }, accessToken)
      .then((res) => {
        if (cancelled) return;
        setBookings(res.items);
        setTotal(res.total);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load bookings.');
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
    <div className="p-6 max-w-5xl">
      <h1 className="font-display font-semibold text-xl text-ink">Bookings</h1>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
          <div className="bg-panel border border-line rounded-card-lg p-4">
            <div className="text-ink-faint text-xs">Total bookings</div>
            <div className="text-ink font-display font-semibold text-xl mt-1">{stats.total_bookings}</div>
          </div>
          <div className="bg-panel border border-line rounded-card-lg p-4">
            <div className="text-ink-faint text-xs">Completed</div>
            <div className="text-ink font-display font-semibold text-xl mt-1">{stats.counts_by_status.completed ?? 0}</div>
          </div>
          <div className="bg-panel border border-line rounded-card-lg p-4">
            <div className="text-ink-faint text-xs">Last 7 days</div>
            <div className="text-ink font-display font-semibold text-xl mt-1">{stats.weekly_comparison.current_7d_count}</div>
          </div>
          <div className="bg-panel border border-line rounded-card-lg p-4">
            <div className="text-ink-faint text-xs">7-day change</div>
            <div className={`font-display font-semibold text-xl mt-1 ${stats.weekly_comparison.delta >= 0 ? 'text-emerald-600' : 'text-red-600'}`}>
              {stats.weekly_comparison.delta >= 0 ? '+' : ''}
              {stats.weekly_comparison.delta}
            </div>
          </div>
        </div>
      )}

      <div className="flex gap-2 mt-5 overflow-x-auto pb-1">
        <button
          onClick={() => {
            setPage(1);
            setStatus('');
          }}
          className={`h-9 px-4 rounded-full text-sm font-semibold border shrink-0 ${status === '' ? 'bg-brand border-brand text-white' : 'bg-panel border-line text-ink-soft'}`}
        >
          All
        </button>
        {STATUSES.map((s) => (
          <button
            key={s}
            onClick={() => {
              setPage(1);
              setStatus(s);
            }}
            className={`h-9 px-4 rounded-full text-sm font-semibold border shrink-0 capitalize ${status === s ? 'bg-brand border-brand text-white' : 'bg-panel border-line text-ink-soft'}`}
          >
            {s.replace('_', ' ')}
          </button>
        ))}
      </div>

      {error && <p className="text-red-600 text-sm mt-4">{error}</p>}

      <div className="mt-4 bg-panel border border-line rounded-card-lg overflow-hidden overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-line text-ink-faint text-xs uppercase tracking-wide">
              <th className="text-left px-4 py-2.5">Customer</th>
              <th className="text-left px-4 py-2.5">Helper</th>
              <th className="text-left px-4 py-2.5">Category</th>
              <th className="text-left px-4 py-2.5">Status</th>
              <th className="text-left px-4 py-2.5">Price</th>
              <th className="text-left px-4 py-2.5">Created</th>
            </tr>
          </thead>
          <tbody>
            {bookings.map((b) => (
              <tr key={b.id} className="border-b border-line last:border-b-0">
                <td className="px-4 py-3 text-ink">{b.customer_name ?? '—'}</td>
                <td className="px-4 py-3 text-ink-soft">{b.helper_name ?? '—'}</td>
                <td className="px-4 py-3 text-ink-soft">{b.category_name ?? '—'}</td>
                <td className="px-4 py-3 text-ink-soft capitalize">{b.status.replace('_', ' ')}</td>
                <td className="px-4 py-3 text-ink-soft">{b.agreed_price ? `₦${b.agreed_price.toLocaleString()}` : '—'}</td>
                <td className="px-4 py-3 text-ink-faint">{new Date(b.created_at).toLocaleDateString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {loading && (
          <div className="flex justify-center py-8">
            <Spinner className="w-5 h-5 text-ink-faint" />
          </div>
        )}
        {!loading && bookings.length === 0 && <p className="text-ink-soft text-sm text-center py-8">No bookings found.</p>}
      </div>

      <div className="flex items-center justify-between mt-4 text-sm text-ink-soft">
        <span>
          Page {page} of {totalPages} · {total} bookings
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
    </div>
  );
}
