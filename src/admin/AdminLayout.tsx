import { NavLink, Navigate, Outlet } from 'react-router-dom';
import { LayoutDashboard, Users, ShieldCheck, Tags, CalendarClock, AlertTriangle, Wallet, LogOut } from 'lucide-react';
import { useAdminAuth } from './AdminAuthContext';
import { ADMIN_BASE } from './adminPath';

const NAV = [
  { to: `${ADMIN_BASE}/overview`, label: 'Overview', icon: LayoutDashboard },
  { to: `${ADMIN_BASE}/users`, label: 'Users', icon: Users },
  { to: `${ADMIN_BASE}/verifications`, label: 'Verifications', icon: ShieldCheck },
  { to: `${ADMIN_BASE}/categories`, label: 'Categories', icon: Tags },
  { to: `${ADMIN_BASE}/bookings`, label: 'Bookings', icon: CalendarClock },
  { to: `${ADMIN_BASE}/disputes`, label: 'Disputes', icon: AlertTriangle },
  { to: `${ADMIN_BASE}/payouts`, label: 'Payouts', icon: Wallet },
];

export function AdminLayout() {
  const { isAuthenticated, loading, admin, logout } = useAdminAuth();

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-ink-faint text-sm">Loading…</div>;
  }
  if (!isAuthenticated) {
    return <Navigate to={`${ADMIN_BASE}/login`} replace />;
  }

  return (
    <div className="min-h-screen bg-surface flex">
      <aside className="w-60 shrink-0 bg-panel border-r border-line flex flex-col">
        <div className="px-5 py-5 border-b border-line">
          <div className="font-display font-semibold text-lg text-ink">UrgentHelp</div>
          <div className="text-ink-faint text-xs">Admin console</div>
        </div>
        <nav className="flex-1 px-3 py-4 flex flex-col gap-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                `flex items-center gap-2.5 px-3 h-10 rounded-xl text-sm font-medium transition ${
                  isActive ? 'bg-brand text-white' : 'text-ink-soft hover:bg-panel-2'
                }`
              }
            >
              <Icon className="w-4 h-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="px-3 py-4 border-t border-line">
          <div className="px-3 text-xs text-ink-faint truncate mb-2">{admin?.full_name}</div>
          <button
            onClick={logout}
            className="w-full flex items-center gap-2.5 px-3 h-10 rounded-xl text-sm font-medium text-danger hover:bg-panel-2"
          >
            <LogOut className="w-4 h-4" />
            Log out
          </button>
        </div>
      </aside>
      <main className="flex-1 min-w-0 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
