import type { ReactNode } from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Account } from '@/screens/account/Account';
import { ApiError, becomeHelper, type HelperProfile, type UserProfile } from '@/lib/api';

const { authState, refreshProfileMock, clearTokensMock, uploadProfilePhotoMock } = vi.hoisted(() => ({
  authState: {
    accessToken: 'test-token' as string | null,
    profile: null as UserProfile | null,
  },
  refreshProfileMock: vi.fn<() => Promise<void>>(),
  clearTokensMock: vi.fn(),
  uploadProfilePhotoMock: vi.fn(),
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({
    accessToken: authState.accessToken,
    clearTokens: clearTokensMock,
    fullName: authState.profile?.full_name ?? 'Tolu Adeyemi',
    phone: '8012345678',
    lastKnownPhone: '8012345678',
    email: authState.profile?.email ?? 'tolu@example.com',
    emailVerified: true,
    profilePhotoUrl: null,
    uploadProfilePhoto: uploadProfilePhotoMock,
    refreshProfile: refreshProfileMock,
    profile: authState.profile,
  }),
}));

vi.mock('@/context/AuthSetupContext', () => ({
  useAuthSetup: () => ({
    firstName: 'Tolu',
    lastName: 'Adeyemi',
    phone: '8012345678',
  }),
}));

vi.mock('@/components/shell/AppShell', () => ({
  AppShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

vi.mock('@/components/EditableAvatar', () => ({
  EditableAvatar: () => <div data-testid="avatar" />,
}));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...actual,
    becomeHelper: vi.fn(),
  };
});

const baseProfile: UserProfile = {
  id: 'user-1',
  phone: '2348012345678',
  email: 'tolu@example.com',
  full_name: 'Tolu Adeyemi',
  role: 'customer',
  has_helper_profile: false,
  is_active: true,
  is_id_verified: false,
  is_phone_verified: true,
  email_verified_at: '2026-01-01T00:00:00Z',
  phone_verified_at: '2026-01-01T00:00:00Z',
  trust_score: 50,
  address: null,
  latitude: null,
  longitude: null,
  profile_photo_url: null,
};

const helperProfile: HelperProfile = {
  id: 'helper-1',
  user_id: 'user-1',
  full_name: 'Tolu Adeyemi',
  profile_photo_url: null,
  is_id_verified: false,
  trust_score: 50,
  address: null,
  address_type: null,
  latitude: null,
  longitude: null,
  nearest_landmark: null,
  bio: null,
  service_radius_km: 10,
  is_available: true,
  availability_schedule: null,
  certifications: [],
  avg_rating: 0,
  completed_jobs_count: 0,
  categories: [],
};

function renderAccount() {
  return render(
    <MemoryRouter initialEntries={['/account']}>
      <Routes>
        <Route path="/account" element={<Account />} />
        <Route path="/helper/services" element={<div>Helper Services Screen</div>} />
        <Route path="/helper/home" element={<div>Helper Home Screen</div>} />
        <Route path="/helper/splash" element={<div>Helper Splash Screen</div>} />
      </Routes>
    </MemoryRouter>
  );
}

beforeEach(() => {
  vi.resetAllMocks();
  authState.accessToken = 'test-token';
  authState.profile = { ...baseProfile };
  refreshProfileMock.mockResolvedValue(undefined);
});

afterEach(() => cleanup());

describe('Account dual-role switcher', () => {
  it('activates helper mode, refreshes profile, and navigates to /helper/services for a customer without a helper profile', async () => {
    vi.mocked(becomeHelper).mockResolvedValue(helperProfile);

    renderAccount();

    const button = screen.getByRole('button', { name: 'Become a helper' });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText('Helper Services Screen')).toBeTruthy();
    });

    expect(becomeHelper).toHaveBeenCalledTimes(1);
    expect(becomeHelper).toHaveBeenCalledWith('test-token');
    expect(refreshProfileMock).toHaveBeenCalledTimes(1);
  });

  it('switches directly to /helper/home without calling becomeHelper for a dual-role user', async () => {
    authState.profile = { ...baseProfile, has_helper_profile: true };

    renderAccount();

    const button = screen.getByRole('button', { name: 'Switch to helper mode' });
    fireEvent.click(button);

    await waitFor(() => {
      expect(screen.getByText('Helper Home Screen')).toBeTruthy();
    });

    expect(becomeHelper).not.toHaveBeenCalled();
    expect(refreshProfileMock).not.toHaveBeenCalled();
  });

  it('surfaces an inline error without navigating away when becomeHelper fails', async () => {
    vi.mocked(becomeHelper).mockRejectedValue(
      new ApiError(500, 'SERVER_ERROR', 'Unable to create helper profile right now.')
    );

    renderAccount();

    const button = screen.getByRole('button', { name: 'Become a helper' });
    fireEvent.click(button);

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toContain('Unable to create helper profile right now.');
    expect(screen.getByRole('heading', { name: 'Account' })).toBeTruthy();
    expect(screen.queryByText('Helper Services Screen')).toBeNull();
    expect(refreshProfileMock).not.toHaveBeenCalled();
  });
});
