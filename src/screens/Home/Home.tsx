import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, ChevronRight, Bell, Search, Calendar, ArrowRight, Sparkles, Shirt, Wrench, Zap, Fuel, MoreHorizontal, RefreshCw } from 'lucide-react';
import { AppShell, RoleTag } from '@/components/shell/AppShell';
import { Skeleton } from '@/components/Skeleton';
import { UserAvatar } from '@/components/UserAvatar';
import { useAuthSetup } from '@/context/AuthSetupContext';
import { useAuth } from '@/context/AuthContext';
import { useBookingRequest } from '@/context/BookingRequestContext';
import { getCustomerBookings, type BookingResponse, type BookingStatus } from '@/lib/api';
import { categoryKeyForSlug } from '@/data/serviceCategories';

const ACTIVE_STATUSES: BookingStatus[] = ['requested', 'matched', 'accepted', 'en_route', 'in_progress', 'awaiting_confirmation'];

// Mirrors how far along the job is in the customer's own words — distinct
// from the raw API status strings (src/lib/api.ts). Exhaustive over the
// full BookingStatus enum (not just the ones this card actually renders for)
// so adding a new status later is a compile error here, not a silent gap.
function activeBookingLabel(status: BookingStatus): string {
  switch (status) {
    case 'requested':
    case 'matched':
      return 'Finding your helper';
    case 'accepted':
      return 'Accepted';
    case 'en_route':
      return 'On the way';
    case 'in_progress':
      return 'Started';
    case 'awaiting_confirmation':
      return 'Awaiting your confirmation';
    case 'completed':
      return 'Completed';
    case 'cancelled':
      return 'Cancelled';
    case 'disputed':
      return 'Disputed';
    default: {
      const _exhaustive: never = status;
      return _exhaustive;
    }
  }
}

// Also exhaustive over BookingStatus, for the same reason as activeBookingLabel
// above — completed/cancelled/disputed can't reach this card today (filtered
// out before rendering) but get a real, intentional path rather than falling
// through to whatever the last branch happened to be.
function activeBookingPath(booking: BookingResponse): string {
  switch (booking.status) {
    case 'requested':
    case 'matched':
      return `/request/waiting-for-helper/${booking.id}`;
    case 'accepted':
    case 'en_route':
    case 'in_progress':
      return `/request/tracking/${booking.id}`;
    case 'awaiting_confirmation':
      return `/request/in-progress/${booking.id}`;
    case 'completed':
      return '/request/job-done';
    case 'cancelled':
    case 'disputed':
      return '/bookings';
    default: {
      const _exhaustive: never = booking.status;
      return _exhaustive;
    }
  }
}

const SERVICES = [
  { icon: Sparkles, label: 'Cleaning', caption: 'From ₦ 12k', active: true },
  { icon: Shirt, label: 'Laundry', caption: 'From ₦ 4k', active: true },
  { icon: Wrench, label: 'Plumbing', caption: 'Quote first', active: true },
  { icon: Zap, label: 'Electrical', caption: 'Quote first', active: true },
  { icon: Fuel, label: 'Generator', caption: 'Quote first', active: true },
  { icon: MoreHorizontal, label: 'More', caption: 'See all', active: true },
];

