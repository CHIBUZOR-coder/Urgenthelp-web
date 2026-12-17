import { cleanup, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { RequireAuth } from '@/components/auth/RequireAuth';

const { authState } = vi.hoisted(() => ({
  authState: {
    isAuthenticated: false,
    lastKnownPhone: null as string | null,
  },
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => authState,
}));

afterEach(() => {
  cleanup();
  authState.isAuthenticated = false;
  authState.lastKnownPhone = null;
});

function renderAt(initialPath: string) {
  return render(
    <MemoryRouter initialEntries={[initialPath]}>
      <Routes>
        <Route path="/choose-role" element={<div>Choose Role Screen</div>} />
        <Route path="/welcome-back" element={<div>Login Screen</div>} />
        <Route element={<RequireAuth />}>
          <Route path="/home" element={<div>Home Screen</div>} />
        </Route>
      </Routes>
    </MemoryRouter>
  );
}

describe('RequireAuth', () => {
  it('renders the protected screen when a session exists', () => {
    authState.isAuthenticated = true;
    renderAt('/home');
    expect(screen.getByText('Home Screen')).toBeTruthy();
  });

  it('redirects a logged-out first-time visitor to /choose-role, not the protected screen', () => {
    authState.isAuthenticated = false;
    authState.lastKnownPhone = null;
    renderAt('/home');
    expect(screen.queryByText('Home Screen')).toBeNull();
    expect(screen.getByText('Choose Role Screen')).toBeTruthy();
  });

  it('redirects a logged-out returning visitor (remembered phone) to /welcome-back, not the protected screen', () => {
    authState.isAuthenticated = false;
    authState.lastKnownPhone = '8012345678';
    renderAt('/home');
    expect(screen.queryByText('Home Screen')).toBeNull();
    expect(screen.getByText('Login Screen')).toBeTruthy();
  });
});
