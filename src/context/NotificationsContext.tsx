import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { Bell, X } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
  buildNotificationStreamUrl,
  issueNotificationStreamTicket,
  listNotifications,
  markAllNotificationsRead,
  markNotificationRead,
  registerFcmToken,
  type NotificationItem,
} from '@/lib/api';
import {
  getNotificationPermission,
  getStoredFcmToken,
  isPushSupported,
  registerServiceWorkerAndGetFcmToken,
  resolveNotificationRoute,
  subscribeForegroundMessages,
} from '@/lib/firebase';

export interface NotificationToast {
  id: string;
  title: string;
  body: string;
  route: string;
}

interface NotificationsContextValue {
  items: NotificationItem[];
  latestNotification: NotificationItem | null;
  unreadCount: number;
  loading: boolean;
  pushSupported: boolean;
  pushPermission: NotificationPermission | 'unsupported';
  pushRegistered: boolean;
  pushEnabling: boolean;
  pushError: string | null;
  toast: NotificationToast | null;
  enablePushNotifications: () => Promise<boolean>;
  refreshNotifications: () => Promise<void>;
  markAsRead: (notificationId: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  dismissToast: () => void;
}

const NotificationsContext = createContext<NotificationsContextValue | null>(null);

const TOAST_AUTO_HIDE_MS = 6000;
const SSE_INITIAL_RETRY_MS = 2000;
const SSE_MAX_RETRY_MS = 30000;

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { accessToken } = useAuth();
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [latestNotification, setLatestNotification] = useState<NotificationItem | null>(null);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [pushSupported, setPushSupported] = useState(false);
  const [pushPermission, setPushPermission] = useState<NotificationPermission | 'unsupported'>(
    getNotificationPermission
  );
  const [pushRegistered, setPushRegistered] = useState(() => Boolean(getStoredFcmToken()));
  const [pushEnabling, setPushEnabling] = useState(false);
  const [pushError, setPushError] = useState<string | null>(null);
  const [toast, setToast] = useState<NotificationToast | null>(null);

  const lastToastFingerprintRef = useRef<{ key: string; at: number } | null>(null);
  const toastTimerRef = useRef<number | null>(null);

