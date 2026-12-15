// public/sw.js - Vincollins Academic Portal Service Worker v16
// Features:
//  - Persistent IndexedDB badge accumulator (1, 2, 3...) across background sleep cycles
//  - PWA standalone window prioritization (routes directly into installed app shell)
//  - Staff tab isolation (prevents clobbering teacher's creation tab in Edge)
//  - Single native OS banner per push alert
//  - Two-tone synthesized audio chime relay to active tabs
//  - Bypass for Supabase and /api/ requests (prevents 503 gateway drops)

const CACHE_NAME = 'vincollins-sw-v16';
const LIVE_PRODUCTION_URL = 'https://vincollins-portal.vercel.app';
const DB_NAME = 'vincollins_badge_db';
const STORE_NAME = 'badge_store';

// ── Persistent IndexedDB Badge Helpers ────────────────────────────────────────
function openBadgeDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getStoredBadgeCount() {
  try {
    const db = await openBadgeDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get('unread_count');
      req.onsuccess = () => resolve(Number(req.result) || 0);
      req.onerror = () => resolve(0);
    });
  } catch (e) {
    return 0;
  }
}

async function setStoredBadgeCount(count) {
  try {
    const db = await openBadgeDB();
    return new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(count, 'unread_count');
      req.onsuccess = () => resolve(count);
      req.onerror = () => resolve(count);
    });
  } catch (e) {
    return count;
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
    // Badging API unsupported on older platforms
  }
}

async function incrementAndApplyBadge() {
  const current = await getStoredBadgeCount();
  const next = current + 1;
  await setStoredBadgeCount(next);
  await applyBadge(next);
  return next;
}

async function clearAndResetBadge() {
  await setStoredBadgeCount(0);
  await applyBadge(0);
  return 0;
}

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

// ── Universal Notification Types ──────────────────────────────────────────────
const NOTIFICATION_TYPES = {
  assignment: {
    icon: '/images/icons/icon-192.png',
    url: '/student/assignments',
    actionTitle: 'View Assignment',
  },
  exam: {
    icon: '/images/icons/icon-192.png',
    url: '/student/exams',
    actionTitle: 'View Exam',
  },
  exam_graded: {
    icon: '/images/icons/icon-192.png',
    url: '/student/exams',
    actionTitle: 'View Results',
  },
  report_card: {
    icon: '/images/icons/icon-192.png',
    url: '/student/report-card',
    actionTitle: 'View Report Card',
  },
  announcement: {
    icon: '/images/icons/icon-192.png',
    url: '/student/announcements',
    actionTitle: 'Read Notice',
  },
  general: {
    icon: '/images/icons/icon-192.png',
    url: '/student',
    actionTitle: 'Open Portal',
  },
};

function resolveNotificationType(rawType) {
  if (!rawType) return 'general';
  const normalized = String(rawType).toLowerCase().replace(/[\s-]+/g, '_');
  if (NOTIFICATION_TYPES[normalized]) return normalized;
  if (normalized.includes('assignment') || normalized.includes('homework')) return 'assignment';
  if (normalized.includes('report') || normalized.includes('result')) return 'report_card';
  if (normalized.includes('grade') || normalized.includes('cbt')) return 'exam_graded';
  if (normalized.includes('exam') || normalized.includes('test')) return 'exam';
  if (normalized.includes('announce') || normalized.includes('news')) return 'announcement';
  return 'general';
}

// ── Push Event Handler (Pops when App is Closed or Open) ──────────────────────
self.addEventListener('push', (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { title: 'Vincollins Academic Alert', body: event.data.text() };
    }
  }

  const origin = self.location.origin || LIVE_PRODUCTION_URL;
  const rawType = data.type || data.notification_type || 'general';
  const type = resolveNotificationType(rawType);
  const typeConfig = NOTIFICATION_TYPES[type];

  const title = data.title || 'Vincollins College';
  const body = data.body || data.message || 'New academic coursework update.';

  const relativeUrl = data.url || data.link || typeConfig.url;
  const targetUrl = relativeUrl.startsWith('http')
    ? relativeUrl
    : new URL(relativeUrl, origin).href;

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
    actions: [
      { action: 'open', title: typeConfig.actionTitle },
      { action: 'dismiss', title: 'Dismiss' },
    ],
  };

  event.waitUntil(
    (async () => {
      // 1. Close any duplicate notification with the exact same tag
      try {
        const existing = await self.registration.getNotifications({ tag });
        existing.forEach((n) => n.close());
      } catch (e) {}

      // 2. Display native OS banner
      await self.registration.showNotification(title, notificationOptions);

      // 3. Increment badge counter persistently (1, 2, 3...)
      const badgeCount = await incrementAndApplyBadge();

      // 4. Relay event to all open tabs for chime sound + Sonner toast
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

// ── Notification Click Handler (Focuses Standalone PWA First) ─────────────────
self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  notification.close();

  if (event.action === 'dismiss') {
    event.waitUntil(clearAndResetBadge());
    return;
  }

  const origin = self.location.origin || LIVE_PRODUCTION_URL;
  const targetUrl =
    notification.data?.url ||
    `${origin}/student`;

  event.waitUntil(
    (async () => {
      await clearAndResetBadge();

      const clientList = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true,
      });

      // 1. Look for an existing student/standalone window (never hijack staff/admin tabs)
      for (const client of clientList) {
        const clientUrl = new URL(client.url, origin);

        // Skip teacher/staff/admin tabs so their active work is never interrupted
        if (clientUrl.pathname.startsWith('/staff') || clientUrl.pathname.startsWith('/admin')) {
          continue;
        }

        // If a student window or standalone PWA client exists, navigate and bring to front
        if ('focus' in client) {
          if (client.url.includes('/student')) {
            client.navigate(targetUrl);
            return client.focus();
          }
        }
      }

      // 2. If no student window is active, open the target URL inside the installed PWA
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
    })()
  );
});

// ── Notification Dismissed Handler ────────────────────────────────────────────
self.addEventListener('notificationclose', (event) => {
  event.waitUntil(
    (async () => {
      try {
        const remaining = await self.registration.getNotifications();
        if (remaining.length === 0) {
          await clearAndResetBadge();
        } else {
          await setStoredBadgeCount(remaining.length);
          await applyBadge(remaining.length);
        }
      } catch (e) {}
    })()
  );
});

// ── Subscription Endpoint Rotation Handler ────────────────────────────────────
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
        console.error('[SW] Push subscription rotation failed:', err);
      }
    })()
  );
});

// ── App Message Listener ──────────────────────────────────────────────────────
self.addEventListener('message', (event) => {
  const data = event.data || {};

  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }

  if (data.type === 'CLEAR_BADGE') {
    event.waitUntil(clearAndResetBadge());
    return;
  }

  if (data.type === 'SET_BADGE') {
    const count = Number(data.count) || 0;
    event.waitUntil(
      (async () => {
        await setStoredBadgeCount(count);
        await applyBadge(count);
      })()
    );
    return;
  }

  if (data.type === 'GET_BADGE') {
    event.waitUntil(
      (async () => {
        const count = await getStoredBadgeCount();
        event.ports[0]?.postMessage({ count });
      })()
    );
  }
});