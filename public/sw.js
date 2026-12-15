// public/sw.js — Vincollins PWA Service Worker (Cross-Platform Push & Badging)

const CACHE_VERSION = 'v7';
const STATIC_CACHE = `vincollins-static-${CACHE_VERSION}`;
const DYNAMIC_CACHE = `vincollins-dynamic-${CACHE_VERSION}`;
const IMAGE_CACHE = `vincollins-images-${CACHE_VERSION}`;

const STATIC_ASSETS = [
  '/manifest.json',
  '/favicon.ico',
  '/offline.html',
];

const NETWORK_ONLY_PATTERNS = [
  /\/api\//,
  /supabase\.co/,
  /\/_next\/webpack-hmr/,
  /\/auth\//,
];

const STALE_WHILE_REVALIDATE_PATTERNS = [
  /\/_next\/static\//,
  /\/images\//,
  /\.(?:png|jpg|jpeg|svg|gif|webp|ico)$/,
  /\.(?:woff|woff2|ttf|eot)$/,
];

// ── Install ───────────────────────────────────────────────────────────────────
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) =>
      cache.addAll(STATIC_ASSETS).catch((err) => {
        console.warn('[SW] Failed to cache static assets:', err);
      })
    )
  );
  self.skipWaiting();
});

// ── Activate ──────────────────────────────────────────────────────────────────
self.addEventListener('activate', (event) => {
  event.waitUntil(
    Promise.all([
      caches.keys().then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith('vincollins-') &&
                ![STATIC_CACHE, DYNAMIC_CACHE, IMAGE_CACHE].includes(key)
            )
            .map((key) => caches.delete(key))
        )
      ),
      self.clients.claim(),
    ])
  );
});

// ── Fetch ─────────────────────────────────────────────────────────────────────
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  if (request.method !== 'GET') return;
  if (!url.protocol.startsWith('http')) return;

  if (url.pathname === '/' && url.searchParams.get('launch') === 'app') {
    event.respondWith(
      fetch(request).catch(() =>
        caches.match('/').then(
          (cached) =>
            cached ??
            new Response('Offline', {
              status: 503,
              headers: { 'Content-Type': 'text/plain' },
            })
        )
      )
    );
    return;
  }

  if (NETWORK_ONLY_PATTERNS.some((pattern) => pattern.test(request.url))) {
    return;
  }

  if (STALE_WHILE_REVALIDATE_PATTERNS.some((p) => p.test(request.url))) {
    event.respondWith(staleWhileRevalidate(request, IMAGE_CACHE));
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(networkFirstWithOfflineFallback(request));
    return;
  }

  event.respondWith(networkFirst(request, DYNAMIC_CACHE));
});

// ── Strategies ────────────────────────────────────────────────────────────────
async function networkFirst(request, cacheName) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(cacheName);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    return cached ?? new Response('Offline', { status: 503 });
  }
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);

  const fetchPromise = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached);

  return cached ?? fetchPromise;
}

async function networkFirstWithOfflineFallback(request) {
  try {
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(DYNAMIC_CACHE);
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const cached = await caches.match(request);
    if (cached) return cached;

    const offline = await caches.match('/offline.html');
    if (offline) return offline;

    return new Response(
      `<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Offline — Vincollins College</title>
    <style>
      body {
        font-family: system-ui, sans-serif;
        display: flex; align-items: center; justify-content: center;
        min-height: 100vh; background: #060D1F; color: white;
      }
      .box { text-align: center; padding: 2rem; max-width: 360px; }
      button {
        background: white; color: #0A2472; border: none;
        padding: 0.75rem 2rem; border-radius: 9999px;
        font-size: 1rem; font-weight: 600; cursor: pointer;
      }
    </style>
  </head>
  <body>
    <div class="box">
      <h1>No Connection</h1>
      <p>Please check your internet connection and try again.</p>
      <button onclick="window.location.reload()">Try Again</button>
    </div>
  </body>
</html>`,
      { status: 200, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
    );
  }
}

// ── PUSH NOTIFICATIONS ────────────────────────────────────────────────────────
self.addEventListener('push', (event) => {
  let payload = {
    title: 'Vincollins College',
    body: 'You have a new update.',
    url: '/student/assignments',
    tag: `vincollins-alert-${Date.now()}`,
    icon: '/favicon.ico',
    badge: '/favicon.ico',
    badgeCount: 1,
  };

  if (event.data) {
    try {
      payload = { ...payload, ...event.data.json() };
    } catch {
      payload.body = event.data.text();
    }
  }

  const destinationUrl = payload.url || (payload.data && payload.data.url) || '/student/assignments';

  const options = {
    body: payload.body,
    icon: payload.icon || '/favicon.ico',
    badge: payload.badge || '/favicon.ico',
    vibrate: [200, 100, 200, 100, 200],
    tag: payload.tag || `vincollins-notif-${Date.now()}`,
    renotify: true,
    requireInteraction: true,
    silent: false,
    data: {
      url: destinationUrl,
      timestamp: Date.now(),
    },
    actions: [
      { action: 'open', title: 'Open Portal' },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  };

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, options),
      'setAppBadge' in navigator
        ? navigator.setAppBadge(payload.badgeCount ?? 1).catch(() => {})
        : Promise.resolve(),
    ])
  );
});

// ── NOTIFICATION CLICK ────────────────────────────────────────────────────────
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  if (event.action === 'dismiss') return;

  const targetUrl = event.notification.data?.url || '/student/assignments';

  event.waitUntil(
    (async () => {
      if ('clearAppBadge' in navigator) {
        navigator.clearAppBadge().catch(() => {});
      }

      const windowClients = await clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of windowClients) {
        if ('focus' in client) {
          await client.focus();
          if ('navigate' in client) {
            return client.navigate(targetUrl);
          }
        }
      }

      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })()
  );
});

// ── PUSH SUBSCRIPTION CHANGE ──────────────────────────────────────────────────
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    self.registration.pushManager
      .subscribe(event.oldSubscription?.options || { userVisibleOnly: true })
      .then((subscription) => {
        return fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscription }),
        });
      })
      .catch((err) => console.error('[SW] Subscription refresh failed:', err))
  );
});

// ── MESSAGES ──────────────────────────────────────────────────────────────────
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }

  if (event.data?.type === 'CLEAR_BADGE') {
    if ('clearAppBadge' in navigator) {
      navigator.clearAppBadge().catch(() => {});
    }
  }

  if (event.data?.type === 'SHOW_TEST_NOTIFICATION') {
    const title = event.data.title || '🎓 Vincollins College';
    const body =
      event.data.body ||
      'Notifications are active! You will get pop alerts for assignments, exams, and report cards.';

    self.registration.showNotification(title, {
      body,
      icon: '/favicon.ico',
      badge: '/favicon.ico',
      vibrate: [200, 100, 200],
      tag: `vincollins-test-${Date.now()}`,
      renotify: true,
      requireInteraction: true,
      silent: false,
      data: { url: '/student/assignments' },
    });

    if ('setAppBadge' in navigator) {
      navigator.setAppBadge(1).catch(() => {});
    }
  }
});