  const dismissToast = useCallback(() => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
      toastTimerRef.current = null;
    }
    setToast(null);
  }, []);

  const showToast = useCallback((next: NotificationToast) => {
    const now = Date.now();
    const fingerprint = `${next.title}::${next.body}`;
    if (
      lastToastFingerprintRef.current &&
      lastToastFingerprintRef.current.key === fingerprint &&
      now - lastToastFingerprintRef.current.at < 3000
    ) {
      return;
    }
    lastToastFingerprintRef.current = { key: fingerprint, at: now };

    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToast(next);
    toastTimerRef.current = window.setTimeout(() => {
      setToast(null);
      toastTimerRef.current = null;
    }, TOAST_AUTO_HIDE_MS);
  }, []);

  // Probe browser Web Push support once on mount.
  useEffect(() => {
    let active = true;
    isPushSupported().then((supported) => {
      if (!active) return;
      setPushSupported(supported);
      setPushPermission(getNotificationPermission());
    });
    return () => {
      active = false;
    };
  }, []);

  const syncFcmToken = useCallback(
    async (tokenForAuth: string, requestPermission: boolean): Promise<boolean> => {
      setPushError(null);
      try {
        const fcmToken = await registerServiceWorkerAndGetFcmToken({ requestPermission });
        setPushPermission(getNotificationPermission());
        if (!fcmToken) {
          setPushRegistered(false);
          return false;
        }
        await registerFcmToken(fcmToken, tokenForAuth, 'web');
        setPushRegistered(true);
        return true;
      } catch (err) {
        setPushPermission(getNotificationPermission());
        setPushRegistered(false);
        if (requestPermission) {
          setPushError(
            err instanceof Error
              ? err.message
              : 'Could not enable push notifications on this browser.'
          );
        }
        return false;
      }
    },
    []
  );

  const enablePushNotifications = useCallback(async (): Promise<boolean> => {
    if (!accessToken) return false;
    setPushEnabling(true);
    try {
      return await syncFcmToken(accessToken, true);
    } finally {
      setPushEnabling(false);
    }
  }, [accessToken, syncFcmToken]);

  const refreshNotifications = useCallback(async () => {
    if (!accessToken) return;
    setLoading(true);
    try {
      const res = await listNotifications(accessToken, { page: 1, page_size: 20 });
      setItems(res.items);
      setUnreadCount(res.unread_count);
    } catch {
      // Non-fatal: keep last known list.
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  const markAsRead = useCallback(
    async (notificationId: string) => {
      if (!accessToken) return;
      const target = items.find((n) => n.id === notificationId);
      const wasUnread = Boolean(target && !target.read_at);

      if (wasUnread) {
        const nowIso = new Date().toISOString();
        setItems((prev) =>
          prev.map((n) => (n.id === notificationId ? { ...n, read_at: nowIso } : n))
        );
        setUnreadCount((c) => Math.max(0, c - 1));
      }

      try {
        const updated = await markNotificationRead(notificationId, accessToken);
        setItems((prev) => prev.map((n) => (n.id === notificationId ? updated : n)));
      } catch {
        // Re-sync from server if optimistic update failed.
        void refreshNotifications();
      }
    },
    [accessToken, items, refreshNotifications]
  );

  const markAllAsRead = useCallback(async () => {
    if (!accessToken) return;
    const nowIso = new Date().toISOString();
    setItems((prev) => prev.map((n) => (n.read_at ? n : { ...n, read_at: nowIso })));
    setUnreadCount(0);
    try {
      await markAllNotificationsRead(accessToken);
    } catch {
      void refreshNotifications();
    }
  }, [accessToken, refreshNotifications]);

  // 1. Load initial inbox + silently register FCM token if browser permission is already granted.
  useEffect(() => {
    if (!accessToken) {
      setItems([]);
      setUnreadCount(0);
      setPushRegistered(false);
      dismissToast();
      return;
    }

    void refreshNotifications();

    if (getNotificationPermission() === 'granted') {
      void syncFcmToken(accessToken, false);
    }
  }, [accessToken, dismissToast, refreshNotifications, syncFcmToken]);

  // 2. Live SSE subscription via single-use short-lived ticket.
  useEffect(() => {
    if (!accessToken || typeof EventSource === 'undefined') return;

    let cancelled = false;
    let source: EventSource | null = null;
    let retryTimer: number | null = null;
    let retryMs = SSE_INITIAL_RETRY_MS;

    const connect = async () => {
      try {
        const { ticket } = await issueNotificationStreamTicket(accessToken);
        if (cancelled) return;

        const url = buildNotificationStreamUrl(ticket);
        source = new EventSource(url);

        source.addEventListener('open', () => {
          retryMs = SSE_INITIAL_RETRY_MS;
        });

        source.addEventListener('notification', (event) => {
          if (cancelled || !(event instanceof MessageEvent)) return;
          try {
            const incoming = JSON.parse(String(event.data)) as NotificationItem;
            setLatestNotification(incoming);
            setItems((prev) => {
              if (prev.some((existing) => existing.id === incoming.id)) return prev;
              return [incoming, ...prev];
            });
            if (!incoming.read_at) {
              setUnreadCount((c) => c + 1);
            }
            showToast({
              id: incoming.id,
              title: incoming.title,
              body: incoming.body,
              route: resolveNotificationRoute(incoming.event_type, incoming.data),
            });
          } catch {
            // Ignore malformed SSE payload.
          }
        });

        source.onerror = () => {
          source?.close();
          source = null;
          if (cancelled) return;
          retryTimer = window.setTimeout(() => {
            retryMs = Math.min(retryMs * 2, SSE_MAX_RETRY_MS);
            void connect();
          }, retryMs);
        };
      } catch {
        if (cancelled) return;
        retryTimer = window.setTimeout(() => {
          retryMs = Math.min(retryMs * 2, SSE_MAX_RETRY_MS);
          void connect();
        }, retryMs);
      }
    };

    void connect();

    return () => {
      cancelled = true;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      source?.close();
    };
  }, [accessToken, showToast]);

  // 3. Foreground FCM listener (backup when tab is open and SSE is reconnecting).
  useEffect(() => {
    if (!accessToken) return;

    let cancelled = false;
    let unsubscribe: (() => void) | null = null;

    subscribeForegroundMessages((msg) => {
      if (cancelled) return;
      showToast({
        id: `fcm-${Date.now()}`,
        title: msg.title,
        body: msg.body,
        route: resolveNotificationRoute(msg.data.event, msg.data),
      });
      void refreshNotifications();
    })
      .then((unsub) => {
        if (cancelled) {
          unsub?.();
        } else {
          unsubscribe = unsub;
        }
      })
      .catch(() => {
        // Ignore foreground subscription failures on unsupported browsers.
      });

    return () => {
      cancelled = true;
      unsubscribe?.();
    };
  }, [accessToken, refreshNotifications, showToast]);

  const value: NotificationsContextValue = {
    items,
    latestNotification,
    unreadCount,
    loading,
    pushSupported,
    pushPermission,
    pushRegistered,
    pushEnabling,
    pushError,
    toast,
    enablePushNotifications,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
    dismissToast,
  };

  return (
    <NotificationsContext.Provider value={value}>
      {children}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-4 right-4 left-4 sm:left-auto sm:w-96 z-50 bg-panel border border-line shadow-lg rounded-card-lg p-3.5 flex items-start gap-3"
        >
          <div className="w-9 h-9 rounded-full bg-brand/10 text-brand flex items-center justify-center shrink-0 mt-0.5">
            <Bell className="w-4 h-4" />
          </div>
          <button
            type="button"
            onClick={() => {
              const target = toast.route;
              dismissToast();
              if (typeof window !== 'undefined') window.location.assign(target);
            }}
            className="flex-1 text-left min-w-0"
          >
            <div className="font-semibold text-sm text-ink truncate">{toast.title}</div>
            {toast.body && <p className="text-xs text-ink-soft mt-0.5 line-clamp-2">{toast.body}</p>}
          </button>
          <button
            type="button"
            onClick={dismissToast}
            aria-label="Dismiss notification"
            className="text-ink-faint hover:text-ink p-1 shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </NotificationsContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationsContext);
  if (!ctx) throw new Error('useNotifications must be used within NotificationsProvider');
  return ctx;
}

export function useLatestNotification(): NotificationItem | null {
  const ctx = useContext(NotificationsContext);
  return ctx?.latestNotification ?? null;
}
