import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Calendar, Wallet, User, Briefcase, TrendingUp, type LucideIcon } from 'lucide-react';
import { Logo } from '@/components/Logo';
import { useAuth } from '@/context/AuthContext';
import { useHelperJobOptional } from '@/context/HelperJobContext';
import { JobAlertBell } from '@/components/helper/JobAlertBell';
import { InstallAppBanner } from '@/components/InstallAppBanner';

export interface NavItem {
  to: string;
  icon: LucideIcon;
  label: string;
}

const CUSTOMER_NAV_ITEMS: NavItem[] = [
  { to: '/home', icon: Home, label: 'Home' },
  { to: '/bookings', icon: Calendar, label: 'Bookings' },
  { to: '/wallet', icon: Wallet, label: 'Wallet' },
  { to: '/account', icon: User, label: 'Account' },
];

export const HELPER_NAV_ITEMS: NavItem[] = [
  { to: '/helper/home', icon: Home, label: 'Home' },
  { to: '/helper/jobs', icon: Briefcase, label: 'Jobs' },
  { to: '/helper/earnings', icon: TrendingUp, label: 'Earnings' },
  { to: '/helper/profile', icon: User, label: 'Profile' },
];

// Which account you're logged into isn't otherwise visible anywhere in the
// UI — easy to lose track of when testing a customer and a helper session
// side by side in two windows. One badge, driven by the real auth role, in
// the one shell both account types render through.
//
// Colors are the two ends of the Logo's own brand→ai gradient (see
// src/components/Logo.tsx) rather than a semantic color like `warning` —
// amber already means "warning" elsewhere in this app (e.g. the unverified-
// email banner in Account.tsx), so reusing it here would quietly brand the
// Helper role as something to be cautious about.
export function RoleTag({ className = '' }: { className?: string }) {
  const { role } = useAuth();
  // Null on customer screens (HelperJobProvider only wraps /helper/*) — safe
  // to call here since useHelperJobOptional never throws, unlike useHelperJob.
  const helperJob = useHelperJobOptional();
  if (!role) return null;
  const isHelper = role === 'helper';
  // Customers have no online/offline concept in this app — while they're
  // using it, they're "live" by definition, so the dot always pings for
  // them. Helpers have a real toggle (HelperHome.tsx), so it only pings
  // when they've actually gone online — a pinging dot on an offline helper
  // would be lying about whether they're currently receiving job offers.
  const pinging = isHelper ? Boolean(helperJob?.online) : true;
  const dotColor = isHelper ? 'bg-ai' : 'bg-brand';
  return (
    <span
      className={`inline-flex items-center gap-1.5 pl-2 pr-2.5 h-6 rounded-pill text-xs font-semibold ${
        isHelper ? 'bg-ai/10 text-ai' : 'bg-brand/10 text-brand'
      } ${className}`}
    >
      <span className="relative flex w-1.5 h-1.5 shrink-0">
        {pinging && <span className={`absolute inline-flex w-full h-full rounded-full ${dotColor} opacity-75 animate-ping`} />}
        <span className={`relative inline-flex w-1.5 h-1.5 rounded-full ${dotColor}`} />
      </span>
      {isHelper ? 'Helper' : 'Customer'}
    </span>
  );
}

interface AppShellProps {
  children: ReactNode;
  items?: NavItem[];
  // 'top' (default): AppShell reserves its own row for the mobile badge —
  // guaranteed not to collide with anything, since it doesn't assume any
  // particular layout from the screen underneath. Screens that have a real
  // greeting/address block of their own (Home.tsx, HelperHome.tsx) can pass
  // 'none' and place <RoleTag> inline themselves instead, which reads
  // better *there* — but that only works on a screen shaped to have
  // somewhere sensible to put it, which most screens aren't (Bookings,
  // Account, Jobs, etc. are just a plain page title), so 'top' stays the
  // default every other screen gets automatically.
  roleTagPlacement?: 'top' | 'none';
}

export function AppShell({ children, items = CUSTOMER_NAV_ITEMS, roleTagPlacement = 'top' }: AppShellProps) {
  const SIDEBAR_ITEMS = items;
  return (
    <div className="min-h-screen md:grid md:grid-cols-[230px_1fr]">
      <aside className="hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 md:w-[230px] bg-panel border-r border-line p-5">
        <div className="mb-8 flex items-start justify-between">
          <div>
            <Logo />
            <RoleTag className="mt-2" />
          </div>
          <JobAlertBell />
        </div>
        <nav className="flex flex-col gap-1">
          {SIDEBAR_ITEMS.map((item) => (
            <NavLink
              key={item.label}
              to={item.to}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-semibold transition ${
                  isActive ? 'bg-brand/10 text-brand' : 'text-ink-soft hover:bg-panel-2'
                }`
              }
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>

      <main className="md:col-start-2 pb-28 md:pb-0">
        {roleTagPlacement === 'top' && (
          <div className="md:hidden flex items-center justify-end gap-2 px-4 pt-3">
            <RoleTag />
            <JobAlertBell />
          </div>
        )}
        {children}
      </main>

      <nav className="fixed left-5 right-5 bottom-6 md:hidden h-16 bg-brand rounded-pill flex items-center justify-between px-2 shadow-lg2 z-40">
        {SIDEBAR_ITEMS.map((item) => (
          <NavLink
            key={item.label}
            to={item.to}
            className={({ isActive }) =>
              `h-12 rounded-full flex items-center justify-center gap-2 transition ${
                isActive ? 'px-4 bg-white text-brand' : 'w-12 text-white/70'
              }`
            }
          >
            {({ isActive }) => (
              <>
                <item.icon className="w-[22px] h-[22px]" />
                {isActive && <span className="text-sm font-bold">{item.label}</span>}
              </>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Home/account/list screens only — never mid-flow (booking wizard,
          payment review, tracking) — and positioned above the bottom nav
          pill above rather than floating over it or the nav's own items. */}
      <InstallAppBanner />
    </div>
  );
}
