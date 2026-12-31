import { useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { ChevronLeft, Clock } from 'lucide-react';
import { FlowHeader } from '@/components/shell/FlowHeader';
import { FlowScreenShell } from '@/components/shell/FlowScreenShell';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { useBookingRequest } from '@/context/BookingRequestContext';
import { rescheduleBooking, getBooking, ApiError, type BookingStatus } from '@/lib/api';
import { toScheduledAt } from '@/lib/booking';

// Per the backend (per Bookings.tsx's existing comment, and matching cancel's
// confirmed-live behavior of locking out once en_route or later) —
// rescheduling is only allowed before a helper is actually on the way.
const RESCHEDULABLE_STATUSES: BookingStatus[] = ['requested', 'matched', 'accepted'];

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const TIMES = [
  { label: '8:00 AM', value: '08:00' },
  { label: '9:00 AM', value: '09:00' },
  { label: '10:00 AM', value: '10:00' },
  { label: '12:00 PM', value: '12:00' },
  { label: '2:00 PM', value: '14:00' },
  { label: '4:00 PM', value: '16:00' },
];

function toDateValue(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function RescheduleBooking() {
  const navigate = useNavigate();
  const { bookingId: routeBookingId } = useParams<{ bookingId?: string }>();
  const { bookingId: contextBookingId } = useBookingRequest();
  const bookingId = routeBookingId ?? contextBookingId;
  const { accessToken } = useAuth();

  const today = useMemo(() => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  }, []);
  const days = useMemo(() => Array.from({ length: 14 }, (_, i) => new Date(today.getFullYear(), today.getMonth(), today.getDate() + i)), [today]);

  const [selectedDateValue, setSelectedDateValue] = useState<string | null>(null);
  const [selectedTimeValue, setSelectedTimeValue] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [blockedStatus, setBlockedStatus] = useState<BookingStatus | null>(null);

  useEffect(() => {
    if (!accessToken || !bookingId) {
      setChecking(false);
      return;
    }
    let cancelled = false;
    getBooking(bookingId, accessToken)
      .then((booking) => {
        if (!cancelled && !RESCHEDULABLE_STATUSES.includes(booking.status)) {
          setBlockedStatus(booking.status);
        }
      })
      .catch(() => {
        // Can't confirm eligibility — let the real reschedule attempt below
        // surface whatever the backend says, rather than blocking here.
      })
      .finally(() => {
        if (!cancelled) setChecking(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken, bookingId]);

  async function confirmReschedule() {
    if (!accessToken || !bookingId || !selectedDateValue || !selectedTimeValue) return;
    setSaving(true);
    setError(null);
    try {
      await rescheduleBooking(bookingId, toScheduledAt(selectedDateValue, selectedTimeValue), accessToken);
      navigate('/bookings');
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not reschedule this booking. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  if (!bookingId) {
    return (
      <FlowScreenShell>
        <FlowHeader title="Reschedule booking" />
        <div className="px-5 md:px-8 pt-6">
          <p className="text-ink-soft text-sm">We couldn't find this booking.</p>
          <button onClick={() => navigate('/bookings')} className="text-brand font-semibold text-sm mt-3">
            Back to bookings
          </button>
        </div>
      </FlowScreenShell>
    );
  }

  if (checking) {
    return (
      <FlowScreenShell>
        <FlowHeader title="Reschedule booking" />
        <div className="flex-1 flex items-center justify-center">
          <Spinner className="w-6 h-6 text-brand" />
        </div>
      </FlowScreenShell>
    );
  }

  if (blockedStatus) {
    const isUnderway = blockedStatus === 'en_route' || blockedStatus === 'in_progress';
    return (
      <FlowScreenShell>
        <FlowHeader title="Reschedule booking" />
        <div className="px-5 md:px-8 pt-10 flex-1 flex flex-col items-center text-center">
          <p className="text-ink-soft text-base">
            {isUnderway
              ? 'Your helper is already on the way or has started, so this booking can no longer be rescheduled.'
              : `This booking is already ${blockedStatus}.`}
          </p>
          <button onClick={() => navigate('/bookings')} className="btn btn-primary w-full mt-6">
            Back to bookings
          </button>
        </div>
      </FlowScreenShell>
    );
  }

  return (
    <FlowScreenShell>
      <FlowHeader title="Reschedule booking" />
      <div className="px-5 md:px-8 pt-2 flex-1 flex flex-col">
        <h1 className="font-display font-semibold text-[22px] leading-[28px] tracking-[-0.0182em] text-ink">
          Pick a new time
        </h1>
        <p className="text-ink-soft text-sm mt-2">
          Your helper match resets and the booking goes back to "finding a helper" for the new time.
        </p>

        <div className="flex gap-2 mt-5 overflow-x-auto pb-1 -mx-5 px-5 md:-mx-8 md:px-8 snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {days.map((d) => {
            const value = toDateValue(d);
            const active = selectedDateValue === value;
            return (
              <button
                type="button"
                key={value}
                onClick={() => setSelectedDateValue(value)}
                className={`h-[72px] w-16 shrink-0 snap-start rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition ${
                  active ? 'bg-brand border-brand text-white' : 'bg-panel border-line text-ink'
                }`}
              >
                <span className={`text-xs font-medium ${active ? 'text-white' : 'text-ink-soft'}`}>{WEEKDAYS[d.getDay()]}</span>
                <span className="font-display font-semibold text-lg">{d.getDate()}</span>
                <span className={`text-[10px] ${active ? 'text-white/80' : 'text-ink-faint'}`}>{MONTHS[d.getMonth()]}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap gap-2 mt-4">
          {TIMES.map((t) => (
            <button
              type="button"
              key={t.value}
              onClick={() => setSelectedTimeValue(t.value)}
              className={`h-11 px-4 rounded-full text-sm font-bold border transition ${
                selectedTimeValue === t.value ? 'bg-brand border-brand text-white' : 'bg-panel border-line text-ink'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 mt-4 text-ink-soft text-sm">
          <Clock className="w-4 h-4 shrink-0" />
          Pick both a date and a time to continue.
        </div>

        {error && <p aria-live="polite" className="text-red-600 text-sm mt-4">{error}</p>}

        <div className="mt-auto pb-8 pt-8 flex flex-col gap-2.5">
          <button
            onClick={confirmReschedule}
            disabled={saving || !selectedDateValue || !selectedTimeValue}
            className="btn btn-primary w-full disabled:opacity-40"
          >
            {saving ? (
              <>
                <Spinner className="w-4 h-4" /> Rescheduling…
              </>
            ) : (
              'Confirm new time'
            )}
          </button>
          <button onClick={() => navigate(-1)} className="btn btn-ghost w-full inline-flex items-center justify-center gap-1.5">
            <ChevronLeft className="w-4 h-4" /> Keep current time
          </button>
        </div>
      </div>
    </FlowScreenShell>
  );
}
