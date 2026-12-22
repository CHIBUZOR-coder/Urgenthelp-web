import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildNotificationStreamUrl,
  registerFcmToken,
  unregisterFcmToken,
} from '@/lib/api';
import {
  clearStoredFcmToken,
  getStoredFcmToken,
  resolveNotificationRoute,
  saveStoredFcmToken,
} from '@/lib/firebase';

describe('firebase helpers & notification API client', () => {
  afterEach(() => {
    clearStoredFcmToken();
    vi.restoreAllMocks();
  });

  it('stores, reads, and clears the cached FCM token', () => {
    expect(getStoredFcmToken()).toBeNull();
    saveStoredFcmToken('fcm_web_token_12345678');
    expect(getStoredFcmToken()).toBe('fcm_web_token_12345678');
    clearStoredFcmToken();
    expect(getStoredFcmToken()).toBeNull();
  });

  it('resolves deep-link routes for backend notification events', () => {
    expect(resolveNotificationRoute('message.received', { booking_id: 'b-1' })).toBe('/chat/b-1');
    expect(resolveNotificationRoute('booking.offer', { booking_id: 'b-2' })).toBe(
      '/helper/job-request/b-2'
    );
    expect(resolveNotificationRoute('booking.counter_offer')).toBe('/request/offers');
    expect(resolveNotificationRoute('booking.completed')).toBe('/request/rate');
    expect(resolveNotificationRoute('payment.received')).toBe('/bookings');
    expect(resolveNotificationRoute('review.received')).toBe('/helper/home');
    expect(resolveNotificationRoute('unknown.event')).toBe('/notifications');
  });

  it('builds the SSE notification stream URL with encoded ticket', () => {
    expect(buildNotificationStreamUrl('abc+123=', 'https://api.example.com/')).toBe(
      'https://api.example.com/api/v1/notifications/stream?ticket=abc%2B123%3D'
    );
  });

  it('calls PUT and DELETE /api/v1/users/me/fcm-token with bearer auth', async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          id: 'tok-1',
          user_id: 'usr-1',
          platform: 'web',
          is_active: true,
          last_seen_at: '2026-12-18T12:00:00Z',
          created_at: '2026-12-18T12:00:00Z',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      )
    );
    vi.stubGlobal('fetch', fetchMock);

    const reg = await registerFcmToken('fcm_web_token_12345678', 'jwt-token', 'web');
    expect(reg.platform).toBe('web');
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [putUrl, putInit] = fetchMock.mock.calls[0];
    expect(String(putUrl)).toMatch(/\/api\/v1\/users\/me\/fcm-token$/);
    expect(putInit.method).toBe('PUT');
    expect(JSON.parse(putInit.body)).toEqual({
      token: 'fcm_web_token_12345678',
      platform: 'web',
    });

    fetchMock.mockResolvedValueOnce(
      new Response(JSON.stringify({ removed: true }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );
    const del = await unregisterFcmToken('fcm_web_token_12345678', 'jwt-token');
    expect(del.removed).toBe(true);
    const [delUrl, delInit] = fetchMock.mock.calls[1];
    expect(String(delUrl)).toMatch(/\/api\/v1\/users\/me\/fcm-token$/);
    expect(delInit.method).toBe('DELETE');
    expect(JSON.parse(delInit.body)).toEqual({ token: 'fcm_web_token_12345678' });
  });
});
