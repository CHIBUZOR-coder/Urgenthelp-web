import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, MapPin, ChevronRight } from 'lucide-react';
import { AppShell } from '@/components/shell/AppShell';
import { Skeleton } from '@/components/Skeleton';
import { BOOKINGS, type BookingListItem } from '@/mocks/bookings';

const TABS = ['Upcoming', 'Past'] as const;

function statusBadge(status: BookingListItem['status']) {
  if (status === 'upcoming') return { text: 'Confirmed', className: 'bg-emerald-50 text-emerald-700' };
  if (status === 'completed') return { text: 'Completed', className: 'bg-panel-2 text-ink-soft' };
  return { text: 'Cancelled', className: 'bg-rose-50 text-rose-700' };
}

export function Bookings() {
  const navigate = useNavigate();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Upcoming');
  const [loading, setLoading] = useState(true);
  const items = BOOKINGS.filter((b) => (tab === 'Upcoming' ? b.status === 'upcoming' : b.status !== 'upcoming'));

  useEffect(() => {
    // TODO: replace with the real data fetch once Bookings pulls from the API instead of mocks.
    const t = setTimeout(() => setLoading(false), 600);
    return () => clearTimeout(t);
  }, []);

  function openBooking(b: BookingListItem) {
    if (b.status === 'upcoming') navigate('/request/tracking');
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
                    <span className="text-ink-faint text-xs">{b.id}</span>
                  </div>
                  <div className="flex items-center gap-3 mt-3">
                    <img src={b.helperAvatar} alt="" className="w-12 h-12 rounded-full object-cover shrink-0" />
                    <div className="flex-1 min-w-0">
                      <div className="font-semibold text-ink text-base truncate">{b.serviceName}</div>
                      <div className="text-ink-soft text-sm">{b.helperName}</div>
                    </div>
                    <ChevronRight className="w-4 h-4 text-ink-faint shrink-0" />
                  </div>
                  <div className="flex items-center gap-2 mt-3 text-ink-soft text-sm">
                    <Calendar className="w-4 h-4 shrink-0" />
                    {b.when}
                  </div>
                  <div className="flex items-center gap-2 mt-1.5 text-ink-soft text-sm">
                    <MapPin className="w-4 h-4 shrink-0" />
                    {b.address}
                  </div>
                </button>
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-line">
                  <span className="font-display font-semibold text-base text-ink">₦{b.price.toLocaleString()}</span>
                  {b.status === 'upcoming' && (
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
      </div>
    </AppShell>
  );
}
