import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import {
  logout as logoutRequest,
  getMe,
  updateProfile as updateProfileRequest,
  uploadProfilePhoto as uploadProfilePhotoRequest,
  fromApiPhone,
  registerAuthHooks,
  unregisterFcmToken,
  type TokenResponse,
  type UpdateProfilePayload,
  type UserProfile,
} from '@/lib/api';
import { clearStoredFcmToken, getStoredFcmToken } from '@/lib/firebase';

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
  profilePhotoUrl: string | null;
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

function toLocalRole(role: UserProfile['role']): Role {
  return role === 'helper' ? 'helper' : 'customer';
}

interface AuthContextValue {
  accessToken: string | null;
  refreshToken: string | null;
  role: Role | null;
  fullName: string | null;
  email: string | null;
  emailVerified: boolean;
  profilePhotoUrl: string | null;
  phone: string | null;
  profile: UserProfile | null;
  profileLoading: boolean;
  isAuthenticated: boolean;
  lastKnownPhone: string | null;
  lastKnownRole: Role | null;
  lastKnownFullName: string | null;
  lastKnownEmail: string | null;
  setTokens: (tokens: TokenResponse, role: Role, phone: string, fullName?: string | null, email?: string | null) => void;
  clearTokens: () => void;
  markEmailVerified: () => void;
  refreshProfile: () => Promise<void>;
  updateProfile: (payload: UpdateProfilePayload) => Promise<UserProfile>;
  uploadProfilePhoto: (file: File) => Promise<UserProfile>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [tokens, setTokensState] = useState<StoredTokens | null>(loadStoredTokens);
  const [remembered, setRemembered] = useState<RememberedUser | null>(loadRememberedUser);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);

  function applyProfile(next: UserProfile) {
    setProfile(next);

    setTokensState((current) => {
      if (!current) return current;
      const updated: StoredTokens = {
        ...current,
        role: toLocalRole(next.role),
        fullName: next.full_name,
        email: next.email,
        emailVerified: Boolean(next.email_verified_at),
        profilePhotoUrl: next.profile_photo_url,
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });

    setRemembered((current) => {
      const updated: RememberedUser = {
        phone: fromApiPhone(next.phone) || current?.phone || '',
        role: toLocalRole(next.role),
        fullName: next.full_name,
        email: next.email,
        emailVerified: Boolean(next.email_verified_at),
      };
      localStorage.setItem(REMEMBERED_KEY, JSON.stringify(updated));
      return updated;
    });
  }

  // The API is the source of truth for the profile now that GET /users/me exists.
  // Fetch whenever the access token changes (signup, login, refresh, restore).
  useEffect(() => {
    const accessToken = tokens?.accessToken;
    if (!accessToken) {
      setProfile(null);
      return;
    }

    let cancelled = false;
    setProfileLoading(true);
    getMe(accessToken)
      .then((next) => {
        if (!cancelled) applyProfile(next);
      })
      .catch(() => {
        // Keep the last cached display values if the profile can't be fetched.
      })
      .finally(() => {
        if (!cancelled) setProfileLoading(false);
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokens?.accessToken]);

  async function refreshProfile() {
    if (!tokens?.accessToken) return;
    const next = await getMe(tokens.accessToken);
    applyProfile(next);
  }

  async function updateProfile(payload: UpdateProfilePayload) {
    if (!tokens?.accessToken) throw new Error('Not authenticated');
    const next = await updateProfileRequest(payload, tokens.accessToken);
    applyProfile(next);
    return next;
  }

  async function uploadProfilePhoto(file: File) {
    if (!tokens?.accessToken) throw new Error('Not authenticated');
    const next = await uploadProfilePhotoRequest(file, tokens.accessToken);
    applyProfile(next);
    return next;
  }

  function setTokens(response: TokenResponse, role: Role, phone: string, fullName?: string | null, email?: string | null) {
    // Seed display values from the signup/login flow so the UI has something
    // to show before GET /users/me resolves (it then overwrites these).
    // Fall back to whatever was last remembered for this phone so a password
    // login doesn't blank it out.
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
      profilePhotoUrl: sameAccount ? tokens?.profilePhotoUrl ?? null : null,
    };
    setProfile(null);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    setTokensState(next);

    const rememberedNext = { phone, role, fullName: resolvedName, email: resolvedEmail, emailVerified: resolvedEmailVerified };
    localStorage.setItem(REMEMBERED_KEY, JSON.stringify(rememberedNext));
    setRemembered(rememberedNext);
  }

  function clearTokens() {
    const accessToken = tokens?.accessToken;
    const refreshToken = tokens?.refreshToken;
    const fcmToken = getStoredFcmToken();
    clearStoredFcmToken();
    localStorage.removeItem(STORAGE_KEY);
    setTokensState(null);
    setProfile(null);
    // Best-effort: deactivate this device's push token and revoke the refresh
    // token server-side. Local state is already cleared above regardless of
    // whether these succeed.
    if (accessToken && fcmToken) unregisterFcmToken(fcmToken, accessToken).catch(() => {});
    if (refreshToken) logoutRequest(refreshToken).catch(() => {});
  }

  // Lets the stateless api.ts request() wrapper silently refresh an expired
  // access token (using the current refresh token) and, only when that also
  // fails, clear the session and bounce to sign-in — without api.ts importing
  // this context directly. Re-registered whenever `tokens` changes so the
  // closures below never read a stale refresh token.
  useEffect(() => {
    registerAuthHooks({
      getRefreshToken: () => tokens?.refreshToken ?? null,
      onRefreshed: (refreshed) => {
        setTokensState((current) => {
          if (!current) return current;
          const updated: StoredTokens = {
            ...current,
            accessToken: refreshed.access_token,
            refreshToken: refreshed.refresh_token,
          };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
          return updated;
        });
      },
      onSessionExpired: () => {
        clearTokens();
        // AuthProvider renders above <RouterProvider>, so there's no router
        // context here to navigate with — a hard redirect is the only option.
        if (typeof window !== 'undefined') window.location.assign('/welcome-back');
      },
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tokens]);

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
    setProfile((current) =>
      current ? { ...current, email_verified_at: current.email_verified_at ?? new Date().toISOString() } : current
    );
  }

  const fullName = profile?.full_name ?? tokens?.fullName ?? null;
  const email = profile?.email ?? tokens?.email ?? null;
  const emailVerified = profile ? Boolean(profile.email_verified_at) : tokens?.emailVerified ?? false;
  const profilePhotoUrl = profile?.profile_photo_url ?? tokens?.profilePhotoUrl ?? null;
  const phone = profile ? fromApiPhone(profile.phone) : remembered?.phone ?? null;

  const value: AuthContextValue = {
    accessToken: tokens?.accessToken ?? null,
    refreshToken: tokens?.refreshToken ?? null,
    role: profile ? toLocalRole(profile.role) : tokens?.role ?? null,
    fullName,
    email,
    emailVerified,
    profilePhotoUrl,
    phone,
    profile,
    profileLoading,
    isAuthenticated: Boolean(tokens?.accessToken),
    lastKnownPhone: remembered?.phone ?? null,
    lastKnownRole: remembered?.role ?? null,
    lastKnownFullName: remembered?.fullName ?? null,
    lastKnownEmail: remembered?.email ?? null,
    setTokens,
    clearTokens,
    markEmailVerified,
    refreshProfile,
    updateProfile,
    uploadProfilePhoto,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
