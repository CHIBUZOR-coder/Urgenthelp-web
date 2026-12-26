import { useEffect, useRef, useState } from 'react';
import {
  ApiError,
  buildTrackingWsUrl,
  issueTrackingWsTicket,
  type BookingStatus,
  type RouteResponse,
} from '@/lib/api';
import { isValidNavCoordinate } from '@/lib/navigation';

export type TrackingRole = 'customer' | 'helper';

export type TrackingConnectionState =
  | 'idle'
  | 'connecting'
  | 'connected'
  | 'reconnecting'
  | 'ended'
  | 'error';

export interface HelperLocation {
  latitude: number;
  longitude: number;
  heading: number | null;
  speed_mps: number | null;
  updated_at: string;
}

export interface TrackingRoute extends RouteResponse {
  refreshed_at: string;
}

export interface TrackingErrorInfo {
  code: string;
  detail: string;
}

export interface UseBookingTrackingOptions {
  bookingId: string | null | undefined;
  bookingStatus: BookingStatus | string | null | undefined;
  role: TrackingRole;
  accessToken: string | null | undefined;
  enabled?: boolean;
}

export interface UseBookingTrackingResult {
  connectionState: TrackingConnectionState;
  location: HelperLocation | null;
  route: TrackingRoute | null;
  isLocationStale: boolean;
  locationAgeSeconds: number | null;
  endedReason: string | null;
  lastError: TrackingErrorInfo | null;
  geoError: string | null;
}

interface WsPongFrame {
  type: 'pong';
}

interface WsLocationUpdateFrame {
  type: 'location_update';
  booking_id: string;
  latitude: number;
  longitude: number;
  heading?: number | null;
  speed_mps?: number | null;
  updated_at: string;
}

interface WsRouteUpdateFrame {
  type: 'route_update';
  booking_id: string;
  geometry: [number, number][];
  distance_meters: number;
  duration_seconds: number;
  is_fallback: boolean;
  refreshed_at: string;
}

interface WsTrackingEndedFrame {
  type: 'tracking_ended';
  booking_id: string;
  reason: string;
}

interface WsErrorFrame {
  type: 'error';
  code: string;
  detail: string;
}

type WsOutboundFrame =
  | WsPongFrame
  | WsLocationUpdateFrame
  | WsRouteUpdateFrame
  | WsTrackingEndedFrame
  | WsErrorFrame;

export const WS_KEEPALIVE_INTERVAL_MS = 25_000;
export const HELPER_GPS_MIN_INTERVAL_MS = 2_500;
export const STALE_LOCATION_THRESHOLD_MS = 30_000;
export const STALE_CHECK_INTERVAL_MS = 1_000;
export const RECONNECT_BASE_DELAY_MS = 1_000;
export const RECONNECT_MAX_DELAY_MS = 15_000;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function parseOutboundFrame(raw: unknown): WsOutboundFrame | null {
  if (typeof raw !== 'string') return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(parsed) || typeof parsed.type !== 'string') return null;

  switch (parsed.type) {
    case 'pong':
      return { type: 'pong' };
    case 'location_update':
      if (
        typeof parsed.booking_id === 'string' &&
        typeof parsed.latitude === 'number' &&
        typeof parsed.longitude === 'number' &&
        typeof parsed.updated_at === 'string'
      ) {
        return {
          type: 'location_update',
          booking_id: parsed.booking_id,
          latitude: parsed.latitude,
          longitude: parsed.longitude,
          heading: typeof parsed.heading === 'number' ? parsed.heading : null,
          speed_mps: typeof parsed.speed_mps === 'number' ? parsed.speed_mps : null,
          updated_at: parsed.updated_at,
        };
      }
      return null;
    case 'route_update':
      if (
        typeof parsed.booking_id === 'string' &&
        Array.isArray(parsed.geometry) &&
        typeof parsed.distance_meters === 'number' &&
        typeof parsed.duration_seconds === 'number' &&
        typeof parsed.refreshed_at === 'string'
      ) {
        const geometry: [number, number][] = [];
        for (const pair of parsed.geometry) {
          if (
            Array.isArray(pair) &&
            pair.length === 2 &&
            typeof pair[0] === 'number' &&
            typeof pair[1] === 'number'
          ) {
            geometry.push([pair[0], pair[1]]);
          }
        }
        return {
          type: 'route_update',
          booking_id: parsed.booking_id,
          geometry,
          distance_meters: parsed.distance_meters,
          duration_seconds: parsed.duration_seconds,
          is_fallback: Boolean(parsed.is_fallback),
          refreshed_at: parsed.refreshed_at,
        };
      }
      return null;
    case 'tracking_ended':
      if (typeof parsed.booking_id === 'string') {
        return {
          type: 'tracking_ended',
          booking_id: parsed.booking_id,
          reason: typeof parsed.reason === 'string' ? parsed.reason : 'tracking_ended',
        };
      }
      return null;
    case 'error':
      if (typeof parsed.code === 'string' && typeof parsed.detail === 'string') {
        return {
          type: 'error',
          code: parsed.code,
          detail: parsed.detail,
        };
      }
      return null;
    default:
      return null;
  }
}

