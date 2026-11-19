import { createContext, useContext, useState, type ReactNode } from 'react';
import { logout as logoutRequest, type TokenResponse } from '@/lib/api';

const STORAGE_KEY = 'urgenthelp.auth';
const REMEMBERED_KEY = 'urgenthelp.lastUser';

type Role = 'customer' | 'helper';

interface StoredTokens {
  accessToken: string;
  refreshToken: string;
  role: Role | null;
  fullName: string | null;
  email: string | null;
  emailVerified: boolean;
}

interface RememberedUser {
  phone: string;
  role: Role;
  fullName: string | null;
  email: string | null;
  emailVerified: boolean;
}

function loadStoredTokens(): StoredTokens | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? (JSON.parse(raw) as StoredTokens) : null;
  } catch {
    return null;
  }
}

function loadRememberedUser(): RememberedUser | null {
  try {
    const raw = localStorage.getItem(REMEMBERED_KEY);
    return raw ? (JSON.parse(raw) as RememberedUser) : null;
  } catch {
    return null;
  }
}

interface AuthContextValue {
  accessToken: string | null;
  refreshToken: string | null;
  role: Role | null;
  fullName: string | null;
  email: string | null;
  emailVerified: boolean;
  isAuthenticated: boolean;
  lastKnownPhone: string | null;
  lastKnownRole: Role | null;
  lastKnownFullName: string | null;
  lastKnownEmail: string | null;
  setTokens: (tokens: TokenResponse, role: Role, phone: string, fullName?: string | null, email?: string | null) => void;
  clearTokens: () => void;
  markEmailVerified: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [tokens, setTokensState] = useState<StoredTokens | null>(loadStoredTokens);
  const [remembered, setRemembered] = useState<RememberedUser | null>(loadRememberedUser);

  function setTokens(response: TokenResponse, role: Role, phone: string, fullName?: string | null, email?: string | null) {
    // The API never returns the user's name or email (no GET /users/me), so whatever we
    // have at the moment of signup/login is the only copy that will ever exist client-side.
    // Fall back to whatever was last remembered for this phone so a password login doesn't blank it out.
    const sameAccount = phone === remembered?.phone;
    const resolvedName = fullName || (sameAccount ? remembered?.fullName ?? null : null);
    const resolvedEmail = email || (sameAccount ? remembered?.email ?? null : null);
    // Only carry over "verified" if it's still the same email — an unrecognized or
    // changed email always starts unverified.
    const resolvedEmailVerified = Boolean(resolvedEmail) && sameAccount && remembered?.email === resolvedEmail && !!remembered?.emailVerified;

    const next = {
      accessToken: response.access_token,
      refreshToken: response.refresh_token,
      role,
      fullName: resolvedName,
      email: resolvedEmail,
      emailVerified: resolvedEmailVerified,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setTokensState(next);

    const rememberedNext = { phone, role, fullName: resolvedName, email: resolvedEmail, emailVerified: resolvedEmailVerified };
    localStorage.setItem(REMEMBERED_KEY, JSON.stringify(rememberedNext));
    setRemembered(rememberedNext);
  }

  function clearTokens() {
    const refreshToken = tokens?.refreshToken;
    localStorage.removeItem(STORAGE_KEY);
    setTokensState(null);
    // Best-effort: revoke the refresh token server-side so it can't be replayed.
    // Local state is already cleared above regardless of whether this succeeds.
    if (refreshToken) logoutRequest(refreshToken).catch(() => {});
  }

  function markEmailVerified() {
    if (tokens) {
      const next = { ...tokens, emailVerified: true };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      setTokensState(next);
    }
    if (remembered) {
      const rememberedNext = { ...remembered, emailVerified: true };
      localStorage.setItem(REMEMBERED_KEY, JSON.stringify(rememberedNext));
      setRemembered(rememberedNext);
    }
  }

  const value: AuthContextValue = {
    accessToken: tokens?.accessToken ?? null,
    refreshToken: tokens?.refreshToken ?? null,
    role: tokens?.role ?? null,
    fullName: tokens?.fullName ?? null,
    email: tokens?.email ?? null,
    emailVerified: tokens?.emailVerified ?? false,
    isAuthenticated: Boolean(tokens?.accessToken),
    lastKnownPhone: remembered?.phone ?? null,
    lastKnownRole: remembered?.role ?? null,
    lastKnownFullName: remembered?.fullName ?? null,
    lastKnownEmail: remembered?.email ?? null,
    setTokens,
    clearTokens,
    markEmailVerified,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
