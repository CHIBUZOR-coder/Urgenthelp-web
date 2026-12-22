/* eslint-disable no-undef */
importScripts('https://www.gstatic.com/firebasejs/13.5.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/13.5.1/firebase-messaging-compat.js');

// The app always registers this worker with its real Firebase config passed
// as query params (see src/lib/firebase.ts buildServiceWorkerUrl) — if
// they're missing, there's no configured Firebase project to initialize
// against, so background push is skipped entirely rather than falling back
// to some other project's credentials.
function getFirebaseConfigFromUrl() {
  try {
    const params = new URL(self.location.href).searchParams;
    const apiKey = params.get('apiKey');
    const projectId = params.get('projectId');
    const messagingSenderId = params.get('messagingSenderId');
    const appId = params.get('appId');
    if (apiKey && projectId && messagingSenderId && appId) {
      return {
        apiKey,
        authDomain: params.get('authDomain') || undefined,
        projectId,
        storageBucket: params.get('storageBucket') || undefined,
        messagingSenderId,
        appId,
      };
    }
  } catch {
    // Fall through to null below.
  }
  return null;
}

function resolveNotificationTargetUrl(data) {
  const event = data && data.event;
  const bookingId = data && data.booking_id;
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

const firebaseConfig = getFirebaseConfigFromUrl();

if (firebaseConfig) {
  firebase.initializeApp(firebaseConfig);
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage((payload) => {
    const data = payload.data || {};
    const title = (payload.notification && payload.notification.title) || data.title || 'Urgent Help';
    const body = (payload.notification && payload.notification.body) || data.body || '';

    self.registration.showNotification(title, {
      body,
      icon: '/icons/icon-192.png',
      badge: '/icons/icon-192.png',
      data: {
        ...data,
        url: resolveNotificationTargetUrl(data),
      },
    });
  });
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const data = (event.notification && event.notification.data) || {};
  const targetPath = data.url || resolveNotificationTargetUrl(data);
  const targetUrl = new URL(targetPath, self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          if ('navigate' in client) {
            client.navigate(targetUrl);
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