function normalizeOptionalHeading(value: number | null): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 360) {
    return null;
  }
  return value;
}

function normalizeOptionalNonNegative(value: number | null): number | null {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
    return null;
  }
  return value;
}

function is44xxCloseCode(code: number): boolean {
  return code >= 4400 && code <= 4499;
}

function isTerminalTicketStatus(status: number): boolean {
  return status === 401 || status === 403 || status === 404 || status === 409;
}

interface PendingGpsPing {
  latitude: number;
  longitude: number;
  heading: number | null;
  speed_mps: number | null;
  accuracy_m: number | null;
}

function computeBackoffDelayMs(attempt: number): number {
  return Math.min(RECONNECT_BASE_DELAY_MS * Math.pow(2, attempt), RECONNECT_MAX_DELAY_MS);
}

function computeLocationAge(updatedAt: string | null, nowMs: number): {
  isStale: boolean;
  ageSeconds: number | null;
} {
  if (!updatedAt) {
    return { isStale: false, ageSeconds: null };
  }
  const parsedMs = Date.parse(updatedAt);
  if (!Number.isFinite(parsedMs)) {
    return { isStale: false, ageSeconds: null };
  }
  const ageMs = Math.max(0, nowMs - parsedMs);
  return {
    isStale: ageMs > STALE_LOCATION_THRESHOLD_MS,
    ageSeconds: Math.floor(ageMs / 1000),
  };
}

