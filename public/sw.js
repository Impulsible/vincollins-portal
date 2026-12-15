// public/sw.js - Vincollins Academic Portal Service Worker v14
// Features:
//  - Single notification per push (no duplicates)
//  - Incrementing app badge count (1, 2, 3, ...)
//  - Type-aware routing for assignments, report cards, exams, exam grades, announcements
//  - Chime relay to open tabs

const CACHE_NAME = 'vincollins-sw-v14';
const LIVE_PRODUCTION_URL = 'https://vincollins-portal.vercel.app';
const BADGE_STORAGE_KEY = 'vincollins-badge-count';

// ── Lifecycle ─────────────────────────────────────────────────────────────────
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys.map((key) => {
            if (key !== CACHE_NAME) return caches.delete(key);
          })
        )
      )
      .then(() => self.clients.claim())
  );
});

// ── Fetch: never intercept API or Supabase (prevents 503 gateway drops) ────────
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.pathname.startsWith('/api/') || url.hostname.includes('supabase.co')) {
    return;
  }
});

// ── Notification type → icon + default URL mapping ────────────────────────────
const NOTIFICATION_TYPES = {
  assignment: {
    icon: '/images/icons/icon-192.png',
    url: '/student/assignments',
    accent: '#0A2472',
  },
  report_card: {
    icon: '/images/icons/icon-192.png',
    url: '/student/report-card',
    accent: '#059669',
  },
  exam: {
    icon: '/images/icons/icon-192.png',
    url: '/student/exams',
    accent: '#d97706',
  },
  exam_graded: {
    icon: '/images/icons/icon-192.png',
    url: '/student/exams',
    accent: '#7e22ce',
  },
  announcement: {
    icon: '/images/icons/icon-192.png',
    url: '/student/announcements',
    accent: '#0891b2',
  },
  general: {
    icon: '/images/icons/icon-192.png',
    url: '/student',
    accent: '#0A2472',
  },
};

function resolveNotificationType(rawType) {
  if (!rawType) return 'general';
  const normalized = String(rawType).toLowerCase().replace(/[\s-]+/g, '_');
  if (NOTIFICATION_TYPES[normalized]) return normalized;
  // Heuristic fallbacks
  if (normalized.includes('assignment') || normalized.includes('homework')) return 'assignment';
  if (normalized.includes('report') || normalized.includes('result')) return 'report_card';
  if (normalized.includes('grade') && normalized.includes('exam')) return 'exam_graded';
  if (normalized.includes('exam') || normalized.includes('cbt')) return 'exam';
  if (normalized.includes('announce') || normalized.includes('notice')) return 'announcement';
  return 'general';
}

// ── Badge count helpers (persisted in IndexedDB via Cache API fallback) ───────
// We use a simple in-memory counter synced with getNotifications() count, so it
// survives across push events while the SW is alive, and re-derives from the
// actual displayed notifications when the SW restarts.

let inMemoryBadge = 0;

async function computeBadgeCount() {
  try {
    const notes = await self.registration.getNotifications();
    // Count all currently visible notifications, fallback to in-memory if 0
    const count = notes.length;
    if (count > 0) {
      inMemoryBadge = count;
      return count;
    }
    return inMemoryBadge;
  } catch {
    return inMemoryBadge;
  }
}

async function applyBadge(count) {
  try {
    if ('setAppBadge' in self.navigator) {
      if (count > 0) {
        await self.navigator.setAppBadge(count);
      } else if ('clearAppBadge' in self.navigator) {
        await self.navigator.clearAppBadge();
      }
    }
  } catch (e) {
    // Badging API not supported on this platform
  }
}

async function incrementBadge() {
  const current = await computeBadgeCount();
  const next = current + 1;
  inMemoryBadge = next;
  await applyBadge(next);
  return next;
}

