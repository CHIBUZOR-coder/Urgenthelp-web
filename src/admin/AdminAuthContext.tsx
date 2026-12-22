import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { login as loginRequest, getMe, logout as logoutRequest, registerAuthHooks, ApiError, type UserProfile } from '@/lib/api';
import { ADMIN_BASE } from './adminPath';

const STORAGE_KEY = 'urgenthelp.admin.auth';

interface StoredAdminTokens {
  accessToken: string;
  refreshToken: string;
}

function loadStoredTokens(): StoredAdminTokens | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredAdminTokens) : null;
  } catch {
    return null;
  }
}

interface AdminAuthContextValue {
  accessToken: string | null;
  admin: UserProfile | null;
  loading: boolean;
  isAuthenticated: boolean;
  login: (phone: string, password: string) => Promise<void>;
  logout: () => void;
}

const AdminAuthContext = createContext<AdminAuthContextValue | null>(null);

// Deliberately separate from the customer/helper AuthContext: a different
// storage key (so an admin session never collides with a customer/helper one
// in the same browser), and its own login flow that verifies role === 'admin'
// before accepting a token pair — self-registration never produces an admin
// account, so this is the only gate for "is this really an admin."
//
// Note: api.ts's silent-refresh hook is a single global slot (see
// registerAuthHooks in src/lib/api.ts) — this re-registers it to point at the
// admin token pair whenever that pair changes, same as the main AuthContext
// does for its own tokens. The two can only clash if a single browser tab
// somehow has both an active customer/helper session and an active admin
// session changing at the same instant, which isn't a realistic usage pattern
// for an internal tool.
export function AdminAuthProvider({ children }: { children: ReactNode }) {
  const [tokens, setTokensState] = useState<StoredAdminTokens | null>(loadStoredTokens);
  const [admin, setAdmin] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const accessToken = tokens?.accessToken;
    if (!accessToken) {
      setAdmin(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    getMe(accessToken)
      .then((profile) => {
        if (cancelled) return;
        if (profile.role !== 'admin') {
          // Token pair is valid but doesn't belong to an admin account
          // (shouldn't happen since login() checks this first, but a
          // restored/stale session is worth re-validating).
          localStorage.removeItem(STORAGE_KEY);
          setTokensState(null);
          setAdmin(null);
        } else {
          setAdmin(profile);
        }
      })
      .catch(() => {
        if (!cancelled) {
          localStorage.removeItem(STORAGE_KEY);
          setTokensState(null);
          setAdmin(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [tokens?.accessToken]);

  useEffect(() => {
    registerAuthHooks({
      getRefreshToken: () => tokens?.refreshToken ?? null,
      onRefreshed: (refreshed) => {
        const next = { accessToken: refreshed.access_token, refreshToken: refreshed.refresh_token };
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
        setTokensState(next);
      },
      onSessionExpired: () => {
        localStorage.removeItem(STORAGE_KEY);
        setTokensState(null);
        setAdmin(null);
        if (typeof window !== 'undefined') window.location.assign(`${ADMIN_BASE}/login`);
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokens]);

  async function login(phone: string, password: string) {
    const response = await loginRequest(phone, password);
    const profile = await getMe(response.access_token);
    if (profile.role !== 'admin') {
      throw new ApiError(403, 'NOT_ADMIN', 'This account does not have admin access.');
    }
    const next = { accessToken: response.access_token, refreshToken: response.refresh_token };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setTokensState(next);
    setAdmin(profile);
  }

  function logout() {
    const refreshToken = tokens?.refreshToken;
    localStorage.removeItem(STORAGE_KEY);
    setTokensState(null);
    setAdmin(null);
    if (refreshToken) logoutRequest(refreshToken).catch(() => {});
  }

  const value: AdminAuthContextValue = {
    accessToken: tokens?.accessToken ?? null,
    admin,
    loading,
    isAuthenticated: Boolean(tokens?.accessToken && admin),
    login,
    logout,
  };

  return <AdminAuthContext.Provider value={value}>{children}</AdminAuthContext.Provider>;
}

export function useAdminAuth() {
  const ctx = useContext(AdminAuthContext);
  if (!ctx) throw new Error('useAdminAuth must be used within AdminAuthProvider');
  return ctx;
}
