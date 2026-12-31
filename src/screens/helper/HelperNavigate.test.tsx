import type { ReactNode } from 'react';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HelperNavigate } from './HelperNavigate';
import { getBooking, markBookingEnRoute } from '@/lib/api';

const { authState } = vi.hoisted(() => ({
  authState: { accessToken: 'test-token' as string | null },
}));

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ accessToken: authState.accessToken, profile: null }),
}));

vi.mock('@/components/shell/FlowScreenShell', () => ({
  FlowScreenShell: ({ children }: { children: ReactNode }) => <div>{children}</div>,
}));

// JourneyMap pulls in maplibre-gl, which needs a real canvas/WebGL context —
// not available in jsdom. The nav-links feature under test has no
// dependency on the map itself, so stub it out same as AppShell/
// FlowScreenShell above.
vi.mock('@/components/map/JourneyMap', () => ({
  JourneyMap: () => <div data-testid="journey-map-stub" />,
}));

// useBookingTracking opens a real WebSocket and watches geolocation — not
// available/meaningful in jsdom, and orthogonal to the nav-links feature
// under test. Stub it to the idle/disconnected shape it'd have before any
// real frame arrives.
const trackingResult = vi.hoisted(() => ({
  connectionState: 'idle' as const,
  location: null,
  route: null,
  isLocationStale: false,
  locationAgeSeconds: null,
  endedReason: null,
  lastError: null,
  geoError: null,
}));
vi.mock('@/hooks/useBookingTracking', () => ({
  useBookingTracking: () => trackingResult,
}));

vi.mock('@/lib/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/lib/api')>();
  return {
    ...actual,
    getBooking: vi.fn(),
    markBookingEnRoute: vi.fn(),
  };
});

const booking = {
  id: 'booking-1',
  customer_id: 'customer-1',
  helper_id: 'helper-1',
  category_id: 'category-1',
  category_name: 'Cleaning',
  category_slug: 'cleaning',
  status: 'en_route' as const,
  urgency: 'standard' as const,
  duration_hours: 1,
  matching_mode: 'auto' as const,
  address: '5 Distinctive Close, Ikoyi, Lagos',
  latitude: 6.5021,
  longitude: 3.5097,
  notes: null,
  scheduled_at: null,
  min_price: null,
  recommended_price: null,
  max_price: null,
  customer_offer_price: null,
  agreed_price: 7000,
  helper_verified_avatar_url: null,
  warranty_included: false,
  warranty_expires_at: null,
  warranty_callback_status: null,
  warranty_callback_reason: null,
  warranty_callback_due_at: null,
  warranty_callback_resolved_at: null,
  cancellation_reason: null,
  cancelled_by: null,
  offers: [],
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
};

beforeEach(() => {
  vi.resetAllMocks();
  authState.accessToken = 'test-token';
});

afterEach(() => cleanup());

function renderScreen() {
  return render(
    <MemoryRouter initialEntries={[`/helper/navigate/${booking.id}`]}>
      <Routes>
        <Route path="/helper/navigate/:bookingId" element={<HelperNavigate />} />
      </Routes>
    </MemoryRouter>
  );
}

describe('HelperNavigate external navigation links', () => {
  it('links to Google Maps and Waze using the real job coordinates once escrow is funded and en-route succeeds', async () => {
    vi.mocked(markBookingEnRoute).mockResolvedValue(booking);

    renderScreen();

    const googleLink = await screen.findByRole('link', { name: /navigate in google maps/i });
    expect(googleLink.getAttribute('href')).toBe(
      'https://www.google.com/maps/dir/?api=1&destination=6.5021,3.5097&travelmode=driving'
    );
    expect(googleLink.getAttribute('target')).toBe('_blank');

    const wazeLink = screen.getByRole('link', { name: /open in waze/i });
    expect(wazeLink.getAttribute('href')).toBe('https://waze.com/ul?ll=6.5021,3.5097&navigate=yes');
  });

  it('seeds the en-route call with a GPS fix when one resolves in time', async () => {
    vi.mocked(markBookingEnRoute).mockResolvedValue(booking);
    const getCurrentPosition = vi.fn((success: PositionCallback) => {
      success({
        coords: { latitude: 6.45, longitude: 3.4 },
      } as GeolocationPosition);
    });
    vi.stubGlobal('navigator', { ...navigator, geolocation: { getCurrentPosition } });

    renderScreen();

    await screen.findByRole('link', { name: /navigate in google maps/i });
    expect(markBookingEnRoute).toHaveBeenCalledWith('booking-1', 'test-token', {
      latitude: 6.45,
      longitude: 3.4,
    });

    vi.unstubAllGlobals();
  });

  it('omits the nav links while still loading the booking', async () => {
    vi.mocked(markBookingEnRoute).mockImplementation(() => new Promise(() => {}));

    renderScreen();

    expect(screen.queryByRole('link', { name: /navigate in google maps/i })).toBeNull();
  });

  it('falls back to getBooking and still shows nav links if the en-route call fails for a non-payment reason', async () => {
    vi.mocked(markBookingEnRoute).mockRejectedValue(new Error('network blip'));
    vi.mocked(getBooking).mockResolvedValue(booking);

    renderScreen();

    await waitFor(() => expect(getBooking).toHaveBeenCalled());
    expect(await screen.findByRole('link', { name: /navigate in google maps/i })).toBeTruthy();
  });
});
