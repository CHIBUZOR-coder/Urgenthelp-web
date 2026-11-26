import { createContext, useContext, useState, type ReactNode } from 'react';

// Which pre-verification onboarding screen the user last reached, for either
// track (customer or helper — `role` disambiguates). Resume only covers the
// pre-token portion of the flow (phone -> name -> verify): once OTP verifies,
// AuthContext's own persisted tokens/lastKnownPhone take over as the source
// of truth for where to route on app launch.
export type OnboardingStep = 'phone' | 'name' | 'verify';

interface AuthSetupState {
  role: 'customer' | 'helper';
  phone: string;
  firstName: string;
  lastName: string;
  email: string;
  addressLabel: string;
  addressLine: string;
  notice: string | null;
  step: OnboardingStep | null;
}

interface AuthSetupContextValue extends AuthSetupState {
  setRole: (role: AuthSetupState['role']) => void;
  setPhone: (phone: string) => void;
  setNameFields: (firstName: string, lastName: string, email: string) => void;
  setAddress: (label: string, line: string) => void;
  setNotice: (notice: string | null) => void;
  setStep: (step: OnboardingStep | null) => void;
}

const AuthSetupContext = createContext<AuthSetupContextValue | null>(null);

const STORAGE_KEY = 'urgenthelp.onboardingProgress';
const MAX_AGE_MS = 24 * 60 * 60 * 1000; // a stale, long-abandoned signup isn't worth resuming — OTP codes and the mental context are both gone by then

interface PersistedProgress {
  savedAt: number;
  role: AuthSetupState['role'];
  phone: string;
  step: OnboardingStep;
}

function loadPersistedProgress(): PersistedProgress | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as PersistedProgress;
    if (!parsed.step || Date.now() - parsed.savedAt > MAX_AGE_MS) {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function persistProgress(role: AuthSetupState['role'], phone: string, step: OnboardingStep | null) {
  if (!step) {
    localStorage.removeItem(STORAGE_KEY);
    return;
  }
  const payload: PersistedProgress = { savedAt: Date.now(), role, phone, step };
  localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

// Exposed for Splash.tsx to decide whether to resume into an in-progress
// signup instead of the normal choose-role/welcome-back routing.
export function readOnboardingProgress(): PersistedProgress | null {
  return loadPersistedProgress();
}

export function AuthSetupProvider({ children }: { children: ReactNode }) {
  const resumed = loadPersistedProgress();
  const [state, setState] = useState<AuthSetupState>({
    role: resumed?.role ?? 'customer',
    phone: resumed?.phone ?? '',
    firstName: '',
    lastName: '',
    email: '',
    addressLabel: '',
    addressLine: '',
    notice: null,
    step: resumed?.step ?? null,
  });

  function setStep(step: OnboardingStep | null) {
    setState((s) => {
      persistProgress(s.role, s.phone, step);
      return { ...s, step };
    });
  }

  const value: AuthSetupContextValue = {
    ...state,
    setRole: (role) => setState((s) => ({ ...s, role })),
    setPhone: (phone) => setState((s) => ({ ...s, phone })),
    setNameFields: (firstName, lastName, email) => setState((s) => ({ ...s, firstName, lastName, email })),
    setAddress: (addressLabel, addressLine) => setState((s) => ({ ...s, addressLabel, addressLine })),
    setNotice: (notice) => setState((s) => ({ ...s, notice })),
    setStep,
  };

  return <AuthSetupContext.Provider value={value}>{children}</AuthSetupContext.Provider>;
}

export function useAuthSetup() {
  const ctx = useContext(AuthSetupContext);
  if (!ctx) throw new Error('useAuthSetup must be used within AuthSetupProvider');
  return ctx;
}
