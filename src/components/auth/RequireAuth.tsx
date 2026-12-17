import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';

// Without this, every screen past Splash was reachable directly by URL,
// browser back/forward, or a PWA relaunch restoring its last path — with no
// session at all, rendering with an empty/blank profile instead of bouncing
// to sign-in. Mirrors Splash.tsx's own returning-vs-new-visitor destination.
export function RequireAuth() {
  const { isAuthenticated, lastKnownPhone } = useAuth();
  if (!isAuthenticated) {
    return <Navigate to={lastKnownPhone ? '/welcome-back' : '/choose-role'} replace />;
  }
  return <Outlet />;
}
