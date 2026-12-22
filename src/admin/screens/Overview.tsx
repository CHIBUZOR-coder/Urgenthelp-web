import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Spinner } from '@/components/Spinner';
import { useAdminAuth } from '../AdminAuthContext';
import { ADMIN_BASE } from '../adminPath';
import {
  adminGetBookingStats,
  adminListUsers,
  adminListVerifications,
  adminListBookings,
  ApiError,
  type BookingStatsResponse,
  type AdminBookingItem,
  type BookingStatus,
} from '@/lib/api';

const STATUSES: BookingStatus[] = [
  'requested',
  'matched',
  'accepted',
  'en_route',
  'in_progress',
  'completed',
  'cancelled',
  'disputed',
];
const ACTIVE_STATUSES: BookingStatus[] = ['requested', 'matched', 'accepted', 'en_route', 'in_progress'];

function StatTile({
  label,
  value,
  accent,
}: {
  label: string;
  value: string | number;
  accent?: 'danger' | 'success';
}) {
  return (
    <div className="bg-panel border border-line rounded-card-lg p-4">
      <div className="text-ink-faint text-xs">{label}</div>
      <div
        className={`font-display font-semibold text-xl mt-1 ${
          accent === 'danger' ? 'text-red-600' : accent === 'success' ? 'text-emerald-600' : 'text-ink'
        }`}
      >
        {value}
      </div>
    </div>
  );
}

