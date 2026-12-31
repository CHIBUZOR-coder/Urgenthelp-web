import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Calendar, MapPin } from 'lucide-react';
import { AppShell } from '@/components/shell/AppShell';
import { Skeleton } from '@/components/Skeleton';
import { PaginationControls } from '@/components/Pagination';
import { usePaginatedList } from '@/hooks/usePaginatedList';
import { useAuth } from '@/context/AuthContext';
import { useBookingRequest } from '@/context/BookingRequestContext';
import { ApiError, getCustomerBookings, getBookingPaymentSummary, type BookingResponse, type BookingStatus, type PaymentStatus } from '@/lib/api';
import { formatScheduleDisplay } from '@/lib/booking';
import { formatNgn } from '@/lib/currency';

const TABS = ['Upcoming', 'Past'] as const;
const UPCOMING_STATUSES: BookingStatus[] = [
  'requested',
  'matched',
  'accepted',
  'en_route',
  'in_progress',
  'awaiting_confirmation',
];
const PAST_STATUSES: BookingStatus[] = ['completed', 'cancelled', 'disputed'];
// Confirmed live against the backend: both reschedule AND cancel are only
// allowed before a helper is actually on the way — en_route/in_progress are
// excluded even though they're still "Upcoming" (cancel specifically 422s
// with "Cannot transition booking from 'en_route'/'in_progress' to
// 'cancelled'" once the helper has set off). Shared set, not a coincidence.
const RESCHEDULABLE_STATUSES: BookingStatus[] = ['requested', 'matched', 'accepted'];
// Matches ReviewAndPay.tsx's real payment-eligibility window (payment can be
// initiated from 'accepted' on, not just 'in_progress').
const PAYABLE_STATUSES: BookingStatus[] = ['accepted', 'en_route', 'in_progress'];

function statusBadge(status: BookingStatus) {
  if (status === 'completed') return { text: 'Completed', className: 'bg-panel-2 text-ink-soft' };
  if (status === 'awaiting_confirmation') return { text: 'Confirm job', className: 'bg-amber-50 text-amber-800' };
  if (status === 'disputed') return { text: 'Disputed', className: 'bg-amber-50 text-amber-800' };
  if (status === 'cancelled') return { text: 'Cancelled', className: 'bg-rose-50 text-rose-700' };
  // No helper has actually accepted yet — badging this the same green
  // "Confirmed" as a genuinely accepted booking read as a lie (confirmed
  // live: a 'matched' booking with only a pending offer showed "Confirmed"
  // next to its real "No payment recorded" state).
  if (status === 'requested' || status === 'matched') return { text: 'Finding helper', className: 'bg-amber-50 text-amber-800' };
  return { text: 'Confirmed', className: 'bg-success/10 text-success' };
}

function PaymentStatusBadge({
  bookingId,
  accessToken,
  onPay,
}: {
  bookingId: string;
  accessToken: string;
  onPay: () => void;
}) {
  const [status, setStatus] = useState<PaymentStatus | 'loading' | 'not_started' | 'unavailable'>('loading');
  const [authorizationUrl, setAuthorizationUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    getBookingPaymentSummary(bookingId, accessToken)
      .then((summary) => {
        if (active) {
          setStatus(summary.payment.status);
          setAuthorizationUrl(summary.payment.authorization_url);
          setError(null);
        }
      })
      .catch((err: unknown) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 404) {
          setStatus('not_started');
          setAuthorizationUrl(null);
          setError(null);
          return;
        }
        setStatus('unavailable');
        setError(err instanceof ApiError ? err.message : 'Could not load payment status.');
      });
    return () => { active = false; };
  }, [bookingId, accessToken, refreshKey]);

  if (status === 'loading') return <span className="text-ink-faint text-xs">Checking payment…</span>;
  return (
    <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs">
      {status === 'not_started' ? (
        <span className="text-ink-soft">No payment recorded</span>
      ) : status === 'unavailable' ? (
        <span className="text-danger" role="alert">{error ?? 'Payment status unavailable'}</span>
      ) : (
        <span className="text-ink-soft capitalize">Payment: {status}</span>
      )}
      {status === 'unavailable' && (
        <button type="button" onClick={() => setRefreshKey((key) => key + 1)} className="text-brand font-semibold underline">
          Retry
        </button>
      )}
      {status === 'pending' && authorizationUrl && (
        // Always route back into Review & Pay rather than linking straight
        // out to the provider — that screen owns the one trustworthy,
        // consistent checkout experience (escrow messaging, in-app popup)
        // regardless of which screen the customer started from.
        <button type="button" onClick={onPay} className="text-brand font-semibold underline">
          Continue checkout
        </button>
      )}
      {(status === 'not_started' || status === 'failed') && (
        <button type="button" onClick={onPay} className="text-brand font-semibold underline">
          {status === 'failed' ? 'Try payment again' : 'Pay online'}
        </button>
      )}
      {(status === 'pending' || status === 'failed') && (
        <button type="button" onClick={() => setRefreshKey((key) => key + 1)} className="text-brand font-semibold underline">
          Refresh status
        </button>
      )}
    </div>
  );
}

