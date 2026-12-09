import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { Spinner } from '@/components/Spinner';
import { useAuth } from '@/context/AuthContext';
import { getNotificationPreferences, updateNotificationPreferences, ApiError, type PreferenceItem } from '@/lib/api';
import {
  notificationsSupported,
  notificationPermission,
  requestNotificationPermission,
} from '@/lib/notify';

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

// The real backend is a channel × event-type toggle matrix, not an activity
// feed — there's no endpoint that returns a list of past notifications, only
// which combinations are enabled for delivery.
export function Notifications() {
  const navigate = useNavigate();
  const { accessToken } = useAuth();
  const [preferences, setPreferences] = useState<PreferenceItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [devicePermission, setDevicePermission] = useState(notificationPermission());

  useEffect(() => {
    if (!accessToken) return;
    let cancelled = false;
    getNotificationPreferences(accessToken)
      .then((res) => {
        if (!cancelled) setPreferences(res.preferences);
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof ApiError ? err.message : 'Could not load your notification settings.');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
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

  async function enableDeviceNotifications() {
    const result = await requestNotificationPermission();
    setDevicePermission(result);
  }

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

  return (
    <div className="min-h-screen bg-surface">
      <header className="flex items-center gap-3 px-5 md:px-8 pt-5 pb-3 max-w-2xl mx-auto">
        <button
          onClick={() => navigate(-1)}
          aria-label="Back"
          className="w-11 h-11 rounded-full bg-panel border border-line flex items-center justify-center text-ink shrink-0"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>
        <h1 className="font-display font-semibold text-xl text-ink">Notifications</h1>
      </header>

      <div className="max-w-2xl mx-auto px-5 md:px-8 pb-10">
        {notificationsSupported() && (
          <div className="bg-panel border border-line rounded-card-lg p-4 mb-4">
            <div className="font-semibold text-ink text-sm">Notifications on this device</div>
            <div className="text-ink-soft text-sm mt-0.5">
              {devicePermission === 'granted'
                ? "You'll see alerts here while this app is open — new jobs, status updates and more."
                : devicePermission === 'denied'
                  ? 'Blocked in your browser settings. Enable notifications for this site to turn it back on.'
                  : 'Turn this on to get instant alerts on this device while the app is open.'}
            </div>
            {devicePermission === 'default' && (
              <button type="button" onClick={enableDeviceNotifications} className="btn btn-primary mt-3">
                Enable notifications
              </button>
            )}
          </div>
        )}

        {loading && (
          <div className="flex justify-center py-10">
            <Spinner className="w-6 h-6 text-ink-faint" />
          </div>
        )}

        {error && <p className="text-red-600 text-sm mb-4">{error}</p>}

        {!loading && groups.length === 0 && !error && (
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
      </div>
    </div>
  );
}
