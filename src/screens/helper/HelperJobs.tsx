import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, ChevronRight } from 'lucide-react';
import { AppShell, HELPER_NAV_ITEMS } from '@/components/shell/AppShell';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { getHelperBookings, ApiError, type BookingResponse, type BookingStatus } from '@/lib/api';
import { formatNgn } from '@/lib/currency';

// Where tapping an upcoming job should resume: 'accepted' goes to
// HelperJobWon, which gates leaving behind the customer having funded
// escrow (live backend now rejects en-route/start with 402 until paid) —
// 'en_route' skips straight to HelperNavigate since escrow is already
// settled by then. HelperNavigate's own "I've arrived" button re-checks the
// real status and does whatever transition is actually needed from there.
function resumePathFor(booking: BookingResponse): string | null {
  if (booking.status === 'accepted') return `/helper/job-won/${booking.id}`;
  if (booking.status === 'en_route') return `/helper/navigate/${booking.id}`;
  if (booking.status === 'in_progress') return `/helper/job-in-progress/${booking.id}`;
  if (booking.status === 'awaiting_confirmation') return `/helper/job-done/${booking.id}`;
  return null;
}

const TABS = ['Upcoming', 'History'] as const;
const UPCOMING_STATUSES: BookingStatus[] = ['accepted', 'en_route', 'in_progress', 'awaiting_confirmation'];
const HISTORY_STATUSES: BookingStatus[] = ['completed', 'cancelled', 'disputed'];

function statusBadge(status: BookingStatus) {
  if (status === 'completed') return { text: 'Completed', className: 'bg-panel-2 text-ink-soft' };
  if (status === 'awaiting_confirmation') return { text: 'Awaiting confirmation', className: 'bg-amber-50 text-amber-800' };
  if (status === 'disputed') return { text: 'Disputed', className: 'bg-amber-50 text-amber-800' };
  if (status === 'cancelled') return { text: 'Cancelled', className: 'bg-rose-50 text-rose-700' };
  return { text: 'Confirmed', className: 'bg-success/10 text-success' };
}

export function HelperJobs() {
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Upcoming');
  const [bookings, setBookings] = useState<BookingResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    let firstLoad = true;

    // No multi-status filter on this endpoint — fetch a page unfiltered and
    // bucket client-side. "requested"/"matched" (pending offers awaiting a
    // response) are surfaced separately via the Home screen's job card, not
    // listed here.
    //
    // Polls while mounted so a job that gets cancelled elsewhere (e.g. the
    // customer cancels while this list is already open) drops out of
    // "Upcoming" promptly instead of only updating on next visit.
    function load() {
      if (firstLoad) setLoading(true);
      getHelperBookings({ page_size: 50 }, accessToken!)
        .then((res) => {
          if (!cancelled) setBookings(res.items);
        })
        .catch((err) => {
          if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load your jobs. Please try again.');
        })
        .finally(() => {
          if (!cancelled) setLoading(false);
          firstLoad = false;
        });
    }

    load();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') load();
    }, 5000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [accessToken]);

  const statuses = tab === 'Upcoming' ? UPCOMING_STATUSES : HISTORY_STATUSES;
  const items = bookings.filter((b) => statuses.includes(b.status));

  return (
    <AppShell items={HELPER_NAV_ITEMS}>
      <div className="px-5 md:px-8 pt-4 pb-8 max-w-3xl">
        <h1 className="font-display font-semibold text-[22px] text-ink">Jobs</h1>

        <div className="flex p-1 bg-panel-2 rounded-pill mt-4 max-w-xs">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => setTab(t)}
              className={`flex-1 h-10 rounded-pill text-sm font-bold transition ${tab === t ? 'bg-panel text-ink' : 'text-ink-soft'}`}
            >
              {t}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-10">
            <Spinner className="w-5 h-5 text-brand" />
          </div>
        ) : error ? (
          <p className="text-red-600 text-sm mt-5">{error}</p>
        ) : (
          <div className="flex flex-col gap-3 mt-5">
            {items.length === 0 && <p className="text-ink-soft text-sm">No {tab.toLowerCase()} jobs yet.</p>}
            {items.map((j) => {
              const badge = statusBadge(j.status);
              const resumePath = resumePathFor(j);
              const Wrapper = resumePath ? 'button' : 'div';
              return (
                <Wrapper
                  key={j.id}
                  {...(resumePath ? { type: 'button' as const, onClick: () => navigate(resumePath) } : {})}
                  className="bg-panel border border-line rounded-card-lg p-4 text-left w-full"
                >
                  <div className="flex items-center justify-between">
                    <span className={`inline-flex items-center h-6 px-2 rounded-full text-xs font-medium ${badge.className}`}>{badge.text}</span>
                    <span className="text-ink-faint text-xs">{j.id.slice(0, 8)}</span>
                  </div>
                  <div className="flex items-center justify-between mt-3">
                    <div className="font-semibold text-ink text-base">{j.category_name ?? 'Service request'}</div>
                    {resumePath && <ChevronRight className="w-4 h-4 text-ink-faint shrink-0" />}
                  </div>
                  <div className="text-ink-soft text-sm">{j.address}</div>
                  <div className="flex items-center gap-2 mt-2 text-ink-soft text-sm">
                    <Calendar className="w-4 h-4 shrink-0" />
                    {new Date(j.created_at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
                  </div>
                  {j.agreed_price != null && (
                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-line">
                      <span className="font-display font-semibold text-base text-ink">{formatNgn(j.agreed_price)}</span>
                      {resumePath && <span className="text-brand text-xs font-bold">Continue</span>}
                    </div>
                  )}
                </Wrapper>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
