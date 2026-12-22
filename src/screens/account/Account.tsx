import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  BadgeCheck,
  IdCard,
  MapPin,
  CreditCard,
  MessageCircle,
  Bell,
  ShieldCheck,
  Headset,
  Gift,
  LogOut,
  Briefcase,
  MailWarning,
  Download,
} from 'lucide-react';
import { AppShell } from '@/components/shell/AppShell';
import { EditableAvatar } from '@/components/EditableAvatar';
import { Spinner } from '@/components/Spinner';
import { useAuthSetup } from '@/context/AuthSetupContext';
import { useAuth } from '@/context/AuthContext';
import { becomeHelper, ApiError } from '@/lib/api';

export function Account() {
  const navigate = useNavigate();
  const { firstName, lastName, phone } = useAuthSetup();
  const {
    clearTokens,
    accessToken,
    fullName: authFullName,
    phone: profilePhone,
    lastKnownPhone,
    email,
    emailVerified,
    profilePhotoUrl,
    uploadProfilePhoto,
    refreshProfile,
    profile,
  } = useAuth();
  const displayName = [firstName, lastName].filter(Boolean).join(' ') || authFullName || 'Your account';
  const displayPhone = profilePhone || phone || lastKnownPhone || '';
  const [becomingHelper, setBecomingHelper] = useState(false);
  const [becomeError, setBecomeError] = useState<string | null>(null);
  const isHelper = Boolean(profile?.has_helper_profile || profile?.role === 'helper');

  // Live as of 2026-12-13: activates helper capability on this same account
  // (confirmed it does NOT change the account's customer role — this is a
  // dual-capability account, not a conversion) — so this skips straight to
  // the real profile-setup screens instead of the separate phone/name/OTP
  // signup wizard, which would be pointless on an already-authenticated
  // account. Once has_helper_profile is already true, there's nothing left
  // to set up — just switch into the helper-facing part of the app.
  async function becomeHelperNow() {
    if (isHelper) {
      navigate('/helper/home');
      return;
    }
    if (!accessToken || becomingHelper) return;
    setBecomingHelper(true);
    setBecomeError(null);
    try {
      await becomeHelper(accessToken);
      await refreshProfile();
      navigate('/helper/services');
    } catch (err) {
      setBecomeError(err instanceof ApiError ? err.message : 'Could not set up your helper account. Please try again.');
    } finally {
      setBecomingHelper(false);
    }
  }

  const ROWS: { icon: typeof IdCard; label: string; to?: string }[] = [
    { icon: IdCard, label: 'Personal info', to: '/personal-info' },
    { icon: MapPin, label: 'Addresses', to: '/address' },
    { icon: CreditCard, label: 'Payment methods', to: '/wallet' },
    { icon: MessageCircle, label: 'Messages', to: '/messages' },
    { icon: Bell, label: 'Notifications', to: '/notifications' },
    { icon: Download, label: 'Install app', to: '/install-app' },
    { icon: ShieldCheck, label: 'Safety centre', to: '/request/safety' },
    { icon: Headset, label: 'Help & support' },
    { icon: Gift, label: 'Refer a friend' },
  ];

  return (
    <AppShell>
      <div className="px-5 md:px-8 pt-4 pb-8 max-w-2xl">
        <h1 className="font-display font-semibold text-[22px] text-ink">Account</h1>

        <div className="flex items-center gap-3 bg-panel border border-line rounded-card-lg p-4 mt-4">
          <EditableAvatar
            src={profilePhotoUrl}
            fallbackSeed={profile?.id ?? displayPhone ?? 'customer'}
            fallbackName={displayName}
            onUpload={async (file) => {
              await uploadProfilePhoto(file);
            }}
          />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-ink text-base truncate">{displayName}</span>
              <BadgeCheck className="w-4 h-4 text-brand shrink-0" />
            </div>
            <div className="text-ink-soft text-sm">{displayPhone ? `+234 ${displayPhone}` : ''}</div>
          </div>
        </div>

        {email && !emailVerified && (
          <button
            type="button"
            onClick={() => navigate('/verify-email')}
            className="flex items-center gap-3 w-full text-left bg-[#FFF8EB] border border-amber-200 rounded-card-lg p-4 mt-4"
          >
            <span className="w-9 h-9 rounded-full bg-amber-100 flex items-center justify-center text-amber-700 shrink-0">
              <MailWarning className="w-[18px] h-[18px]" />
            </span>
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-ink text-sm">Verify your email</div>
              <div className="text-ink-soft text-xs mt-0.5 truncate">Confirm {email} to secure your account.</div>
            </div>
            <ChevronRight className="w-4 h-4 text-ink-faint shrink-0" />
          </button>
        )}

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

        {becomeError && <p role="alert" className="text-red-600 text-sm mt-4">{becomeError}</p>}
        <button
          type="button"
          onClick={becomeHelperNow}
          disabled={becomingHelper}
          className="flex items-center justify-center gap-2 w-full h-14 rounded-pill border border-line text-brand font-bold text-base mt-6 disabled:opacity-60"
        >
          {becomingHelper ? (
            <>
              <Spinner className="w-[18px] h-[18px]" /> Setting up…
            </>
          ) : (
            <>
              <Briefcase className="w-[18px] h-[18px]" />
              {isHelper ? 'Switch to helper mode' : 'Become a helper'}
            </>
          )}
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
