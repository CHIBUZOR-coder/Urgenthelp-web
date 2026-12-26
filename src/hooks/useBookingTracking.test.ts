import { act, cleanup, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest';
import * as api from '@/lib/api';
import {
  HELPER_GPS_MIN_INTERVAL_MS,
  STALE_LOCATION_THRESHOLD_MS,
  WS_KEEPALIVE_INTERVAL_MS,
  useBookingTracking,
} from './useBookingTracking';

class MockWebSocket {
  static readonly CONNECTING = 0;
  static readonly OPEN = 1;
  static readonly CLOSING = 2;
  static readonly CLOSED = 3;

  static instances: MockWebSocket[] = [];

  readonly url: string;
  readyState: number = MockWebSocket.CONNECTING;
  sent: string[] = [];

  onopen: ((event: Event) => void) | null = null;
  onmessage: ((event: MessageEvent) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onclose: ((event: CloseEvent) => void) | null = null;

  constructor(url: string) {
    this.url = url;
    MockWebSocket.instances.push(this);
  }

  send(data: string) {
    this.sent.push(data);
  }

  close(code = 1000, reason = '') {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.({ code, reason } as CloseEvent);
  }

  simulateOpen() {
    this.readyState = MockWebSocket.OPEN;
    this.onopen?.(new Event('open'));
  }

  simulateMessage(payload: unknown) {
    const data = typeof payload === 'string' ? payload : JSON.stringify(payload);
    this.onmessage?.({ data } as MessageEvent);
  }

  simulateClose(code: number, reason = '') {
    this.readyState = MockWebSocket.CLOSED;
    this.onclose?.({ code, reason } as CloseEvent);
  }
}

async function flushMicrotasks() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe('useBookingTracking', () => {
  const originalWebSocket = globalThis.WebSocket;
  const originalGeolocation = navigator.geolocation;

  let watchSuccessCb: PositionCallback | null = null;
  let watchErrorCb: PositionErrorCallback | null = null;
  let watchPositionMock: ReturnType<typeof vi.fn>;
  let clearWatchMock: ReturnType<typeof vi.fn>;
  let issueTicketSpy: MockInstance<typeof api.issueTrackingWsTicket>;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-09T12:00:00.000Z'));

    MockWebSocket.instances = [];
    vi.stubGlobal('WebSocket', MockWebSocket as unknown as typeof WebSocket);

    watchSuccessCb = null;
    watchErrorCb = null;
    watchPositionMock = vi.fn((success: PositionCallback, error?: PositionErrorCallback) => {
      watchSuccessCb = success;
      watchErrorCb = error ?? null;
      return 42;
    });
    clearWatchMock = vi.fn();

    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: {
        watchPosition: watchPositionMock,
        clearWatch: clearWatchMock,
      },
    });

    issueTicketSpy = vi.spyOn(api, 'issueTrackingWsTicket').mockResolvedValue({
      ticket: 'single-use-ticket-123',
      expires_in_seconds: 30,
    });
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.restoreAllMocks();
    vi.stubGlobal('WebSocket', originalWebSocket);
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: originalGeolocation,
    });
  });

  it('mints a WS ticket, connects without exposing JWT in WS URL, and sets state to connected', async () => {
    const { result } = renderHook(() =>
      useBookingTracking({
        bookingId: 'booking-1',
        bookingStatus: 'en_route',
        role: 'customer',
        accessToken: 'super-secret-jwt',
        enabled: true,
      })
    );

    await flushMicrotasks();

    expect(issueTicketSpy).toHaveBeenCalledTimes(1);
    expect(issueTicketSpy).toHaveBeenCalledWith('super-secret-jwt', expect.any(AbortSignal));
    expect(MockWebSocket.instances).toHaveLength(1);

    const ws = MockWebSocket.instances[0];
    expect(ws.url).toContain('/api/v1/ws/tracking/booking-1?ticket=single-use-ticket-123');
    expect(ws.url).not.toContain('super-secret-jwt');
    expect(watchPositionMock).not.toHaveBeenCalled();

    act(() => {
      ws.simulateOpen();
    });

    expect(result.current.connectionState).toBe('connected');
  });

  it('stays idle and does not mint ticket, open WS, or watch geolocation when not en_route or disabled', async () => {
    const { result: acceptedResult } = renderHook(() =>
      useBookingTracking({
        bookingId: 'booking-1',
        bookingStatus: 'accepted',
        role: 'helper',
        accessToken: 'jwt-token',
        enabled: true,
      })
    );

    const { result: disabledResult } = renderHook(() =>
      useBookingTracking({
        bookingId: 'booking-1',
        bookingStatus: 'en_route',
        role: 'helper',
        accessToken: 'jwt-token',
        enabled: false,
      })
    );

    await flushMicrotasks();

    expect(acceptedResult.current.connectionState).toBe('idle');
    expect(disabledResult.current.connectionState).toBe('idle');
    expect(issueTicketSpy).not.toHaveBeenCalled();
    expect(MockWebSocket.instances).toHaveLength(0);
    expect(watchPositionMock).not.toHaveBeenCalled();
  });

  it.each([
    { code: 1000, expectedState: 'ended' as const },
    { code: 4401, expectedState: 'error' as const },
    { code: 4403, expectedState: 'error' as const },
    { code: 4404, expectedState: 'error' as const },
    { code: 4409, expectedState: 'error' as const },
  ])('does not reconnect on terminal close code $code', async ({ code, expectedState }) => {
    const { result } = renderHook(() =>
      useBookingTracking({
        bookingId: 'booking-1',
        bookingStatus: 'en_route',
        role: 'customer',
        accessToken: 'jwt-token',
      })
    );

    await flushMicrotasks();
    const ws = MockWebSocket.instances[0];

    act(() => {
      ws.simulateOpen();
      ws.simulateClose(code, 'Terminal close');
    });

    expect(result.current.connectionState).toBe(expectedState);

    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });

    expect(issueTicketSpy).toHaveBeenCalledTimes(1);
    expect(MockWebSocket.instances).toHaveLength(1);
  });

  it('transitions to ended and stops reconnecting after receiving tracking_ended', async () => {
    const { result } = renderHook(() =>
      useBookingTracking({
        bookingId: 'booking-1',
        bookingStatus: 'en_route',
        role: 'helper',
        accessToken: 'jwt-token',
      })
    );

    await flushMicrotasks();
    const ws = MockWebSocket.instances[0];

    act(() => {
      ws.simulateOpen();
      ws.simulateMessage({
        type: 'tracking_ended',
        booking_id: 'booking-1',
        reason: 'booking_started',
      });
      ws.simulateClose(1000, 'Tracking ended');
    });

    expect(result.current.connectionState).toBe('ended');
    expect(result.current.endedReason).toBe('booking_started');
    expect(clearWatchMock).toHaveBeenCalledWith(42);

    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });

    expect(issueTicketSpy).toHaveBeenCalledTimes(1);
    expect(MockWebSocket.instances).toHaveLength(1);
  });

  it('reconnects with fresh tickets using capped exponential backoff (1s -> 2s -> 4s -> 8s -> 15s) on 1006 drop', async () => {
    let ticketCounter = 0;
    issueTicketSpy.mockImplementation(async () => {
      ticketCounter += 1;
      return { ticket: `ticket-${ticketCounter}`, expires_in_seconds: 30 };
    });

    const { result } = renderHook(() =>
      useBookingTracking({
        bookingId: 'booking-1',
        bookingStatus: 'en_route',
        role: 'customer',
        accessToken: 'jwt-token',
      })
    );

    await flushMicrotasks();
    expect(MockWebSocket.instances).toHaveLength(1);

    const expectedDelays = [1_000, 2_000, 4_000, 8_000, 15_000];
    for (let i = 0; i < expectedDelays.length; i += 1) {
      const currentWs = MockWebSocket.instances[i];
      act(() => {
        currentWs.simulateClose(1006, 'Abnormal closure');
      });
      expect(result.current.connectionState).toBe('reconnecting');

      // Should not reconnect 1ms before backoff elapses
      await act(async () => {
        vi.advanceTimersByTime(expectedDelays[i] - 1);
      });
      expect(MockWebSocket.instances).toHaveLength(i + 1);

      // Reconnects at exact backoff delay with a fresh ticket
      await act(async () => {
        vi.advanceTimersByTime(1);
      });
      await flushMicrotasks();
      expect(MockWebSocket.instances).toHaveLength(i + 2);
      expect(MockWebSocket.instances[i + 1].url).toContain(`ticket=ticket-${i + 2}`);
    }
  });

  it('retries with exponential backoff when ticket fetch fails', async () => {
    issueTicketSpy
      .mockRejectedValueOnce(new Error('Network offline'))
      .mockResolvedValueOnce({ ticket: 'recovered-ticket', expires_in_seconds: 30 });

    const { result } = renderHook(() =>
      useBookingTracking({
        bookingId: 'booking-1',
        bookingStatus: 'en_route',
        role: 'customer',
        accessToken: 'jwt-token',
      })
    );

    await flushMicrotasks();
    expect(result.current.connectionState).toBe('reconnecting');
    expect(MockWebSocket.instances).toHaveLength(0);

    await act(async () => {
      vi.advanceTimersByTime(1_000);
    });
    await flushMicrotasks();

    expect(issueTicketSpy).toHaveBeenCalledTimes(2);
    expect(MockWebSocket.instances).toHaveLength(1);
    expect(MockWebSocket.instances[0].url).toContain('ticket=recovered-ticket');
  });

  it('sends keepalive ping every 25s, handles pong silently, and clears timer on unmount', async () => {
    const { unmount } = renderHook(() =>
      useBookingTracking({
        bookingId: 'booking-1',
        bookingStatus: 'en_route',
        role: 'customer',
        accessToken: 'jwt-token',
      })
    );

    await flushMicrotasks();
    const ws = MockWebSocket.instances[0];

    act(() => {
      ws.simulateOpen();
    });

    act(() => {
      vi.advanceTimersByTime(WS_KEEPALIVE_INTERVAL_MS);
    });
    expect(ws.sent).toEqual([JSON.stringify({ type: 'ping' })]);

    act(() => {
      ws.simulateMessage({ type: 'pong' });
      vi.advanceTimersByTime(WS_KEEPALIVE_INTERVAL_MS);
    });
    expect(ws.sent).toHaveLength(2);

    unmount();

    act(() => {
      vi.advanceTimersByTime(WS_KEEPALIVE_INTERVAL_MS * 2);
    });
    expect(ws.sent).toHaveLength(2);
  });

  it('throttles helper gps_ping frames to >= 2500ms, skips Null Island, and handles geolocation errors without crashing WS', async () => {
    const { result } = renderHook(() =>
      useBookingTracking({
        bookingId: 'booking-1',
        bookingStatus: 'en_route',
        role: 'helper',
        accessToken: 'jwt-token',
      })
    );

    await flushMicrotasks();
    const ws = MockWebSocket.instances[0];

    act(() => {
      ws.simulateOpen();
    });

    expect(watchPositionMock).toHaveBeenCalledTimes(1);
    expect(watchSuccessCb).not.toBeNull();

    const makePos = (lat: number, lng: number, heading: number | null = 90): GeolocationPosition =>
      ({
        coords: {
          latitude: lat,
          longitude: lng,
          heading,
          speed: 5.5,
          accuracy: 10,
          altitude: null,
          altitudeAccuracy: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      }) as GeolocationPosition;

    // Null Island (0, 0) must be skipped
    act(() => {
      watchSuccessCb?.(makePos(0, 0));
    });
    expect(ws.sent).toHaveLength(0);

    // 3 pings within 1 second -> only first is sent
    act(() => {
      watchSuccessCb?.(makePos(6.5244, 3.3792, 45));
      vi.advanceTimersByTime(400);
      watchSuccessCb?.(makePos(6.5245, 3.3793, 46));
      vi.advanceTimersByTime(400);
      watchSuccessCb?.(makePos(6.5246, 3.3794, 47));
    });
    expect(ws.sent).toHaveLength(1);
    expect(JSON.parse(ws.sent[0])).toEqual({
      type: 'gps_ping',
      latitude: 6.5244,
      longitude: 3.3792,
      heading: 45,
      speed_mps: 5.5,
      accuracy_m: 10,
    });

    // After >= 2500ms total since first ping, next ping is sent
    act(() => {
      vi.advanceTimersByTime(HELPER_GPS_MIN_INTERVAL_MS);
      watchSuccessCb?.(makePos(6.525, 3.38, 120));
    });
    expect(ws.sent).toHaveLength(2);
    expect(JSON.parse(ws.sent[1]).latitude).toBe(6.525);

    // Permission denied sets geoError without dropping WS connection
    act(() => {
      watchErrorCb?.({
        code: 1,
        message: 'User denied Geolocation',
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      } as GeolocationPositionError);
    });
    expect(result.current.geoError).toBe('User denied Geolocation');
    expect(result.current.connectionState).toBe('connected');
  });

  it('marks location stale after > 30s and clears stale flag when a fresh location_update arrives', async () => {
    const { result } = renderHook(() =>
      useBookingTracking({
        bookingId: 'booking-1',
        bookingStatus: 'en_route',
        role: 'customer',
        accessToken: 'jwt-token',
      })
    );

    await flushMicrotasks();
    const ws = MockWebSocket.instances[0];

    act(() => {
      ws.simulateOpen();
      ws.simulateMessage({
        type: 'location_update',
        booking_id: 'booking-1',
        latitude: 6.5244,
        longitude: 3.3792,
        heading: 180,
        speed_mps: 6.2,
        updated_at: '2026-12-09T12:00:00.000Z',
      });
    });

    expect(result.current.isLocationStale).toBe(false);
    expect(result.current.location?.latitude).toBe(6.5244);

    // At 30s exact: not stale yet (> 30s threshold)
    act(() => {
      vi.advanceTimersByTime(STALE_LOCATION_THRESHOLD_MS);
    });
    expect(result.current.isLocationStale).toBe(false);

    // At 31s: stale
    act(() => {
      vi.advanceTimersByTime(1_000);
    });
    expect(result.current.isLocationStale).toBe(true);
    expect(result.current.locationAgeSeconds).toBe(31);

    // Fresh location_update arrives -> clears stale badge immediately
    act(() => {
      ws.simulateMessage({
        type: 'location_update',
        booking_id: 'booking-1',
        latitude: 6.526,
        longitude: 3.381,
        heading: 185,
        speed_mps: 7.0,
        updated_at: new Date().toISOString(),
      });
    });

    expect(result.current.isLocationStale).toBe(false);
    expect(result.current.location?.latitude).toBe(6.526);
  });

  it('updates route state on route_update frame and lastError on error frame', async () => {
    const { result } = renderHook(() =>
      useBookingTracking({
        bookingId: 'booking-1',
        bookingStatus: 'en_route',
        role: 'customer',
        accessToken: 'jwt-token',
      })
    );

    await flushMicrotasks();
    const ws = MockWebSocket.instances[0];

    act(() => {
      ws.simulateOpen();
      ws.simulateMessage({
        type: 'route_update',
        booking_id: 'booking-1',
        geometry: [
          [3.3792, 6.5244],
          [3.385, 6.53],
        ],
        distance_meters: 1200,
        duration_seconds: 240,
        is_fallback: true,
        refreshed_at: '2026-12-09T12:00:05.000Z',
      });
      ws.simulateMessage({
        type: 'error',
        code: 'TRACKING_RATE_LIMITED',
        detail: 'Too many pings.',
      });
    });

    expect(result.current.route).toEqual({
      geometry: [
        [3.3792, 6.5244],
        [3.385, 6.53],
      ],
      distance_meters: 1200,
      duration_seconds: 240,
      is_fallback: true,
      refreshed_at: '2026-12-09T12:00:05.000Z',
    });
    expect(result.current.lastError).toEqual({
      code: 'TRACKING_RATE_LIMITED',
      detail: 'Too many pings.',
    });
  });

  it('normalizes browser NaN, negative, and >360 telemetry fields to null and flushes initial fix on ws.onopen', async () => {
    renderHook(() =>
      useBookingTracking({
        bookingId: 'booking-1',
        bookingStatus: 'en_route',
        role: 'helper',
        accessToken: 'jwt-token',
      })
    );

    await flushMicrotasks();
    const ws = MockWebSocket.instances[0];

    // Geolocation emits a fix with invalid telemetry BEFORE ws.onopen
    act(() => {
      watchSuccessCb?.({
        coords: {
          latitude: 6.5244,
          longitude: 3.3792,
          heading: Number.NaN,
          speed: -3,
          accuracy: Number.NaN,
          altitude: null,
          altitudeAccuracy: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      } as GeolocationPosition);
    });
    expect(ws.sent).toHaveLength(0);

    // Opening the socket flushes the pending fix with normalized nulls
    act(() => {
      ws.simulateOpen();
    });
    expect(ws.sent).toHaveLength(1);
    expect(JSON.parse(ws.sent[0])).toEqual({
      type: 'gps_ping',
      latitude: 6.5244,
      longitude: 3.3792,
      heading: null,
      speed_mps: null,
      accuracy_m: null,
    });

    // Heading > 360 is also normalized to null on subsequent ping
    act(() => {
      vi.advanceTimersByTime(HELPER_GPS_MIN_INTERVAL_MS);
      watchSuccessCb?.({
        coords: {
          latitude: 6.525,
          longitude: 3.38,
          heading: 405,
          speed: Number.NaN,
          accuracy: -1,
          altitude: null,
          altitudeAccuracy: null,
          toJSON: () => ({}),
        },
        timestamp: Date.now(),
        toJSON: () => ({}),
      } as GeolocationPosition);
    });
    expect(ws.sent).toHaveLength(2);
    expect(JSON.parse(ws.sent[1])).toEqual({
      type: 'gps_ping',
      latitude: 6.525,
      longitude: 3.38,
      heading: null,
      speed_mps: null,
      accuracy_m: null,
    });
  });

  it('resets location and route when bookingId changes or tracking becomes inactive', async () => {
    const { result, rerender } = renderHook(
      ({ bookingId, enabled }: { bookingId: string; enabled: boolean }) =>
        useBookingTracking({
          bookingId,
          bookingStatus: 'en_route',
          role: 'customer',
          accessToken: 'jwt-token',
          enabled,
        }),
      { initialProps: { bookingId: 'booking-1', enabled: true } }
    );

    await flushMicrotasks();
    const ws1 = MockWebSocket.instances[0];
    act(() => {
      ws1.simulateOpen();
      ws1.simulateMessage({
        type: 'location_update',
        booking_id: 'booking-1',
        latitude: 6.5244,
        longitude: 3.3792,
        updated_at: '2026-12-09T12:00:00.000Z',
      });
      ws1.simulateMessage({
        type: 'route_update',
        booking_id: 'booking-1',
        geometry: [
          [3.3792, 6.5244],
          [3.385, 6.53],
        ],
        distance_meters: 1000,
        duration_seconds: 200,
        is_fallback: false,
        refreshed_at: '2026-12-09T12:00:00.000Z',
      });
    });

    expect(result.current.location).not.toBeNull();
    expect(result.current.route).not.toBeNull();

    // Switching bookingId clears previous booking's location & route
    rerender({ bookingId: 'booking-2', enabled: true });
    expect(result.current.location).toBeNull();
    expect(result.current.route).toBeNull();

    await flushMicrotasks();
    const ws2 = MockWebSocket.instances[1];
    act(() => {
      ws2.simulateOpen();
      ws2.simulateMessage({
        type: 'location_update',
        booking_id: 'booking-2',
        latitude: 6.53,
        longitude: 3.39,
        updated_at: '2026-12-09T12:00:02.000Z',
      });
    });
    expect(result.current.location?.latitude).toBe(6.53);

    // Disabling tracking resets state to idle and clears location/route
    rerender({ bookingId: 'booking-2', enabled: false });
    expect(result.current.connectionState).toBe('idle');
    expect(result.current.location).toBeNull();
    expect(result.current.route).toBeNull();
  });

  it.each([
    { status: 401, code: 'UNAUTHORIZED' },
    { status: 403, code: 'FORBIDDEN' },
  ])('stops retrying and enters error state on terminal $status ticket ApiError', async ({ status, code }) => {
    issueTicketSpy.mockRejectedValueOnce(new api.ApiError(status, code, 'Access denied'));

    const { result } = renderHook(() =>
      useBookingTracking({
        bookingId: 'booking-1',
        bookingStatus: 'en_route',
        role: 'customer',
        accessToken: 'jwt-token',
      })
    );

    await flushMicrotasks();

    expect(result.current.connectionState).toBe('error');
    expect(result.current.lastError).toEqual({ code, detail: 'Access denied' });
    expect(MockWebSocket.instances).toHaveLength(0);

    await act(async () => {
      vi.advanceTimersByTime(60_000);
    });
    expect(issueTicketSpy).toHaveBeenCalledTimes(1);
  });
});
