import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, ChevronRight, MessageCircle, ArrowRight, XCircle, X } from 'lucide-react';
import { AppShell, HELPER_NAV_ITEMS, RoleTag } from '@/components/shell/AppShell';
import { JobAlertBell } from '@/components/helper/JobAlertBell';
import { UserAvatar } from '@/components/UserAvatar';
import { useHelperJob } from '@/context/HelperJobContext';
import { useAuth } from '@/context/AuthContext';
import { useHelperPendingJob } from '@/context/HelperPendingJobContext';
import { formatNgn } from '@/lib/currency';
import {
  getHelperMe,
  updateHelperMe,
  getHelperBookings,
  getPayouts,
  ApiError,
  type BookingResponse,
  type BookingStatus,
} from '@/lib/api';

const ACTIVE_JOB_STATUSES: BookingStatus[] = ['awaiting_confirmation', 'in_progress', 'en_route', 'accepted'];

function activeJobMeta(status: BookingStatus): { badge: string; ctaLabel: string; path: (id: string) => string } {
  switch (status) {
    case 'awaiting_confirmation':
      return { badge: 'Awaiting customer confirmation', ctaLabel: 'View job status', path: (id) => `/helper/job-done/${id}` };
    case 'in_progress':
      return { badge: 'Job in progress', ctaLabel: 'Open active job', path: (id) => `/helper/job-in-progress/${id}` };
    case 'en_route':
      return { badge: 'On the way', ctaLabel: 'Continue navigation', path: (id) => `/helper/navigate/${id}` };
    default:
      return { badge: 'Accepted · check payment status', ctaLabel: 'Open job', path: (id) => `/helper/job-won/${id}` };
  }
}