export function AdminOverview() {
  const navigate = useNavigate();
  const { accessToken } = useAdminAuth();
  const [stats, setStats] = useState<BookingStatsResponse | null>(null);
  const [totalUsers, setTotalUsers] = useState<number | null>(null);
  const [totalHelpers, setTotalHelpers] = useState<number | null>(null);
  const [pendingVerifications, setPendingVerifications] = useState<number | null>(null);
  const [latest, setLatest] = useState<AdminBookingItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    // Every one of these reuses an endpoint that already exists for another
    // screen (bookings stats, users list, verifications list) — there is no
    // dedicated "admin overview" endpoint on the backend, so this composes
    // one from what's already there rather than inventing numbers.
    Promise.allSettled([
      adminGetBookingStats(accessToken),
      adminListUsers({ page_size: 1 }, accessToken),
      adminListUsers({ role: 'helper', page_size: 1 }, accessToken),
      adminListVerifications({ status: 'pending', page_size: 1 }, accessToken),
      adminListBookings({ page: 1, page_size: 5 }, accessToken),
    ]).then(([statsRes, usersRes, helpersRes, verificationsRes, latestRes]) => {
      if (cancelled) return;
      if (statsRes.status === 'fulfilled') setStats(statsRes.value);
      else setError(statsRes.reason instanceof ApiError ? statsRes.reason.message : 'Could not load booking stats.');
      if (usersRes.status === 'fulfilled') setTotalUsers(usersRes.value.total);
      if (helpersRes.status === 'fulfilled') setTotalHelpers(helpersRes.value.total);
      if (verificationsRes.status === 'fulfilled') setPendingVerifications(verificationsRes.value.total);
      if (latestRes.status === 'fulfilled') setLatest(latestRes.value.items);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const activeNow = stats
    ? ACTIVE_STATUSES.reduce((sum, s) => sum + (stats.counts_by_status[s] ?? 0), 0)
    : null;
  const maxStatusCount = stats ? Math.max(1, ...STATUSES.map((s) => stats.counts_by_status[s] ?? 0)) : 1;

  if (loading) {
    return (
      <div className="p-6 flex justify-center">
        <Spinner className="w-6 h-6 text-ink-faint" />
      </div>
    );
  }

  return (
    <div className="p-6 max-w-5xl">
      <h1 className="font-display font-semibold text-xl text-ink">Overview</h1>
      {stats && <p className="text-ink-faint text-xs mt-1">As of {new Date(stats.as_of).toLocaleString()}</p>}

      {error && <p className="text-red-600 text-sm mt-4">{error}</p>}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-4">
        <StatTile label="Total bookings" value={stats?.total_bookings ?? '—'} />
        <StatTile label="Active now" value={activeNow ?? '—'} />
        <StatTile label="Completed" value={stats?.counts_by_status.completed ?? 0} accent="success" />
        <StatTile
          label="Disputed"
          value={stats?.counts_by_status.disputed ?? 0}
          accent={stats && (stats.counts_by_status.disputed ?? 0) > 0 ? 'danger' : undefined}
        />
        <StatTile
          label="Last 7 days"
          value={
            stats
              ? `${stats.weekly_comparison.current_7d_count} (${stats.weekly_comparison.delta >= 0 ? '+' : ''}${stats.weekly_comparison.delta})`
              : '—'
          }
        />
        <StatTile label="Total users" value={totalUsers ?? '—'} />
        <StatTile label="Total helpers" value={totalHelpers ?? '—'} />
        <StatTile
          label="Pending verifications"
          value={pendingVerifications ?? '—'}
          accent={pendingVerifications ? 'danger' : undefined}
        />
      </div>

      {stats && (
        <div className="bg-panel border border-line rounded-card-lg p-4 mt-5">
          <div className="font-semibold text-ink text-sm mb-3">Bookings by status</div>
          <div className="flex flex-col gap-2">
            {STATUSES.map((s) => {
              const count = stats.counts_by_status[s] ?? 0;
              return (
                <div key={s} className="flex items-center gap-3">
                  <span className="w-24 shrink-0 text-xs text-ink-soft capitalize">{s.replace('_', ' ')}</span>
                  <div className="flex-1 h-2.5 rounded-full bg-panel-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${s === 'disputed' ? 'bg-red-500' : 'bg-brand'}`}
                      style={{ width: `${(count / maxStatusCount) * 100}%` }}
                    />
                  </div>
                  <span className="w-8 shrink-0 text-xs text-ink-faint text-right">{count}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      <div className="bg-panel border border-dashed border-line rounded-card-lg p-4 mt-5 text-sm text-ink-soft">
        Live helper map isn't shown here — the backend doesn't expose an admin-scoped live-location
        endpoint yet.
      </div>

      <div className="mt-5">
        <div className="font-semibold text-ink text-sm mb-2">Latest bookings</div>
        <div className="bg-panel border border-line rounded-card-lg overflow-hidden overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-line text-ink-faint text-xs uppercase tracking-wide">
                <th className="text-left px-4 py-2.5">Customer</th>
                <th className="text-left px-4 py-2.5">Helper</th>
                <th className="text-left px-4 py-2.5">Category</th>
                <th className="text-left px-4 py-2.5">Status</th>
                <th className="text-left px-4 py-2.5">Created</th>
              </tr>
            </thead>
            <tbody>
              {latest.map((b) => (
                <tr
                  key={b.id}
                  onClick={() => navigate(`${ADMIN_BASE}/bookings/${b.id}`, { state: { booking: b } })}
                  className="border-b border-line last:border-b-0 hover:bg-panel-2 cursor-pointer"
                >
                  <td className="px-4 py-3 text-ink">{b.customer_name ?? '—'}</td>
                  <td className="px-4 py-3 text-ink-soft">{b.helper_name ?? '—'}</td>
                  <td className="px-4 py-3 text-ink-soft">{b.category_name ?? '—'}</td>
                  <td className="px-4 py-3 text-ink-soft capitalize">{b.status.replace('_', ' ')}</td>
                  <td className="px-4 py-3 text-ink-faint">{new Date(b.created_at).toLocaleDateString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
          {latest.length === 0 && <p className="text-ink-soft text-sm text-center py-8">No bookings yet.</p>}
        </div>
        <Link to={`${ADMIN_BASE}/bookings`} className="inline-block mt-2 text-brand text-sm font-semibold">
          View all bookings →
        </Link>
      </div>
    </div>
  );
}
