import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronRight, BadgeCheck, IdCard, MapPin, Landmark, Tag, Bell, Headset, LogOut, Download } from 'lucide-react';
import { AppShell, HELPER_NAV_ITEMS } from '@/components/shell/AppShell';
import { EditableAvatar } from '@/components/EditableAvatar';
import { useHelperJob } from '@/context/HelperJobContext';
import { useAuth } from '@/context/AuthContext';
import { getHelperStats, type HelperStatsResponse } from '@/lib/api';

const ROWS: { icon: typeof IdCard; label: string; to?: string }[] = [
  { icon: IdCard, label: 'Personal info', to: '/helper/personal-info' },
  { icon: Tag, label: 'Services', to: '/helper/services' },
  { icon: MapPin, label: 'Area and hours', to: '/helper/area-hours' },
  { icon: Landmark, label: 'Payout account', to: '/helper/payout' },
  { icon: Bell, label: 'Notifications' },
  { icon: Download, label: 'Install app', to: '/install-app' },
  { icon: Headset, label: 'Help & support' },
];

export function HelperProfilePage() {
  const navigate = useNavigate();
  const { displayName, phone } = useHelperJob();
  const {
    accessToken,
    clearTokens,
    fullName: authFullName,
    phone: profilePhone,
    lastKnownPhone,
    profilePhotoUrl,
    uploadProfilePhoto,
    profile,
  } = useAuth();
  const displayFullName = authFullName || displayName || 'Your profile';
  const displayPhone = profilePhone || phone || lastKnownPhone || '';

  const [stats, setStats] = useState<HelperStatsResponse | null>(null);
  useEffect(() => {
    if (!accessToken) {
      setStats(null);
      return;
    }
    let cancelled = false;
    getHelperStats(accessToken)
      .then((res) => {
        if (!cancelled) setStats(res);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const ratingLabel = stats == null ? '—' : stats.reviews_count > 0 ? stats.avg_rating.toFixed(1) : 'New';
  const jobsLabel = stats == null ? '—' : String(stats.completed_jobs_count);
  const onTimeLabel = stats == null ? '—' : stats.on_time_rate != null ? `${Math.round(stats.on_time_rate)}%` : 'New';

  return (
    <AppShell items={HELPER_NAV_ITEMS}>
      <div className="px-5 md:px-8 pt-4 pb-8 max-w-2xl">
        <h1 className="font-display font-semibold text-[22px] text-ink">Profile</h1>

        <div className="flex items-center gap-3 bg-panel border border-line rounded-card-lg p-4 mt-4">
          <EditableAvatar
            src={profilePhotoUrl}
            fallbackSeed={profile?.id ?? displayPhone ?? 'helper'}
            fallbackName={displayFullName}
            onUpload={async (file) => {
              await uploadProfilePhoto(file);
            }}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-ink text-base truncate">{displayFullName}</span>
              <BadgeCheck className="w-4 h-4 text-brand shrink-0" />
            </div>
            <div className="text-ink-soft text-sm">{displayPhone ? `+234 ${displayPhone}` : ''}</div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mt-4 max-w-sm">
          <div className="bg-panel border border-line rounded-2xl py-3.5 text-center">
            <div className="font-display font-semibold text-xl text-ink">{ratingLabel}</div>
            <div className="text-xs text-ink-soft mt-0.5">Rating</div>
          </div>
          <div className="bg-panel border border-line rounded-2xl py-3.5 text-center">
            <div className="font-display font-semibold text-xl text-ink">{jobsLabel}</div>
            <div className="text-xs text-ink-soft mt-0.5">Jobs done</div>
          </div>
          <div className="bg-panel border border-line rounded-2xl py-3.5 text-center">
            <div className="font-display font-semibold text-xl text-ink">{onTimeLabel}</div>
            <div className="text-xs text-ink-soft mt-0.5">On time</div>
          </div>
        </div>

        <div className="flex flex-col divide-y divide-line bg-panel border border-line rounded-card-lg mt-5 px-4">
          {ROWS.map((r) => (
            <button
              key={r.label}
              type="button"
              onClick={() => r.to && navigate(r.to)}
              className="flex items-center gap-3 py-3.5 text-left"
            >
              <span className="w-9 h-9 rounded-full bg-panel-2 flex items-center justify-center text-ink-soft shrink-0">
                <r.icon className="w-[18px] h-[18px]" />
              </span>
              <span className="flex-1 text-ink text-base font-medium">{r.label}</span>
              <ChevronRight className="w-4 h-4 text-ink-faint shrink-0" />
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => navigate('/home')}
          className="flex items-center justify-center gap-2 w-full h-14 rounded-pill border border-line text-brand font-bold text-base mt-6"
        >
          Switch to customer app
        </button>
        <button
          type="button"
          onClick={() => {
            clearTokens();
            navigate('/welcome-back');
          }}
          className="flex items-center justify-center gap-2 w-full h-14 rounded-pill border border-line text-danger font-bold text-base mt-3"
        >
          <LogOut className="w-[18px] h-[18px]" />
          Log out
        </button>
      </div>
    </AppShell>
  );
}
