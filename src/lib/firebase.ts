import { getApps, initializeApp, type FirebaseApp, type FirebaseOptions } from 'firebase/app';
import {
  getMessaging,
  getToken,
  isSupported as isMessagingSupported,
  onMessage,
  type MessagePayload,
  type Messaging,
} from 'firebase/messaging';

export const FCM_TOKEN_STORAGE_KEY = 'urgenthelp.fcmToken';

// A scope distinct from the app's own PWA caching service worker (which
// registers at '/' via vite-plugin-pwa) — registering this one at '/' too
// would make the browser treat it as a replacement registration for that
// scope and silently drop the app's offline/update caching behavior.
const FCM_SW_SCOPE = '/firebase-cloud-messaging-push-scope';

export interface ForegroundPushMessage {
  title: string;
  body: string;
  data: Record<string, string>;
}

const firebaseConfig: FirebaseOptions = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const vapidKey = import.meta.env.VITE_FIREBASE_VAPID_KEY;

let cachedApp: FirebaseApp | null = null;
let cachedMessaging: Messaging | null = null;

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.apiKey &&
      firebaseConfig.projectId &&
      firebaseConfig.messagingSenderId &&
      firebaseConfig.appId &&
      vapidKey
  );
}

export function getStoredFcmToken(): string | null {
  try {
    return localStorage.getItem(FCM_TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function saveStoredFcmToken(token: string): void {
  try {
    localStorage.setItem(FCM_TOKEN_STORAGE_KEY, token);
  } catch {
    // Ignore storage quota / private-browsing errors.
  }
}

export function clearStoredFcmToken(): void {
  try {
    localStorage.removeItem(FCM_TOKEN_STORAGE_KEY);
  } catch {
    // Ignore storage errors.
  }
}

export function getNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export function isIosSafariWithoutPwa(): boolean {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  const ua = navigator.userAgent || '';
  const isIos = /iPad|iPhone|iPod/.test(ua);
  const isStandalone =
    window.matchMedia?.('(display-mode: standalone)').matches ||
    Boolean((navigator as Navigator & { standalone?: boolean }).standalone);
  return isIos && !isStandalone;
}

export async function isPushSupported(): Promise<boolean> {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return false;
  if (!isFirebaseConfigured()) return false;
  if (!('Notification' in window) || !('serviceWorker' in navigator)) return false;
  try {
    return await isMessagingSupported();
  } catch {
    return false;
  }
}

async function getFirebaseMessagingInstance(): Promise<Messaging | null> {
  if (cachedMessaging) return cachedMessaging;
  if (!(await isPushSupported())) return null;

  const existing = getApps();
  cachedApp = existing.length > 0 ? existing[0] : initializeApp(firebaseConfig);
  cachedMessaging = getMessaging(cachedApp);
  return cachedMessaging;
}

function buildServiceWorkerUrl(): string {
  const params = new URLSearchParams();
  if (firebaseConfig.apiKey) params.set('apiKey', firebaseConfig.apiKey);
  if (firebaseConfig.authDomain) params.set('authDomain', firebaseConfig.authDomain);
  if (firebaseConfig.projectId) params.set('projectId', firebaseConfig.projectId);
  if (firebaseConfig.storageBucket) params.set('storageBucket', firebaseConfig.storageBucket);
  if (firebaseConfig.messagingSenderId) params.set('messagingSenderId', firebaseConfig.messagingSenderId);
  if (firebaseConfig.appId) params.set('appId', firebaseConfig.appId);
  return `/firebase-messaging-sw.js?${params.toString()}`;
}

export async function registerServiceWorkerAndGetFcmToken(
  options: { requestPermission?: boolean } = {}
): Promise<string | null> {
  const { requestPermission = false } = options;
  const messaging = await getFirebaseMessagingInstance();
  if (!messaging || !vapidKey) return null;

  let permission = getNotificationPermission();
  if (permission === 'unsupported' || permission === 'denied') return null;

  if (permission === 'default') {
    if (!requestPermission) return null;
    permission = await Notification.requestPermission();
  }
  if (permission !== 'granted') return null;

  const registration = await navigator.serviceWorker.register(buildServiceWorkerUrl(), {
    scope: FCM_SW_SCOPE,
  });
  await navigator.serviceWorker.ready;

  const token = await getToken(messaging, {
    vapidKey,
    serviceWorkerRegistration: registration,
  });

  if (!token) return null;
  saveStoredFcmToken(token);
  return token;
}

export async function subscribeForegroundMessages(
  handler: (message: ForegroundPushMessage) => void
): Promise<(() => void) | null> {
  const messaging = await getFirebaseMessagingInstance();
  if (!messaging) return null;

  return onMessage(messaging, (payload: MessagePayload) => {
    const data = payload.data ?? {};
    const title = payload.notification?.title ?? data.title ?? 'Urgent Help';
    const body = payload.notification?.body ?? data.body ?? '';
    if (!body && !title) return;
    handler({ title, body, data });
  });
}

export function resolveNotificationRoute(eventType: string | undefined, data?: Record<string, string> | null): string {
  const event = eventType || data?.event;
  const bookingId = data?.booking_id;

  if (event === 'message.received') {
    return bookingId ? `/chat/${bookingId}` : '/messages';
  }
  if (event === 'booking.offer') {
    return bookingId ? `/helper/job-request/${bookingId}` : '/helper/home';
  }
  if (event === 'booking.counter_offer') {
    return '/request/offers';
  }
  if (event === 'booking.completed') {
    return '/request/rate';
  }
  if (event === 'booking.accepted' || event === 'booking.matched' || event === 'payment.received') {
    return '/bookings';
  }
  if (event === 'review.received') {
    return '/helper/home';
  }
  return '/notifications';
}
