// Local, same-device notifications only — these fire while this app/tab is
// open (foreground or backgrounded), using the installed service worker so
// they show as a real OS notification rather than an in-page toast. This is
// NOT push: nothing arrives once the app/browser is fully closed, because
// that requires the backend to accept and deliver to a push subscription,
// which it doesn't support yet (see the backend request drafted alongside
// this feature).

export function notificationsSupported() {
  return typeof window !== 'undefined' && 'Notification' in window;
}

export function notificationPermission(): NotificationPermission {
  return notificationsSupported() ? Notification.permission : 'denied';
}

export async function requestNotificationPermission() {
  if (!notificationsSupported()) return 'denied' as NotificationPermission;
  if (Notification.permission !== 'default') return Notification.permission;
  return Notification.requestPermission();
}

export async function notify(title: string, options?: NotificationOptions) {
  if (!notificationsSupported() || Notification.permission !== 'granted') return;
  const opts: NotificationOptions = { icon: '/icons/icon-192.png', badge: '/icons/icon-192.png', ...options };
  try {
    if ('serviceWorker' in navigator) {
      const registration = await navigator.serviceWorker.ready;
      await registration.showNotification(title, opts);
      return;
    }
  } catch {
    // Fall through to the plain Notification constructor below.
  }
  try {
    new Notification(title, opts);
  } catch {
    // Some browsers (e.g. iOS Safari outside an installed PWA) don't
    // support this at all — silently do nothing rather than throw.
  }
}