export function useBookingTracking({
  bookingId,
  bookingStatus,
  role,
  accessToken,
  enabled = true,
}: UseBookingTrackingOptions): UseBookingTrackingResult {
  const isActive = Boolean(enabled && bookingId && accessToken && bookingStatus === 'en_route');

  const [connectionState, setConnectionState] = useState<TrackingConnectionState>('idle');
  const [location, setLocation] = useState<HelperLocation | null>(null);
  const [route, setRoute] = useState<TrackingRoute | null>(null);
  const [endedReason, setEndedReason] = useState<string | null>(null);
  const [lastError, setLastError] = useState<TrackingErrorInfo | null>(null);
  const [geoError, setGeoError] = useState<string | null>(null);
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const wsRef = useRef<WebSocket | null>(null);
  const lastGpsSentAtRef = useRef<number>(0);
  const pendingGpsPingRef = useRef<PendingGpsPing | null>(null);

  // Stale-location ticker whenever we have a location timestamp
  useEffect(() => {
    if (!location?.updated_at) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, STALE_CHECK_INTERVAL_MS);
    return () => {
      window.clearInterval(timer);
    };
  }, [location?.updated_at]);

  // Main WebSocket & helper geolocation lifecycle
  useEffect(() => {
    setLocation(null);
    setRoute(null);
    pendingGpsPingRef.current = null;

    if (!isActive || !bookingId || !accessToken) {
      setConnectionState('idle');
      return;
    }

    let cancelled = false;
    let terminated = false;
    let reconnectAttempt = 0;
    let keepaliveTimer: number | null = null;
    let reconnectTimer: number | null = null;
    let activeAbortController: AbortController | null = null;
    let geoWatchId: number | null = null;

    const clearKeepalive = () => {
      if (keepaliveTimer !== null) {
        window.clearInterval(keepaliveTimer);
        keepaliveTimer = null;
      }
    };

    const clearReconnectTimer = () => {
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
    };

    const stopGeolocation = () => {
      if (geoWatchId !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
        navigator.geolocation.clearWatch(geoWatchId);
        geoWatchId = null;
      }
    };

    const closeSocketQuietly = () => {
      const ws = wsRef.current;
      wsRef.current = null;
      if (!ws) return;
      ws.onopen = null;
      ws.onmessage = null;
      ws.onerror = null;
      ws.onclose = null;
      if (ws.readyState === WebSocket.CONNECTING || ws.readyState === WebSocket.OPEN) {
        ws.close(1000, 'Client disconnected');
      }
    };

    const scheduleReconnect = () => {
      if (cancelled || terminated) return;
      clearReconnectTimer();
      const delayMs = computeBackoffDelayMs(reconnectAttempt);
      reconnectAttempt += 1;
      setConnectionState('reconnecting');
      reconnectTimer = window.setTimeout(() => {
        reconnectTimer = null;
        void connect();
      }, delayMs);
    };

    const startGeolocationIfHelper = () => {
      if (role !== 'helper' || geoWatchId !== null) return;
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setGeoError('Geolocation is not supported by this browser.');
        return;
      }
      geoWatchId = navigator.geolocation.watchPosition(
        (position) => {
          if (cancelled || terminated) return;
          const { latitude, longitude, heading, speed, accuracy } = position.coords;
          if (!isValidNavCoordinate(latitude, longitude)) {
            return;
          }

          const normalizedHeading = normalizeOptionalHeading(heading);
          const normalizedSpeed = normalizeOptionalNonNegative(speed);
          const normalizedAccuracy = normalizeOptionalNonNegative(accuracy);

          setGeoError(null);
          const now = Date.now();
          setLocation({
            latitude,
            longitude,
            heading: normalizedHeading,
            speed_mps: normalizedSpeed,
            updated_at: new Date(now).toISOString(),
          });
          setNowMs(now);

          const payload: PendingGpsPing = {
            latitude,
            longitude,
            heading: normalizedHeading,
            speed_mps: normalizedSpeed,
            accuracy_m: normalizedAccuracy,
          };

          const ws = wsRef.current;
          if (!ws || ws.readyState !== WebSocket.OPEN) {
            pendingGpsPingRef.current = payload;
            return;
          }

          if (now - lastGpsSentAtRef.current < HELPER_GPS_MIN_INTERVAL_MS) {
            return;
          }

          pendingGpsPingRef.current = null;
          lastGpsSentAtRef.current = now;
          ws.send(
            JSON.stringify({
              type: 'gps_ping',
              ...payload,
            })
          );
        },
        (err) => {
          if (cancelled || terminated) return;
          setGeoError(err.message || 'Unable to access device location.');
        },
        {
          enableHighAccuracy: true,
          maximumAge: 5_000,
          timeout: 15_000,
        }
      );
    };

    const connect = async () => {
      if (cancelled || terminated) return;
      clearKeepalive();
      closeSocketQuietly();

      setConnectionState(reconnectAttempt === 0 ? 'connecting' : 'reconnecting');

      const controller = new AbortController();
      activeAbortController = controller;

      let ticket: string;
      try {
        const res = await issueTrackingWsTicket(accessToken, controller.signal);
        if (cancelled || terminated) return;
        ticket = res.ticket;
      } catch (err) {
        if (cancelled || terminated || controller.signal.aborted) return;
        if (err instanceof ApiError && isTerminalTicketStatus(err.status)) {
          terminated = true;
          clearKeepalive();
          clearReconnectTimer();
          stopGeolocation();
          setLastError({ code: err.code, detail: err.message });
          setConnectionState('error');
          return;
        }
        scheduleReconnect();
        return;
      } finally {
        if (activeAbortController === controller) {
          activeAbortController = null;
        }
      }

      if (cancelled || terminated) return;

      const wsUrl = buildTrackingWsUrl(bookingId, ticket);
      let ws: WebSocket;
      try {
        ws = new WebSocket(wsUrl);
      } catch {
        if (cancelled || terminated) return;
        scheduleReconnect();
        return;
      }
      wsRef.current = ws;

      ws.onopen = () => {
        if (cancelled || terminated || wsRef.current !== ws) return;
        reconnectAttempt = 0;
        setConnectionState('connected');
        setLastError(null);

        const pendingPing = pendingGpsPingRef.current;
        if (pendingPing && ws.readyState === WebSocket.OPEN) {
          const now = Date.now();
          if (now - lastGpsSentAtRef.current >= HELPER_GPS_MIN_INTERVAL_MS) {
            pendingGpsPingRef.current = null;
            lastGpsSentAtRef.current = now;
            ws.send(
              JSON.stringify({
                type: 'gps_ping',
                ...pendingPing,
              })
            );
          }
        }

        clearKeepalive();
        keepaliveTimer = window.setInterval(() => {
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ type: 'ping' }));
          }
        }, WS_KEEPALIVE_INTERVAL_MS);
      };

      ws.onmessage = (event: MessageEvent) => {
        if (cancelled || terminated || wsRef.current !== ws) return;
        const frame = parseOutboundFrame(event.data);
        if (!frame) return;

        switch (frame.type) {
          case 'pong':
            break;
          case 'location_update': {
            if (frame.booking_id !== bookingId) break;
            if (!isValidNavCoordinate(frame.latitude, frame.longitude)) break;
            const now = Date.now();
            setLocation({
              latitude: frame.latitude,
              longitude: frame.longitude,
              heading: frame.heading ?? null,
              speed_mps: frame.speed_mps ?? null,
              updated_at: frame.updated_at,
            });
            setNowMs(now);
            break;
          }
          case 'route_update':
            if (frame.booking_id !== bookingId) break;
            setRoute({
              geometry: frame.geometry,
              distance_meters: frame.distance_meters,
              duration_seconds: frame.duration_seconds,
              is_fallback: frame.is_fallback,
              refreshed_at: frame.refreshed_at,
            });
            break;
          case 'tracking_ended':
            if (frame.booking_id !== bookingId) break;
            terminated = true;
            clearKeepalive();
            clearReconnectTimer();
            stopGeolocation();
            setEndedReason(frame.reason);
            setConnectionState('ended');
            break;
          case 'error':
            setLastError({ code: frame.code, detail: frame.detail });
            break;
        }
      };

      ws.onerror = () => {
        // Browsers always follow `onerror` with `onclose`; reconnect/error state is handled there.
      };

      ws.onclose = (event: CloseEvent) => {
        if (cancelled || wsRef.current !== ws) return;
        wsRef.current = null;
        clearKeepalive();

        if (terminated || event.code === 1000) {
          terminated = true;
          clearReconnectTimer();
          stopGeolocation();
          setConnectionState('ended');
          return;
        }

        if (is44xxCloseCode(event.code)) {
          terminated = true;
          clearReconnectTimer();
          stopGeolocation();
          setLastError({
            code: `WS_${event.code}`,
            detail: event.reason || 'Live tracking session closed.',
          });
          setConnectionState('error');
          return;
        }

        scheduleReconnect();
      };
    };

    lastGpsSentAtRef.current = 0;
    setEndedReason(null);
    setLastError(null);
    setGeoError(null);

    startGeolocationIfHelper();
    void connect();

    return () => {
      cancelled = true;
      terminated = true;
      if (activeAbortController) {
        activeAbortController.abort();
        activeAbortController = null;
      }
      clearKeepalive();
      clearReconnectTimer();
      stopGeolocation();
      closeSocketQuietly();
    };
  }, [isActive, bookingId, accessToken, role]);

  const { isStale: isLocationStale, ageSeconds: locationAgeSeconds } = computeLocationAge(
    location?.updated_at ?? null,
    nowMs
  );

  return {
    connectionState,
    location,
    route,
    isLocationStale,
    locationAgeSeconds,
    endedReason,
    lastError,
    geoError,
  };
}
