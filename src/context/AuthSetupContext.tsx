import { createContext, useContext, useState, type ReactNode } from 'react';

// Which pre-verification onboarding screen the user last reached, for either
// track (customer or helper — `role` disambiguates).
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

export function AuthSetupProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthSetupState>({
    role: 'customer',
    phone: '',
    firstName: '',
    lastName: '',
    email: '',
    addressLabel: '',
    addressLine: '',
    notice: null,
    step: null,
  });

  const value: AuthSetupContextValue = {
    ...state,
    setRole: (role) => setState((s) => ({ ...s, role })),
    setPhone: (phone) => setState((s) => ({ ...s, phone })),
    setNameFields: (firstName, lastName, email) => setState((s) => ({ ...s, firstName, lastName, email })),
    setAddress: (addressLabel, addressLine) => setState((s) => ({ ...s, addressLabel, addressLine })),
    setNotice: (notice) => setState((s) => ({ ...s, notice })),
    setStep: (step) => setState((s) => ({ ...s, step })),
  };

  return <AuthSetupContext.Provider value={value}>{children}</AuthSetupContext.Provider>;
}

export function useAuthSetup() {
  const ctx = useContext(AuthSetupContext);
  if (!ctx) throw new Error('useAuthSetup must be used within AuthSetupProvider');
  return ctx;
}
