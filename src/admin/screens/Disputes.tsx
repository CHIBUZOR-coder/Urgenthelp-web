import { useEffect, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { useAdminAuth } from '../AdminAuthContext';
import { adminListBookings, adminSuspendUser, ApiError, type AdminBookingItem } from '@/lib/api';

const PAGE_SIZE = 20;

export function AdminDisputes() {
  const { accessToken } = useAdminAuth();
  const [items, setItems] = useState<AdminBookingItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actingKey, setActingKey] = useState<string | null>(null);
  const [actionResult, setActionResult] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    adminListBookings({ status: 'disputed', page, page_size: PAGE_SIZE }, accessToken)
      .then((res) => {
        if (cancelled) return;
        setItems(res.items);
        setTotal(res.total);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load disputed bookings.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, page]);

  async function suspend(userId: string, bookingId: string, who: 'customer' | 'helper') {
    if (!accessToken) return;
    const key = `${bookingId}:${who}`;
    setActingKey(key);
    try {
      await adminSuspendUser(userId, accessToken);
      setActionResult((r) => ({ ...r, [key]: `${who === 'customer' ? 'Customer' : 'Helper'} suspended.` }));
    } catch (err) {
      setActionResult((r) => ({ ...r, [key]: err instanceof ApiError ? err.message : 'Could not suspend this user.' }));
    } finally {
      setActingKey(null);
    }
  }

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  return (
    <div className="p-6 max-w-4xl">
      <h1 className="font-display font-semibold text-xl text-ink">Disputes</h1>
      <p className="text-ink-soft text-sm mt-1">
        Bookings currently flagged as disputed. There's no dedicated dispute-resolution endpoint on the
        backend yet, so this re-uses the bookings list filtered to disputed status; suspending the
        customer or helper below is the only admin action currently available while a dispute is
        investigated.
      </p>

      {error && <p className="text-red-600 text-sm mt-4">{error}</p>}
      {loading && (
        <div className="flex justify-center py-10">
          <Spinner className="w-6 h-6 text-ink-faint" />
        </div>
      )}
      {!loading && items.length === 0 && !error && (
        <p className="text-ink-soft text-sm mt-6">No disputed bookings right now.</p>
      )}

      <div className="flex flex-col gap-3 mt-4">
        {items.map((b) => {
          const custKey = `${b.id}:customer`;
          const helpKey = `${b.id}:helper`;
          return (
            <div key={b.id} className="bg-panel border border-line rounded-card-lg p-4">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="w-7 h-7 rounded-full bg-red-50 text-red-600 flex items-center justify-center shrink-0">
                      <AlertTriangle className="w-3.5 h-3.5" />
                    </span>
                    <span className="font-semibold text-ink text-sm">{b.category_name ?? 'Service'}</span>
                  </div>
                  <div className="text-ink-soft text-xs mt-1">{b.address}</div>
                  <div className="text-ink-faint text-xs mt-0.5">Booked {new Date(b.created_at).toLocaleString()}</div>
                </div>
                <div className="text-right shrink-0">
                  {b.agreed_price != null && (
                    <div className="font-display font-semibold text-ink text-base">
                      ₦{b.agreed_price.toLocaleString()}
                    </div>
                  )}
                  <div className="text-ink-faint text-xs">#{b.id.slice(0, 8)}</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 mt-3 pt-3 border-t border-line text-sm">
                <div>
                  <div className="text-ink-faint text-xs">Customer</div>
                  <div className="text-ink">{b.customer_name ?? '—'}</div>
                </div>
                <div>
                  <div className="text-ink-faint text-xs">Helper</div>
                  <div className="text-ink">{b.helper_name ?? '—'}</div>
                </div>
              </div>

              {(b.cancellation_reason || b.cancelled_by) && (
                <div className="mt-3 pt-3 border-t border-line text-sm">
                  <div className="text-ink-faint text-xs">Reason on record</div>
                  <div className="text-ink-soft mt-0.5">
                    {b.cancellation_reason ?? 'No reason given.'}
                    {b.cancelled_by && <span className="text-ink-faint"> — raised by {b.cancelled_by}</span>}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-line">
                <button
                  type="button"
                  onClick={() => suspend(b.customer_id, b.id, 'customer')}
                  disabled={actingKey === custKey}
                  className="h-9 px-3.5 rounded-xl border border-line text-sm font-semibold text-ink disabled:opacity-50"
                >
                  {actingKey === custKey ? 'Suspending…' : 'Suspend customer'}
                </button>
                {b.helper_id && (
                  <button
                    type="button"
                    onClick={() => suspend(b.helper_id as string, b.id, 'helper')}
                    disabled={actingKey === helpKey}
                    className="h-9 px-3.5 rounded-xl border border-line text-sm font-semibold text-ink disabled:opacity-50"
                  >
                    {actingKey === helpKey ? 'Suspending…' : 'Suspend helper'}
                  </button>
                )}
              </div>
              {actionResult[custKey] && <p className="text-xs text-ink-soft mt-2">{actionResult[custKey]}</p>}
              {actionResult[helpKey] && <p className="text-xs text-ink-soft mt-2">{actionResult[helpKey]}</p>}
            </div>
          );
        })}
      </div>

      {total > PAGE_SIZE && (
        <div className="flex items-center justify-between mt-4 text-sm text-ink-soft">
          <span>
            Page {page} of {totalPages} · {total} disputed
          </span>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="px-3 h-9 rounded-xl border border-line disabled:opacity-40"
            >
              Previous
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="px-3 h-9 rounded-xl border border-line disabled:opacity-40"
            >
              Next
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
