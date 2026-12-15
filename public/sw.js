// public/sw.js - Vincollins Academic Portal Service Worker v13
const CACHE_NAME = 'vincollins-sw-v13';
const LIVE_PRODUCTION_URL = 'https://vincollins-portal.vercel.app';

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys.map((key) => {
          if (key !== CACHE_NAME) return caches.delete(key);
        })
      )
    ).then(() => self.clients.claim())
  );
});

// Do not intercept Supabase or API fetches to prevent 503 gateway drops
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api/') || url.hostname.includes('supabase.co')) {
    return;
  }
});

// Listen for Web Push from Google FCM, Apple APNs, or Mozilla
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { title: 'Vincollins College', body: event.data.text() };
    }
  }

  const title = data.title || 'Vincollins College Alert';
  const body = data.body || data.message || 'New coursework published.';
  
  const origin = self.location.origin || LIVE_PRODUCTION_URL;
  const targetUrl = data.url ? new URL(data.url, origin).href : `${origin}/student/assignments`;
  const tag = data.tag || `academic-alert-${Date.now()}`;

  const notificationOptions = {
    body,
    icon: `${origin}/favicon.ico`,
    badge: `${origin}/favicon.ico`,
    tag,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [250, 100, 250, 100, 400],
    data: { url: targetUrl },
  };

  const notificationPromise = self.registration.showNotification(title, notificationOptions);

  // Increment App Badge count if supported
  if ('setAppBadge' in self.navigator) {
    self.registration.getNotifications().then((notes) => {
      self.navigator.setAppBadge(notes.length + 1).catch(() => {});
    });
  }

  // Notify any active browser tabs to play the Web Audio chime
  const messagePromise = self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    for (const client of clients) {
      client.postMessage({
        type: 'PLAY_CHIME_ALERT',
        title,
        body,
        url: targetUrl,
      });
    }
  });

  event.waitUntil(Promise.all([notificationPromise, messagePromise]));
});

// Handle clicking on the banner on Windows, Mac, Android, and iOS
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if ('clearAppBadge' in self.navigator) {
    self.navigator.clearAppBadge().catch(() => {});
  }

  const targetUrl = event.notification.data?.url || `${self.location.origin || LIVE_PRODUCTION_URL}/student/assignments`;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes('/student/assignments') && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});