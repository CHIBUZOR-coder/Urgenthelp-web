import { useEffect, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { useAdminAuth } from '../AdminAuthContext';
import { ADMIN_BASE } from '../adminPath';
import { adminGetBooking, adminGetUser, ApiError, type AdminBookingItem, type BookingResponse, type BookingStatus } from '@/lib/api';
import { formatNgn } from '@/lib/currency';

const STATUS_BADGE: Record<BookingStatus, { text: string; className: string }> = {
  requested: { text: 'Requested', className: 'bg-panel-2 text-ink-soft' },
  matched: { text: 'Matched', className: 'bg-sky-100 text-sky-700' },
  accepted: { text: 'Accepted', className: 'bg-sky-100 text-sky-700' },
  en_route: { text: 'En route', className: 'bg-sky-100 text-sky-700' },
  in_progress: { text: 'In progress', className: 'bg-sky-100 text-sky-700' },
  awaiting_confirmation: { text: 'Awaiting confirmation', className: 'bg-amber-100 text-amber-800' },
  completed: { text: 'Completed', className: 'bg-emerald-100 text-emerald-700' },
  cancelled: { text: 'Cancelled', className: 'bg-rose-100 text-rose-700' },
  disputed: { text: 'Disputed', className: 'bg-red-100 text-red-700' },
};

export function AdminBookingDetail() {
  const navigate = useNavigate();
  const location = useLocation();
  const { bookingId } = useParams<{ bookingId: string }>();
  const { accessToken } = useAdminAuth();
  const stateBooking = (location.state as { booking?: AdminBookingItem } | null)?.booking;
  const [booking, setBooking] = useState<BookingResponse | null>(stateBooking ?? null);
  const [customerName, setCustomerName] = useState<string | null>(stateBooking?.customer_name ?? null);
  const [helperName, setHelperName] = useState<string | null>(stateBooking?.helper_name ?? null);
  const [customerPhone, setCustomerPhone] = useState<string | null>(null);
  const [helperPhone, setHelperPhone] = useState<string | null>(null);
  const [loading, setLoading] = useState(!stateBooking);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken || !bookingId) return;
    let cancelled = false;
    if (!stateBooking) setLoading(true);
    adminGetBooking(bookingId, accessToken)
      .then(async (b) => {
        if (cancelled) return;
        setBooking(b);
        const [customer, helper] = await Promise.allSettled([
          adminGetUser(b.customer_id, accessToken),
          b.helper_id ? adminGetUser(b.helper_id, accessToken) : Promise.reject(),
        ]);
        if (cancelled) return;
        if (customer.status === 'fulfilled') {
          setCustomerName(customer.value.full_name);
          setCustomerPhone(customer.value.phone);
        }
        if (helper.status === 'fulfilled') {
          setHelperName(helper.value.full_name);
          setHelperPhone(helper.value.phone);
        }
      })
      .catch((err) => {
        if (!cancelled && !stateBooking) setError(err instanceof ApiError ? err.message : 'Could not load this booking.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, bookingId, stateBooking]);

  if (loading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner className="w-6 h-6 text-ink-faint" />
      </div>
    );
  }

  if (!booking) {
    return (
      <div className="p-6 max-w-2xl">
        <button onClick={() => navigate(`${ADMIN_BASE}/bookings`)} className="inline-flex items-center gap-1.5 text-ink-soft text-sm mb-4">
          <ChevronLeft className="w-4 h-4" /> Back to bookings
        </button>
        <p className="text-red-600 text-sm">{error ?? 'Booking not found.'}</p>
      </div>
    );
  }

  const b = booking;
  const badge = STATUS_BADGE[b.status];

  return (
    <div className="p-6 max-w-3xl">
      <button onClick={() => navigate(`${ADMIN_BASE}/bookings`)} className="inline-flex items-center gap-1.5 text-ink-soft text-sm mb-4">
        <ChevronLeft className="w-4 h-4" /> Back to bookings
      </button>

      <div className="bg-panel border border-line rounded-card-lg p-5">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="font-display font-semibold text-xl text-ink">{b.category_name ?? 'Service'}</h1>
            <p className="text-ink-faint text-xs mt-0.5">
              UH-{b.id.slice(0, 4).toUpperCase()} · <span className="capitalize">{b.urgency}</span>
            </p>
          </div>
          <span className={`text-xs font-semibold px-2.5 py-1 rounded-full shrink-0 ${badge.className}`}>{badge.text}</span>
        </div>

        <div className="grid grid-cols-2 gap-4 mt-5 pt-5 border-t border-line text-sm">
          <div>
            <dt className="text-ink-faint">Customer</dt>
            <dd className="text-ink">{customerName ?? '—'}</dd>
            {customerPhone && <dd className="text-ink-faint text-xs">{customerPhone}</dd>}
          </div>
          <div>
            <dt className="text-ink-faint">Helper</dt>
            <dd className="text-ink">{helperName ?? 'Not yet assigned'}</dd>
            {helperPhone && <dd className="text-ink-faint text-xs">{helperPhone}</dd>}
          </div>
          <div>
            <dt className="text-ink-faint">Address</dt>
            <dd className="text-ink">{b.address}</dd>
          </div>
          <div>
            <dt className="text-ink-faint">Duration</dt>
            <dd className="text-ink">{b.duration_hours} hour{b.duration_hours === 1 ? '' : 's'}</dd>
          </div>
          {b.scheduled_at && (
            <div>
              <dt className="text-ink-faint">Scheduled</dt>
              <dd className="text-ink">{new Date(b.scheduled_at).toLocaleString()}</dd>
            </div>
          )}
          <div>
            <dt className="text-ink-faint">Matching mode</dt>
            <dd className="text-ink capitalize">{b.matching_mode}</dd>
          </div>
        </div>

        <div className="mt-5 pt-5 border-t border-line">
          <div className="text-ink-faint text-xs uppercase tracking-wide mb-2">Price</div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            {b.agreed_price != null ? (
              <div>
                <dt className="text-ink-faint">Agreed</dt>
                <dd className="font-display font-semibold text-ink text-base">{formatNgn(b.agreed_price)}</dd>
              </div>
            ) : (
              <>
                {b.customer_offer_price != null && (
                  <div>
                    <dt className="text-ink-faint">Customer's offer</dt>
                    <dd className="text-ink">{formatNgn(b.customer_offer_price)}</dd>
                  </div>
                )}
                {b.min_price != null && b.max_price != null && (
                  <div>
                    <dt className="text-ink-faint">Fair price range</dt>
                    <dd className="text-ink">{formatNgn(b.min_price)} – {formatNgn(b.max_price)}</dd>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {b.notes && (
          <div className="mt-5 pt-5 border-t border-line">
            <div className="text-ink-faint text-xs uppercase tracking-wide mb-1.5">Customer's notes</div>
            <p className="text-ink-soft text-sm whitespace-pre-wrap">{b.notes}</p>
          </div>
        )}

        {(b.cancellation_reason || b.cancelled_by) && (
          <div className="mt-5 pt-5 border-t border-line">
            <div className="text-ink-faint text-xs uppercase tracking-wide mb-1.5">Cancellation</div>
            <p className="text-ink-soft text-sm">
              {b.cancellation_reason ?? 'No reason given.'}
              {b.cancelled_by && <span className="text-ink-faint"> — raised by {b.cancelled_by}</span>}
            </p>
          </div>
        )}

        {b.offers.length > 0 && (
          <div className="mt-5 pt-5 border-t border-line">
            <div className="text-ink-faint text-xs uppercase tracking-wide mb-2">Offers</div>
            <div className="flex flex-col gap-2">
              {[...b.offers].sort((x, y) => x.rank - y.rank).map((o) => (
                <div key={o.id} className="flex items-center justify-between text-sm bg-panel-2 rounded-xl px-3 py-2">
                  <span className="text-ink-soft">Helper #{o.helper_id.slice(0, 8)} · rank {o.rank}</span>
                  <span className="text-ink capitalize">{o.status.replace('_', ' ')}</span>
                  <span className="text-ink">{o.proposed_price != null ? formatNgn(o.proposed_price) : '—'}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="mt-5 pt-5 border-t border-line flex justify-between text-xs text-ink-faint">
          <span>Created {new Date(b.created_at).toLocaleString()}</span>
          <span>Updated {new Date(b.updated_at).toLocaleString()}</span>
        </div>
      </div>
    </div>
  );
}