export function HelperHome() {
  const navigate = useNavigate();
  const { online, setOnline, primaryArea, displayName } = useHelperJob();
  const { fullName, profilePhotoUrl, profile, phone, accessToken } = useAuth();
  const helperFirst = (fullName || displayName || 'Adaeze Okafor').split(' ')[0];
  // profile.address is the backend-saved work area (set in onboarding's Area &
  // hours step) — prefer it over the local-only primaryArea, which starts
  // blank for anyone who didn't just complete onboarding this session.
  const areaLabel =
    profile?.address ||
    primaryArea ||
    (profile?.latitude != null && profile?.longitude != null ? 'Location captured' : '');
  const [toggling, setToggling] = useState(false);
  const [toggleError, setToggleError] = useState<string | null>(null);
  const { pendingJob, error: pendingJobError, declinedOffer, dismissDeclinedOffer } = useHelperPendingJob();
  const [weeklyEarningsNgn, setWeeklyEarningsNgn] = useState<number | null>(null);
  const [activeJob, setActiveJob] = useState<BookingResponse | null>(null);
  const activeJobInFlight = useRef(false);

  // The toggle is local-only state by default (HelperJobContext) — sync it to
  // the backend's real is_available on mount so it doesn't lie about status
  // after a login/refresh. Also pull real 7-day settled-payout earnings,
  // replacing the old hardcoded THIS_WEEK_TOTAL mock.
  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    getHelperMe(accessToken)
      .then((p) => {
        if (!cancelled) setOnline(p.is_available);
      })
      .catch(() => {});

    const sevenDaysAgoMs = Date.now() - 7 * 24 * 60 * 60 * 1000;
    getPayouts(1, 50, accessToken)
      .then((res) => {
        if (cancelled) return;
        const total = res.items
          .filter(
            (p) =>
              p.status !== 'failed' &&
              new Date(p.settled_at ?? p.created_at).getTime() >= sevenDaysAgoMs
          )
          .reduce((sum, p) => sum + p.amount_ngn, 0);
        setWeeklyEarningsNgn(Math.round(total));
      })
      .catch(() => {
        if (!cancelled) setWeeklyEarningsNgn(0);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  const refreshActiveJob = useCallback(async () => {
    if (!accessToken || activeJobInFlight.current) return;
    activeJobInFlight.current = true;
    try {
      const res = await getHelperBookings({ page_size: 20 }, accessToken);
      const next =
        res.items
          .filter((b) => ACTIVE_JOB_STATUSES.includes(b.status))
          .sort(
            (a, b) =>
              ACTIVE_JOB_STATUSES.indexOf(a.status) - ACTIVE_JOB_STATUSES.indexOf(b.status)
          )[0] ?? null;
      setActiveJob((current) => (current?.id === next?.id && current?.status === next?.status ? current : next));
    } catch {
      // Transient fetch error — leave the current banner state alone, try again next tick.
    } finally {
      activeJobInFlight.current = false;
    }
  }, [accessToken]);

  // Load once on mount; a gentle safety-net refresh afterward while online or
  // holding an active job, and only while the tab is actually visible — same
  // guard style as HelperPendingJobContext's poll.
  useEffect(() => {
    if (!accessToken) return;
    void refreshActiveJob();
    if (!online && !activeJob) return;
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshActiveJob();
    }, 30000);
    return () => window.clearInterval(timer);
  }, [accessToken, online, activeJob, refreshActiveJob]);

  async function toggleOnline() {
    if (!accessToken || toggling) return;
    const next = !online;
    setToggleError(null);
    setOnline(next); // optimistic
    setToggling(true);
    try {
      await updateHelperMe({ is_available: next }, accessToken);
    } catch (err) {
      setOnline(!next); // revert
      setToggleError(err instanceof ApiError ? err.message : 'Could not update your status. Please try again.');
    } finally {
      setToggling(false);
    }
  }

  return (
    <AppShell items={HELPER_NAV_ITEMS} roleTagPlacement="none">
      <div className="px-5 md:px-8 pt-4 pb-6 max-w-5xl">
        <div className="flex items-center gap-3">
          <UserAvatar
            src={profilePhotoUrl}
            seed={profile?.id ?? phone ?? 'helper'}
            name={fullName || displayName}
            className="w-11 h-11 rounded-full object-cover shrink-0"
          />
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-semibold text-lg text-ink truncate">Hi, {helperFirst}</h1>
            <button
              onClick={() => navigate('/helper/area-hours')}
              className="flex items-center gap-1 text-ink-soft text-sm mt-0.5"
            >
              <MapPin className="w-3.5 h-3.5" />
              {areaLabel || 'Set your area'}
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <JobAlertBell />
          <button
            onClick={() => navigate('/helper/messages')}
            aria-label="Messages"
            className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink shrink-0"
          >
            <MessageCircle className="w-5 h-5" />
          </button>
        </div>
        <RoleTag className="md:hidden mt-3" />

        <div className="bg-panel border border-line rounded-card-lg p-4 flex items-center justify-between mt-6">
          <div>
            <div className="font-semibold text-ink text-base">{online ? "You're online" : "You're offline"}</div>
            <div className="text-ink-soft text-sm mt-0.5">{online ? 'Receiving job offers nearby' : 'Go online to start receiving jobs'}</div>
          </div>
          <button
            type="button"
            onClick={toggleOnline}
            disabled={toggling}
            aria-label={online ? 'Go offline' : 'Go online'}
            className={`w-[52px] h-8 rounded-full flex items-center px-[3px] shrink-0 transition disabled:opacity-60 ${
              online ? 'bg-brand justify-end' : 'bg-line justify-start'
            }`}
          >
            <span className="w-[26px] h-[26px] rounded-full bg-white" />
          </button>
        </div>
        {toggleError && (
          <p aria-live="polite" className="text-red-600 text-sm mt-2">
            {toggleError}
          </p>
        )}
        {pendingJobError && (
          <p aria-live="polite" className="text-red-600 text-sm mt-2">
            {pendingJobError}
          </p>
        )}

        {declinedOffer && (
          <div className="bg-panel border border-line rounded-card-lg p-4 flex items-start gap-3 mt-4">
            <span className="w-9 h-9 rounded-full bg-red-50 flex items-center justify-center text-danger shrink-0">
              <XCircle className="w-[18px] h-[18px]" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-ink text-sm">Offer declined</div>
              <div className="text-ink-soft text-sm mt-0.5">
                The customer declined your {formatNgn(declinedOffer.proposedPrice)} offer
                {declinedOffer.categoryName ? ` for ${declinedOffer.categoryName}` : ''}.
              </div>
            </div>
            <button
              type="button"
              onClick={dismissDeclinedOffer}
              aria-label="Dismiss"
              className="text-ink-faint shrink-0"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        )}

        {activeJob && (
          <button
            onClick={() => navigate(activeJobMeta(activeJob.status).path(activeJob.id))}
            className="mt-4 w-full text-left bg-panel border-2 border-brand rounded-card-lg p-4"
          >
            <span className="text-brand text-xs font-bold uppercase tracking-wide">
              {activeJobMeta(activeJob.status).badge}
            </span>
            <div className="font-semibold text-ink text-base mt-1 truncate">
              {activeJob.category_name ?? 'Service request'}
            </div>
            <div className="text-ink-soft text-sm truncate">{activeJob.address}</div>
            <div className="flex items-center gap-1 text-brand font-semibold text-sm mt-2">
              {activeJobMeta(activeJob.status).ctaLabel}
              <ArrowRight className="w-4 h-4" />
            </div>
          </button>
        )}

        <div className="mt-4 bg-brand rounded-card-lg p-5">
          <span className="text-white/80 text-sm">This week's earnings</span>
          <div className="font-display font-semibold text-[32px] text-white mt-1">
            {weeklyEarningsNgn === null ? '—' : formatNgn(weeklyEarningsNgn)}
          </div>
          <button onClick={() => navigate('/helper/earnings')} className="mt-3 text-white font-semibold text-sm flex items-center gap-1">
            View earnings
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        {pendingJob && (
          <>
            <div className="flex items-center justify-between mt-7">
              <h2 className="font-display font-semibold text-lg text-ink">New job nearby</h2>
            </div>
            <button
              onClick={() => navigate(`/helper/job-request/${pendingJob.id}`)}
              className="mt-3 bg-panel border-2 border-brand rounded-card-lg p-4 flex items-center gap-3 w-full text-left max-w-md"
            >
              <div className="flex-1 min-w-0">
                <div className="font-semibold text-ink text-base truncate">
                  {pendingJob.category_name ?? 'Service request'}
                </div>
                <div className="text-ink-soft text-sm truncate">{pendingJob.address}</div>
              </div>
              <div className="text-right shrink-0">
                {pendingJob.recommended_price != null && (
                  <div className="font-display font-semibold text-base text-ink">
                    {formatNgn(pendingJob.recommended_price)}
                  </div>
                )}
                <div className="text-brand text-xs font-bold">View</div>
              </div>
            </button>
          </>
        )}
      </div>
    </AppShell>
  );
}