export function Home() {
  const { firstName } = useAuthSetup();
  const { fullName, profilePhotoUrl, profile, phone, accessToken } = useAuth();
  const { setCategory } = useBookingRequest();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeBooking, setActiveBooking] = useState<BookingResponse | null>(null);
  const [lastCompletedBooking, setLastCompletedBooking] = useState<BookingResponse | null>(null);
  const greeting = 'Hi';
  const displayFirstName = firstName || fullName?.split(' ')[0] || '';
  const visibleServices = SERVICES.filter((s) => s.label.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => {
    if (!accessToken) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    getCustomerBookings({ page_size: 50 }, accessToken)
      .then((res) => {
        if (cancelled) return;
        const active = res.items
          .filter((b) => ACTIVE_STATUSES.includes(b.status))
          .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
        setActiveBooking(active ?? null);
        const lastCompleted = res.items
          .filter((b) => b.status === 'completed')
          .sort((a, b) => b.updated_at.localeCompare(a.updated_at))[0];
        setLastCompletedBooking(lastCompleted ?? null);
      })
      .catch(() => {
        // Not worth blocking the Home screen over — the card just won't show.
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  function submitSearch(e: React.FormEvent) {
    e.preventDefault();
    navigate('/request/job-details');
  }

  function bookAgain() {
    if (!lastCompletedBooking) return;
    // Previously a hardcoded "Kemi Balogun · Laundry" card that navigated
    // without ever setting the category — so tapping it always opened
    // whatever category happened to still be left in BookingRequestContext
    // (e.g. Home cleaning's questions after a real Generator repair booking).
    // Fixed to resolve the actual completed booking's own category.
    if (lastCompletedBooking.category_slug) {
      setCategory(categoryKeyForSlug(lastCompletedBooking.category_slug));
    }
    navigate('/request/job-details');
  }

  if (loading) {
    return (
      <AppShell>
        <div className="px-5 md:px-8 pt-4 pb-6 max-w-5xl">
          <div className="flex items-center gap-3">
            <Skeleton className="w-11 h-11 rounded-full shrink-0" />
            <div className="flex-1 min-w-0 flex flex-col gap-2">
              <Skeleton className="h-5 w-40" />
              <Skeleton className="h-4 w-28" />
            </div>
            <Skeleton className="w-11 h-11 rounded-full shrink-0" />
          </div>

          <Skeleton className="mt-6 h-14 w-full rounded-pill" />

          <Skeleton className="mt-6 h-[172px] w-full rounded-card-lg" />

          <div className="flex items-center justify-between mt-8">
            <Skeleton className="h-6 w-24" />
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 mt-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <Skeleton key={i} className="h-[104px] w-full rounded-card" />
            ))}
          </div>

          <Skeleton className="mt-8 h-6 w-28" />
          <Skeleton className="mt-3 h-[88px] w-full max-w-md rounded-card-lg" />
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell roleTagPlacement="none">
      <div className="px-5 md:px-8 pt-4 pb-6 max-w-5xl">
        <div className="flex items-center gap-3">
          <UserAvatar
            src={profilePhotoUrl}
            seed={profile?.id ?? phone ?? 'customer'}
            name={fullName}
            className="w-11 h-11 rounded-full object-cover shrink-0"
          />
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-semibold text-lg text-ink truncate">
              {displayFirstName ? `${greeting}, ${displayFirstName}` : greeting}
            </h1>
            <button onClick={() => navigate('/address')} className="flex items-center gap-1 text-ink-soft text-sm mt-0.5">
              <MapPin className="w-3.5 h-3.5" />
              {profile?.address || 'Set your address'}
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            onClick={() => navigate('/notifications')}
            aria-label="Notifications"
            className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink shrink-0"
          >
            <Bell className="w-5 h-5" />
          </button>
        </div>
        <RoleTag className="md:hidden mt-3" />

        <form
          onSubmit={submitSearch}
          className="mt-6 flex items-center gap-3 bg-panel border border-line rounded-pill px-5 h-14 focus-within:border-brand focus-within:border-2"
        >
          <Search className="w-5 h-5 text-ink-faint shrink-0" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="What do you need help with?"
            className="flex-1 min-w-0 bg-transparent outline-none text-ink placeholder:text-ink-faint text-base"
          />
        </form>

        {activeBooking && (
          <button
            onClick={() => navigate(activeBookingPath(activeBooking))}
            className="mt-6 bg-brand rounded-card-lg p-5 text-left w-full"
          >
            <div className="flex items-center justify-between">
              <span className="text-white/80 text-sm">Your active booking</span>
              <span className="inline-flex items-center gap-1 bg-emerald-100 text-emerald-800 text-xs font-medium px-2 h-6 rounded-full">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
                {activeBookingLabel(activeBooking.status)}
              </span>
            </div>
            <h2 className="font-display font-semibold text-[22px] leading-[28px] tracking-[-0.0182em] text-white mt-3">
              {activeBooking.category_name ?? 'Service request'}
            </h2>
            <div className="flex items-center gap-2 mt-3 text-white font-semibold text-base">
              <Calendar className="w-[18px] h-[18px]" />
              {activeBooking.scheduled_at
                ? new Date(activeBooking.scheduled_at).toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
                : 'As soon as possible'}
            </div>
            <div className="flex items-center justify-end mt-4">
              <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shrink-0">
                <ArrowRight className="w-4 h-4 text-brand" />
              </div>
            </div>
          </button>
        )}

        <div className="flex items-center justify-between mt-8">
          <h2 className="font-display font-semibold text-lg text-ink">Services</h2>
          <button onClick={() => navigate('/services')} className="text-brand font-semibold text-sm">
            See all
          </button>
        </div>
        {visibleServices.length > 0 ? (
          <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3 mt-3">
            {visibleServices.map((s) =>
              s.active ? (
                <button
                  type="button"
                  key={s.label}
                  onClick={() => {
                    if (s.label === 'More') {
                      navigate('/services');
                      return;
                    }
                    setCategory(s.label);
                    navigate('/request/job-details');
                  }}
                  className="bg-panel rounded-card p-3.5 flex flex-col items-center gap-2.5 text-center w-full"
                >
                  <div className="w-10 h-10 rounded-full flex items-center justify-center bg-[#EDF2FC] text-brand">
                    <s.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-ink">{s.label}</div>
                    <div className="text-xs text-ink-faint mt-0.5">{s.caption}</div>
                  </div>
                </button>
              ) : (
                <button
                  key={s.label}
                  disabled
                  className="bg-panel rounded-card p-3.5 flex flex-col items-center gap-2.5 text-center w-full cursor-default"
                >
                  <div className="w-10 h-10 rounded-full flex items-center justify-center bg-panel-2 text-ink-soft">
                    <s.icon className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="font-semibold text-sm text-ink">{s.label}</div>
                    <div className="text-xs text-ink-faint mt-0.5">{s.caption}</div>
                  </div>
                </button>
              )
            )}
          </div>
        ) : (
          <p className="text-ink-soft text-sm mt-4">No services match "{query}".</p>
        )}

        {lastCompletedBooking && (
          <>
            <h2 className="font-display font-semibold text-lg text-ink mt-8">Book again</h2>
            <div className="mt-3 bg-panel border border-line rounded-card-lg p-4 flex items-center gap-3 max-w-md">
              <div className="w-14 h-14 rounded-full bg-[#EDF2FC] flex items-center justify-center text-brand shrink-0">
                <RefreshCw className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-ink text-base truncate">
                  {lastCompletedBooking.category_name ?? 'Service request'}
                </div>
                <div className="text-ink-soft text-sm">
                  Last booked{' '}
                  {new Date(lastCompletedBooking.updated_at).toLocaleDateString(undefined, {
                    day: 'numeric',
                    month: 'short',
                  })}
                </div>
              </div>
              <button onClick={bookAgain} className="h-11 px-[18px] rounded-full bg-panel-2 text-ink text-sm font-bold shrink-0">
                Book
              </button>
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
