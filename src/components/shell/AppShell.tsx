import type { ReactNode } from 'react';
import { NavLink } from 'react-router-dom';
import { Home, Calendar, Wallet, User, Briefcase, TrendingUp, type LucideIcon } from 'lucide-react';
import { Logo } from '@/components/Logo';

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

export function AppShell({ children, items = CUSTOMER_NAV_ITEMS }: { children: ReactNode; items?: NavItem[] }) {
  const SIDEBAR_ITEMS = items;
  return (
    <div className="min-h-screen md:grid md:grid-cols-[230px_1fr]">
      <aside className="hidden md:flex md:flex-col md:fixed md:inset-y-0 md:left-0 md:w-[230px] bg-panel border-r border-line p-5">
        <Logo className="mb-8" />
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

      <main className="md:col-start-2 pb-28 md:pb-0">{children}</main>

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
    </div>
  );
}
