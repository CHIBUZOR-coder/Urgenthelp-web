import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Bell, BellOff, CheckCheck, ChevronLeft } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { useNotifications } from '@/context/NotificationsContext';
import {
  getNotificationPreferences,
  updateNotificationPreferences,
  ApiError,
  type PreferenceItem,
} from '@/lib/api';
import { isIosSafariWithoutPwa, resolveNotificationRoute } from '@/lib/firebase';

// Real event_type values are dot-separated ("booking.matched"), channels are
// plain words ("sms") — handle both without assuming which one we're given.
function humanize(key: string) {
  const spaced = key.replace(/[._]/g, ' ');
  if (spaced.toLowerCase() === 'sms') return 'SMS';
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

function keyOf(p: Pick<PreferenceItem, 'channel' | 'event_type'>) {
  return `${p.channel}::${p.event_type}`;
}

function formatRelativeTime(iso: string): string {
  const diffMs = Date.now() - new Date(iso).getTime();
  const minutes = Math.max(0, Math.floor(diffMs / 60000));
  if (minutes < 1) return 'Just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function Notifications() {
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const {
    items: inboxItems,
    unreadCount,
    loading: inboxLoading,
    pushSupported,
    pushPermission,
    pushRegistered,
    pushEnabling,
    pushError,
    enablePushNotifications,
    refreshNotifications,
    markAsRead,
    markAllAsRead,
  } = useNotifications();

  const [tab, setTab] = useState<'inbox' | 'preferences'>('inbox');
  const [preferences, setPreferences] = useState<PreferenceItem[]>([]);
  const [prefsLoading, setPrefsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!accessToken) return;
    void refreshNotifications();
  }, [accessToken, refreshNotifications]);

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    getNotificationPreferences(accessToken)
      .then((res) => {
        if (!cancelled) setPreferences(res.preferences);
      })
      .catch((err) => {
        if (!cancelled) {
          setError(err instanceof ApiError ? err.message : 'Could not load your notification settings.');
        }
      })
      .finally(() => {
        if (!cancelled) setPrefsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [accessToken]);

  const groups = useMemo(() => {
    const byEvent = new Map<string, PreferenceItem[]>();
    for (const p of preferences) {
      const list = byEvent.get(p.event_type) ?? [];
      list.push(p);
      byEvent.set(p.event_type, list);
    }
    return Array.from(byEvent.entries());
  }, [preferences]);

  async function toggle(item: PreferenceItem) {
    if (!accessToken) return;
    const nextEnabled = !item.enabled;
    const k = keyOf(item);
    setSavingKey(k);
    setError(null);
    setPreferences((current) =>
      current.map((p) => (keyOf(p) === k ? { ...p, enabled: nextEnabled } : p))
    );
    try {
      await updateNotificationPreferences([{ ...item, enabled: nextEnabled }], accessToken);
    } catch (err) {
      // Revert on failure — the toggle shouldn't look saved if it wasn't.
      setPreferences((current) => current.map((p) => (keyOf(p) === k ? { ...p, enabled: !nextEnabled } : p)));
      setError(err instanceof ApiError ? err.message : 'Could not save that change. Please try again.');
    } finally {
      setSavingKey(null);
    }
  }

  const iosNeedsInstall = isIosSafariWithoutPwa();

  return (
    <div className="min-h-screen bg-surface">
      <header className="flex items-center justify-between gap-3 px-5 md:px-8 pt-5 pb-3 max-w-2xl mx-auto">
        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(-1)}
            aria-label="Back"
            className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink shrink-0"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <h1 className="font-display font-semibold text-xl text-ink">Notifications</h1>
            {unreadCount > 0 && <p className="text-xs text-ink-soft">{unreadCount} unread</p>}
          </div>
        </div>

        {tab === 'inbox' && unreadCount > 0 && (
          <button
            type="button"
            onClick={() => void markAllAsRead()}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-brand hover:underline"
          >
            <CheckCheck className="w-4 h-4" />
            Mark all read
          </button>
        )}
      </header>

      <div className="max-w-2xl mx-auto px-5 md:px-8 pb-10">
        {/* Browser push opt-in / status card */}
        <div className="bg-panel border border-line rounded-card-lg p-4 mb-4 flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-9 h-9 rounded-full bg-surface border border-line flex items-center justify-center shrink-0 text-ink">
              {pushPermission === 'denied' ? (
                <BellOff className="w-4 h-4 text-ink-faint" />
              ) : (
                <Bell className="w-4 h-4 text-brand" />
              )}
            </div>
            <div>
              <div className="font-semibold text-sm text-ink">Push notifications</div>
              {iosNeedsInstall ? (
                <p className="text-xs text-ink-soft mt-0.5">
                  On iPhone/iPad, tap Share → Add to Home Screen, then open Urgent Help from your
                  Home Screen to enable push alerts.
                </p>
              ) : pushPermission === 'denied' ? (
                <p className="text-xs text-ink-soft mt-0.5">
                  Blocked in your browser settings. Allow notifications for this site to receive
                  instant booking alerts.
                </p>
              ) : pushRegistered && pushPermission === 'granted' ? (
                <p className="text-xs text-ink-soft mt-0.5">
                  Enabled on this device for booking updates, counter-offers, and messages.
                </p>
              ) : !pushSupported ? (
                <p className="text-xs text-ink-soft mt-0.5">
                  Browser push is unavailable here. Live in-app updates still arrive while open.
                </p>
              ) : (
                <p className="text-xs text-ink-soft mt-0.5">
                  Get instant alerts when helpers accept jobs, counter offers, or send messages.
                </p>
              )}
              {pushError && <p className="text-xs text-red-600 mt-1">{pushError}</p>}
            </div>
          </div>

          {pushSupported && !iosNeedsInstall && pushPermission !== 'denied' && !pushRegistered && (
            <button
              type="button"
              disabled={pushEnabling}
              onClick={() => void enablePushNotifications()}
              className="px-3.5 py-2 rounded-full bg-brand text-white text-xs font-semibold shrink-0 disabled:opacity-60"
            >
              {pushEnabling ? 'Enabling...' : 'Enable'}
            </button>
          )}
        </div>

        {/* Tabs — same segmented-pill pattern as Bookings.tsx's Upcoming/Past
            and the Customer/Helper role toggle, not a one-off solid style. */}
        <div className="flex p-1 bg-panel-2 rounded-pill mb-4 max-w-xs">
          <button
            type="button"
            onClick={() => setTab('inbox')}
            className={`flex-1 h-10 rounded-pill text-sm font-bold transition ${
              tab === 'inbox' ? 'bg-panel text-ink' : 'text-ink-soft'
            }`}
          >
            Inbox {unreadCount > 0 ? `(${unreadCount})` : ''}
          </button>
          <button
            type="button"
            onClick={() => setTab('preferences')}
            className={`flex-1 h-10 rounded-pill text-sm font-bold transition ${
              tab === 'preferences' ? 'bg-panel text-ink' : 'text-ink-soft'
            }`}
          >
            Preferences
          </button>
        </div>

        {tab === 'inbox' ? (
          <>
            {inboxLoading && inboxItems.length === 0 && (
              <div className="flex justify-center py-10">
                <Spinner className="w-6 h-6 text-ink-faint" />
              </div>
            )}

            {!inboxLoading && inboxItems.length === 0 && (
              <p className="text-ink-soft text-sm mt-6">You have no notifications yet.</p>
            )}

            <div className="flex flex-col gap-2.5">
              {inboxItems.map((item) => {
                const isUnread = !item.read_at;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      if (isUnread) void markAsRead(item.id);
                      const route = resolveNotificationRoute(item.event_type, item.data);
                      if (route !== '/notifications') navigate(route);
                    }}
                    className={`w-full text-left bg-panel border rounded-card-lg p-4 transition flex items-start gap-3 ${
                      isUnread ? 'border-brand/40' : 'border-line'
                    }`}
                  >
                    <span
                      className={`w-2.5 h-2.5 rounded-full mt-1.5 shrink-0 ${
                        isUnread ? 'bg-brand' : 'bg-transparent'
                      }`}
                    />
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-sm text-ink truncate">{item.title}</span>
                        <span className="text-xs text-ink-faint shrink-0">
                          {formatRelativeTime(item.created_at)}
                        </span>
                      </div>
                      <p className="text-sm text-ink-soft mt-0.5">{item.body}</p>
                    </div>
                  </button>
                );
              })}
            </div>
          </>
        ) : (
          <>
            {prefsLoading && (
              <div className="flex justify-center py-10">
                <Spinner className="w-6 h-6 text-ink-faint" />
              </div>
            )}

            {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

            {!prefsLoading && groups.length === 0 && !error && (
              <p className="text-ink-soft text-sm mt-6">No notification settings are available yet.</p>
            )}

            <div className="flex flex-col gap-4">
              {groups.map(([eventType, items]) => (
                <div key={eventType} className="bg-panel border border-line rounded-card-lg p-4">
                  <div className="font-semibold text-ink text-sm mb-2">{humanize(eventType)}</div>
                  <div className="flex flex-col divide-y divide-line">
                    {items.map((item) => {
                      const k = keyOf(item);
                      return (
                        <div key={k} className="flex items-center justify-between py-2.5">
                          <span className="text-ink-soft text-sm">{humanize(item.channel)}</span>
                          <button
                            type="button"
                            disabled={savingKey === k}
                            onClick={() => toggle(item)}
                            aria-label={`${humanize(item.channel)} for ${humanize(eventType)}`}
                            className={`w-[52px] h-8 rounded-full flex items-center px-[3px] shrink-0 transition disabled:opacity-60 ${
                              item.enabled ? 'bg-brand justify-end' : 'bg-line justify-start'
                            }`}
                          >
                            <span className="w-[26px] h-[26px] rounded-full bg-white" />
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