export function Bookings() {
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const { setBookingId } = useBookingRequest();
  const [tab, setTab] = useState<(typeof TABS)[number]>('Upcoming');
  const statuses = useMemo(() => (tab === 'Upcoming' ? UPCOMING_STATUSES : PAST_STATUSES), [tab]);

  const list = usePaginatedList<BookingResponse>({
    resetKey: tab,
    pageSize: 10,
    enabled: Boolean(accessToken),
    // The backend's status filter is single-value, so fetch a larger window
    // unfiltered and paginate/filter by this tab's statuses client-side —
    // otherwise a page can under-fill just because some of its raw rows
    // belonged to the other tab.
    fetchPage: async (page, pageSize) => {
      const res = await getCustomerBookings({ page: 1, page_size: 50 }, accessToken!);
      const filtered = res.items.filter((b) => statuses.includes(b.status));
      const start = (page - 1) * pageSize;
      return { items: filtered.slice(start, start + pageSize), total: filtered.length };
    },
  });

  function openBooking(b: BookingResponse) {
    if (!UPCOMING_STATUSES.includes(b.status)) return;
    setBookingId(b.id);
    if (b.status === 'requested' || b.status === 'matched') {
      navigate(`/request/waiting-for-helper/${b.id}`);
    } else if (b.status === 'in_progress' || b.status === 'awaiting_confirmation') {
      navigate(`/request/in-progress/${b.id}`);
    } else {
      navigate(`/request/tracking/${b.id}`);
    }
  }

  function openPayment(b: BookingResponse) {
    setBookingId(b.id);
    navigate(`/request/review/${encodeURIComponent(b.id)}`);
  }

  if (list.initialLoading) {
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
          {list.items.length === 0 && !list.error && (
            <p className="text-ink-soft text-sm">No {tab.toLowerCase()} bookings yet.</p>
          )}
          {list.items.map((b) => {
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
                    {formatScheduleDisplay(b) ??
                      new Date(b.created_at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short' })}
                  </div>
                  <div className="flex items-center gap-2 mt-1.5 text-ink-soft text-sm">
                    <MapPin className="w-4 h-4 shrink-0" />
                    {b.address}
                  </div>
                </button>
                {accessToken && PAYABLE_STATUSES.includes(b.status) && (
                  <div className="mt-3">
                    <PaymentStatusBadge
                      bookingId={b.id}
                      accessToken={accessToken}
                      onPay={() => openPayment(b)}
                    />
                  </div>
                )}
                <div className="flex items-center justify-between mt-3 pt-3 border-t border-line">
                  {(b.agreed_price ?? b.recommended_price) != null && (
                    <span className="font-display font-semibold text-base text-ink">
                      {formatNgn((b.agreed_price ?? b.recommended_price)!)}
                    </span>
                  )}
                  {RESCHEDULABLE_STATUSES.includes(b.status) && (
                    <div className="flex items-center gap-4">
                      <button
                        type="button"
                        onClick={() => navigate(`/request/reschedule/${b.id}`)}
                        className="text-brand text-sm font-bold"
                      >
                        Reschedule
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate(`/request/cancel/${b.id}`)}
                        className="text-danger text-sm font-bold"
                      >
                        Cancel
                      </button>
                    </div>
                  )}
                  {b.status === 'completed' && (
                    <button type="button" onClick={() => navigate('/request/job-details')} className="text-brand text-sm font-bold">
                      Book again
                    </button>
                  )}
                </div>
                {b.status === 'completed' &&
                  b.warranty_included &&
                  (b.warranty_callback_status != null ||
                    (b.warranty_expires_at != null && new Date(b.warranty_expires_at) > new Date())) && (
                    <button
                      type="button"
                      onClick={() => navigate(`/request/warranty-callback/${b.id}`)}
                      className="mt-2 text-amber-700 text-sm font-bold"
                    >
                      {b.warranty_callback_status == null
                        ? 'Something wrong? Request a callback'
                        : b.warranty_callback_status === 'open'
                          ? 'Callback requested: view status'
                          : b.warranty_callback_status === 'resolved'
                            ? 'Callback resolved'
                            : 'Callback not resolved in time'}
                    </button>
                  )}
              </div>
            );
          })}
        </div>

        <PaginationControls list={list} />
      </div>
    </AppShell>
  );
}
