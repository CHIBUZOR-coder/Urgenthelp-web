import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, MapPin, ChevronRight } from 'lucide-react';
import { AppShell } from '@/components/shell/AppShell';
import { Skeleton } from '@/components/Skeleton';
import { useAuth } from '@/context/AuthContext';
import { getCustomerBookings, ApiError, type BookingResponse, type BookingStatus } from '@/lib/api';

const TABS = ['Upcoming', 'Past'] as const;
const UPCOMING_STATUSES: BookingStatus[] = ['requested', 'matched', 'accepted', 'en_route', 'in_progress'];
const PAST_STATUSES: BookingStatus[] = ['completed', 'cancelled', 'disputed'];

function statusBadge(status: BookingStatus) {
  if (status === 'completed') return { text: 'Completed', className: 'bg-panel-2 text-ink-soft' };
  if (status === 'cancelled' || status === 'disputed') return { text: 'Cancelled', className: 'bg-rose-50 text-rose-700' };
  return { text: 'Confirmed', className: 'bg-success/10 text-success' };
}

export function Bookings() {
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Upcoming');
  const [bookings, setBookings] = useState<BookingResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    setLoading(true);
    setError(null);
    // Same constraint as HelperJobs.tsx — the status filter is single-value,
    // not a list, so fetch unfiltered and bucket client-side.
    getCustomerBookings({ page_size: 50 }, accessToken)
      .then((res) => setBookings(res.items))
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load your bookings. Please try again.'))
      .finally(() => setLoading(false));
  }, [accessToken]);

  const statuses = tab === 'Upcoming' ? UPCOMING_STATUSES : PAST_STATUSES;
  const items = bookings.filter((b) => statuses.includes(b.status));

  function openBooking(b: BookingResponse) {
    if (UPCOMING_STATUSES.includes(b.status)) navigate('/request/tracking');
  }

  if (loading) {
    return (
      <AppShell>
        <div className="px-5 md:px-8 pt-4 pb-8 max-w-3xl">
          <h1 className="font-display font-semibold text-[22px] text-ink">Bookings</h1>
          <Skeleton className="mt-4 h-11 w-full max-w-xs rounded-pill" />
          <div className="flex flex-col gap-3 mt-5">
            {Array.from({ length: 3 }).map((_, i) => (
              <Skeleton key={i} className="h-[164px] w-full rounded-card-lg" />
            ))}
          </div>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="px-5 md:px-8 pt-4 pb-8 max-w-3xl">
        <h1 className="font-display font-semibold text-[22px] text-ink">Bookings</h1>

        <div className="flex p-1 bg-panel-2 rounded-pill mt-4 max-w-xs">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex-1 h-10 rounded-pill text-sm font-bold transition ${
                tab === t ? 'bg-panel text-ink' : 'text-ink-soft'
              }`}
            >
              {t}
            </button>
          ))}
        </div>

        {error ? (
          <p className="text-red-600 text-sm mt-5">{error}</p>
        ) : (
          <div className="flex flex-col gap-3 mt-5">
            {items.length === 0 && (
              <p className="text-ink-soft text-sm">No {tab.toLowerCase()} bookings yet.</p>
            )}
            {items.map((b) => {
              const badge = statusBadge(b.status);
              return (
                <div key={b.id} className="bg-panel border border-line rounded-card-lg p-4">
                  <button type="button" onClick={() => openBooking(b)} className="w-full text-left">
                    <div className="flex items-center justify-between">
                      <span className={`inline-flex items-center h-6 px-2 rounded-full text-xs font-medium ${badge.className}`}>
                        {badge.text}
                      </span>
                      <span className="text-ink-faint text-xs">{b.id.slice(0, 8)}</span>
                    </div>
                    <div className="mt-3">
                      <div className="font-semibold text-ink text-base truncate">{b.category_name ?? 'Service request'}</div>
                    </div>
                    <div className="flex items-center gap-2 mt-3 text-ink-soft text-sm">
                      <Calendar className="w-4 h-4 shrink-0" />
                      {new Date(b.created_at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
                    </div>
                    <div className="flex items-center gap-2 mt-1.5 text-ink-soft text-sm">
                      <MapPin className="w-4 h-4 shrink-0" />
                      {b.address}
                    </div>
                  </button>
                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-line">
                    {(b.agreed_price ?? b.recommended_price) != null && (
                      <span className="font-display font-semibold text-base text-ink">
                        ₦{(b.agreed_price ?? b.recommended_price)!.toLocaleString()}
                      </span>
                    )}
                    {UPCOMING_STATUSES.includes(b.status) && (
                      <button type="button" onClick={() => navigate('/request/cancel')} className="text-danger text-sm font-bold">
                        Cancel
                      </button>
                    )}
                    {b.status === 'completed' && (
                      <button type="button" onClick={() => navigate('/request/job-details')} className="text-brand text-sm font-bold">
                        Book again
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
