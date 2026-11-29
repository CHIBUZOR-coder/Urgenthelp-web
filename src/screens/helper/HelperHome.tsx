import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { MapPin, ChevronRight, MessageCircle, ArrowRight } from 'lucide-react';
import { AppShell, HELPER_NAV_ITEMS } from '@/components/shell/AppShell';
import { UserAvatar } from '@/components/UserAvatar';
import { useHelperJob } from '@/context/HelperJobContext';
import { useAuth } from '@/context/AuthContext';
import { getHelperMe, updateHelperMe, getHelperBookings, ApiError, type BookingResponse } from '@/lib/api';
import { THIS_WEEK_TOTAL } from '@/mocks/helperEarnings';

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
  const [pendingJob, setPendingJob] = useState<BookingResponse | null>(null);
  const [pendingJobError, setPendingJobError] = useState<string | null>(null);

  // The toggle is local-only state by default (HelperJobContext) — sync it to
  // the backend's real is_available on mount so it doesn't lie about status
  // after a login/refresh.
  useEffect(() => {
    if (!accessToken) return;
    getHelperMe(accessToken)
      .then((p) => setOnline(p.is_available))
      .catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [accessToken]);

  // "matched" is the booking status while this helper has a pending offer.
  // Refresh while Home stays open because there is no real-time push yet.
  useEffect(() => {
    if (!accessToken) return;
    const token = accessToken;

    let active = true;
    let inFlight = false;

    async function refreshPendingJob() {
      if (inFlight) return;
      inFlight = true;
      try {
        const res = await getHelperBookings({ status: 'matched', page_size: 1 }, token);
        if (!active) return;
        const nextJob = res.items[0] ?? null;
        setPendingJob((current) =>
          current?.id === nextJob?.id && current?.updated_at === nextJob?.updated_at ? current : nextJob
        );
        setPendingJobError(null);
      } catch (err) {
        if (!active) return;
        setPendingJobError(err instanceof ApiError ? err.message : 'Could not check for new job offers. Please try again.');
      } finally {
        inFlight = false;
      }
    }

    void refreshPendingJob();
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') void refreshPendingJob();
    }, 5000);

    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [accessToken]);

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
    <AppShell items={HELPER_NAV_ITEMS}>
      <div className="px-5 md:px-8 pt-4 pb-6 max-w-5xl">
        <div className="flex items-center gap-3">
          <UserAvatar
            src={profilePhotoUrl}
            seed={profile?.id ?? phone ?? 'helper'}
            className="w-11 h-11 rounded-full object-cover shrink-0"
          />
          <div className="flex-1 min-w-0">
            <h1 className="font-display font-semibold text-lg text-ink truncate">Good morning, {helperFirst}</h1>
            <button className="flex items-center gap-1 text-ink-soft text-sm mt-0.5">
              <MapPin className="w-3.5 h-3.5" />
              {areaLabel || 'Set your area'}
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
          <button
            onClick={() => navigate('/helper/messages')}
            aria-label="Messages"
            className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink shrink-0"
          >
            <MessageCircle className="w-5 h-5" />
          </button>
        </div>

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

        <div className="mt-4 bg-brand rounded-card-lg p-5">
          <span className="text-white/80 text-sm">This week's earnings</span>
          <div className="font-display font-semibold text-[32px] text-white mt-1">₦{THIS_WEEK_TOTAL.toLocaleString()}</div>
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
                    ₦{pendingJob.recommended_price.toLocaleString()}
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