// ── Push event ────────────────────────────────────────────────────────────────
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { title: 'Vincollins College', body: event.data.text() };
    }
  }

  const origin = self.location.origin || LIVE_PRODUCTION_URL;
  const title = data.title || 'Vincollins College Alert';
  const body = data.body || data.message || 'New coursework published.';
  const rawType = data.type || data.notification_type || 'general';
  const type = resolveNotificationType(rawType);
  const typeConfig = NOTIFICATION_TYPES[type];

  const relativeUrl = data.url || data.link || typeConfig.url;
  const targetUrl = relativeUrl.startsWith('http')
    ? relativeUrl
    : new URL(relativeUrl, origin).href;

  // Tag: prefer explicit tag, else derive from type + timestamp for uniqueness
  const tag = data.tag || `vincollins-${type}-${Date.now()}`;

  const iconUrl = `${origin}${typeConfig.icon}`;

  const notificationOptions = {
    body,
    icon: iconUrl,
    badge: iconUrl,
    tag,
    renotify: true,
    requireInteraction: true,
    silent: false,
    vibrate: [250, 100, 250, 100, 400],
    data: {
      url: targetUrl,
      type,
      timestamp: Date.now(),
    },
    actions:
      type === 'assignment'
        ? [
            { action: 'open', title: 'View Assignment' },
            { action: 'dismiss', title: 'Dismiss' },
          ]
        : type === 'report_card'
        ? [
            { action: 'open', title: 'View Report Card' },
            { action: 'dismiss', title: 'Dismiss' },
          ]
        : type === 'exam' || type === 'exam_graded'
        ? [
            { action: 'open', title: 'View Exam' },
            { action: 'dismiss', title: 'Dismiss' },
          ]
        : [
            { action: 'open', title: 'Open Portal' },
            { action: 'dismiss', title: 'Dismiss' },
          ],
  };

  event.waitUntil(
    (async () => {
      // 1. Deduplicate: close any existing notification with the same tag
      //    This is what prevents the "3 notifications at once" bug.
      try {
        const existing = await self.registration.getNotifications({ tag });
        existing.forEach((n) => n.close());
      } catch (e) {
        // getNotifications may not accept tag filter on older browsers
      }

      // 2. Show the single notification
      await self.registration.showNotification(title, notificationOptions);

      // 3. Increment badge (1, 2, 3, ...)
      const badgeCount = await incrementBadge();

      // 4. Relay to open tabs for chime + in-app toast
      const clients = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of clients) {
        client.postMessage({
          type: 'PLAY_CHIME_ALERT',
          title,
          body,
          url: targetUrl,
          notificationType: type,
          badgeCount,
        });
      }
    })()
  );
});

// ── Notification click ────────────────────────────────────────────────────────
self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  notification.close();

  if (event.action === 'dismiss') {
    // Also decrement the badge when user explicitly dismisses
    event.waitUntil(
      (async () => {
        try {
          const remaining = await self.registration.getNotifications();
          const count = remaining.length;
          inMemoryBadge = count;
          if ('setAppBadge' in self.navigator) {
            if (count > 0) await self.navigator.setAppBadge(count);
            else if ('clearAppBadge' in self.navigator) await self.navigator.clearAppBadge();
          }
        } catch {}
      })()
    );
    return;
  }

  const targetUrl =
    notification.data?.url ||
    `${self.location.origin || LIVE_PRODUCTION_URL}/student`;

  event.waitUntil(
    (async () => {
      // Decrement badge on click
      try {
        const remaining = await self.registration.getNotifications();
        const count = remaining.length;
        inMemoryBadge = count;
        if ('setAppBadge' in self.navigator) {
          if (count > 0) await self.navigator.setAppBadge(count);
          else if ('clearAppBadge' in self.navigator) await self.navigator.clearAppBadge();
        }
      } catch {}

      const clientList = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      for (const client of clientList) {
        if (client.url.includes('/student') && 'focus' in client) {
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })()
  );
});

// ── Notification close (user swiped or OS dismissed) ──────────────────────────
self.addEventListener('notificationclose', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const remaining = await self.registration.getNotifications();
        const count = remaining.length;
        inMemoryBadge = count;
        if ('setAppBadge' in self.navigator) {
          if (count > 0) await self.navigator.setAppBadge(count);
          else if ('clearAppBadge' in self.navigator) await self.navigator.clearAppBadge();
        }
      } catch {}
    })()
  );
});

// ── Push subscription change (browser rotated endpoint) ───────────────────────
self.addEventListener('pushsubscriptionchange', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const sub = await self.registration.pushManager.subscribe(
          event.oldSubscription?.options || {
            userVisibleOnly: true,
          }
        );
        await fetch('/api/push/subscribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ subscription: sub.toJSON() }),
        });
      } catch (err) {
        console.error('[SW] Subscription refresh failed:', err);
      }
    })()
  );
});

// ── Messages from the app ─────────────────────────────────────────────────────
self.addEventListener('message', (event) => {
  const data = event.data || {};

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'CLEAR_BADGE') {
    inMemoryBadge = 0;
    event.waitUntil(
      (async () => {
        try {
          if ('clearAppBadge' in self.navigator) {
            await self.navigator.clearAppBadge();
          }
        } catch {}
      })()
    );
    return;
  }

  if (data.type === 'SET_BADGE') {
    const count = Number(data.count) || 0;
    inMemoryBadge = count;
    event.waitUntil(applyBadge(count));
    return;
  }

  if (data.type === 'GET_BADGE') {
    event.waitUntil(
      (async () => {
        const count = await computeBadgeCount();
        event.ports[0]?.postMessage({ count });
      })()
    );
  }
});