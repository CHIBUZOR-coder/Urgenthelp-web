import { useNavigate } from 'react-router-dom';
import {
  ChevronRight,
  BadgeCheck,
  IdCard,
  MapPin,
  CreditCard,
  Bell,
  ShieldCheck,
  Headset,
  Gift,
  LogOut,
  Briefcase,
} from 'lucide-react';
import { AppShell } from '@/components/shell/AppShell';
import { EditableAvatar } from '@/components/EditableAvatar';
import { useAuthSetup } from '@/context/AuthSetupContext';

export function Account() {
  const navigate = useNavigate();
  const { firstName, lastName, phone } = useAuthSetup();
  const fullName = [firstName, lastName].filter(Boolean).join(' ') || 'Tolu Adeyemi';

  const ROWS: { icon: typeof IdCard; label: string; to?: string }[] = [
    { icon: IdCard, label: 'Personal info', to: '/name' },
    { icon: MapPin, label: 'Addresses', to: '/address' },
    { icon: CreditCard, label: 'Payment methods', to: '/wallet' },
    { icon: Bell, label: 'Notifications', to: '/notifications' },
    { icon: ShieldCheck, label: 'Safety centre', to: '/request/safety' },
    { icon: Headset, label: 'Help & support' },
    { icon: Gift, label: 'Refer a friend' },
  ];

  return (
    <AppShell>
      <div className="px-5 md:px-8 pt-4 pb-8 max-w-2xl">
        <h1 className="font-display font-semibold text-[22px] text-ink">Account</h1>

        <div className="flex items-center gap-3 bg-panel border border-line rounded-card-lg p-4 mt-4">
          <EditableAvatar src="/figma/user-tolu.png" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-ink text-base truncate">{fullName}</span>
              <BadgeCheck className="w-4 h-4 text-brand shrink-0" />
            </div>
            <div className="text-ink-soft text-sm">+234 {phone || '803 456 7890'}</div>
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
          onClick={() => navigate('/helper/splash')}
          className="flex items-center justify-center gap-2 w-full h-14 rounded-pill border border-line text-brand font-bold text-base mt-6"
        >
          <Briefcase className="w-[18px] h-[18px]" />
          Become a helper
        </button>

        <button
          type="button"
          onClick={() => navigate('/onboarding')}
          className="flex items-center justify-center gap-2 w-full h-14 rounded-pill border border-line text-danger font-bold text-base mt-3"
        >
          <LogOut className="w-[18px] h-[18px]" />
          Log out
        </button>
      </div>
    </AppShell>
  );
}
