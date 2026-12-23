const BADGE_DB_NAME = "math-empire-notifications";
const BADGE_STORE_NAME = "state";
const CHAT_BADGE_KEY = "chat-unread-count";
const UPDATE_BADGE_KEY = "update-unread-count";
const LEGACY_BADGE_KEY = "unread-count";

const STATIC_CACHE = "math-empire-static-v1";
const IMAGE_CACHE = "math-empire-images-v1";
const SHELL_CACHE = "math-empire-shell-v2";
const APP_SHELL_CACHE_KEY = new URL("/", self.location.origin).href;
const CACHE_PREFIX = "math-empire-";
const MAX_STATIC_ENTRIES = 100;
const MAX_IMAGE_ENTRIES = 40;
// Refresh a cached image at most once per hour while continuing to show it immediately.
const IMAGE_REVALIDATE_AFTER_MS = 60 * 60 * 1000;

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(SHELL_CACHE);
      // Failure to precache the optional offline page must not block installation.
      try {
        await cache.add(new Request("/offline.html", { cache: "reload" }));
      } catch {
        // The online app and push notifications can still work.
      }
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keep = new Set([STATIC_CACHE, IMAGE_CACHE, SHELL_CACHE]);
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => name.startsWith(CACHE_PREFIX) && !keep.has(name))
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

function isSafeStaticResponse(response) {
  if (!response || !response.ok || response.type !== "basic") return false;
  const cacheControl = response.headers.get("cache-control") ?? "";
  return !/\b(?:private|no-store)\b/i.test(cacheControl);
}

function isSafeAppShellResponse(response) {
  if (!response || !response.ok || response.type !== "basic") return false;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().includes("text/html")) return false;

  const cacheControl = response.headers.get("cache-control") ?? "";
  if (/\b(?:private|no-store)\b/i.test(cacheControl)) return false;

  const vary = response.headers.get("vary") ?? "";
  if (vary === "*" || /(?:^|,)\s*(?:cookie|authorization)\s*(?:,|$)/i.test(vary)) {
    return false;
  }
  return true;
}

async function trimCache(cache, maxEntries) {
  const keys = await cache.keys();
  const excess = keys.length - maxEntries;
  if (excess <= 0) return;
  await Promise.all(keys.slice(0, excess).map((request) => cache.delete(request)));
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (isSafeStaticResponse(response)) {
    await cache.put(request, response.clone());
    await trimCache(cache, MAX_STATIC_ENTRIES);
  }
  return response;
}

function isFreshCachedImage(response) {
  const cachedAt = Number(response?.headers.get("x-math-empire-cached-at") ?? 0);
  return (
    Number.isFinite(cachedAt) &&
    cachedAt > 0 &&
    Date.now() - cachedAt < IMAGE_REVALIDATE_AFTER_MS
  );
}

function staleWhileRevalidate(event) {
  const request = event.request;
  const cachePromise = caches.open(IMAGE_CACHE);
  const cachedPromise = cachePromise.then((cache) => cache.match(request));

  const updatePromise = cachedPromise.then(async (cached) => {
    if (isFreshCachedImage(cached)) return cached;

    try {
      const response = await fetch(request);
      if (isSafeStaticResponse(response)) {
        const cache = await cachePromise;
        const copy = response.clone();
        const headers = new Headers(copy.headers);
        headers.set("x-math-empire-cached-at", String(Date.now()));
        const cachedResponse = new Response(copy.body, {
          status: copy.status,
          statusText: copy.statusText,
          headers,
        });
        await cache.put(request, cachedResponse);
        await trimCache(cache, MAX_IMAGE_ENTRIES);
      }
      return response;
    } catch {
      return cached ?? null;
    }
  });

  // Refresh stale images in the background; a cached image is served immediately.
  event.waitUntil(updatePromise.then(() => undefined));
  event.respondWith(
    cachedPromise.then(async (cached) => cached ?? (await updatePromise) ?? Response.error()),
  );
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Never cache personalized HTML: authenticated pages must always reach the server.
  if (request.mode === "navigate") {
    // The home screen is a public app shell: authentication is restored on the
    // client from browser storage, so this HTML contains no user-specific data.
    // Serve the last known-good shell immediately, then refresh it in the background.
    if (url.pathname === "/" && !url.search) {
      const cachedShellPromise = caches
        .open(SHELL_CACHE)
        .then((cache) => cache.match(APP_SHELL_CACHE_KEY))
        .catch(() => null);

      const refreshShellPromise = (async () => {
        const response = await fetch(request, { cache: "no-cache" });
        if (isSafeAppShellResponse(response)) {
          const copy = response.clone();
          const headers = new Headers(copy.headers);
          headers.set("x-math-empire-shell-cached-at", String(Date.now()));
          const storedResponse = new Response(await copy.arrayBuffer(), {
            status: copy.status,
            statusText: copy.statusText,
            headers,
          });
          const cache = await caches.open(SHELL_CACHE);
          await cache.put(APP_SHELL_CACHE_KEY, storedResponse);
        }
        return response;
      })().catch(() => null);

      event.waitUntil(refreshShellPromise.then(() => undefined));
      event.respondWith(
        cachedShellPromise.then(
          (cachedShell) =>
            cachedShell ??
            refreshShellPromise.then(
              async (response) =>
                response ??
                (await caches.match("/offline.html")) ??
                new Response("أنت غير متصل بالإنترنت. اتصل بالشبكة وحاول مرة أخرى.", {
                  status: 503,
                  headers: { "Content-Type": "text/plain; charset=utf-8" },
                }),
            ),
        ),
      );
      return;
    }

    event.respondWith(
      fetch(request).catch(async () => {
        const offlinePage = await caches.match("/offline.html");
        return (
          offlinePage ??
          new Response("أنت غير متصل بالإنترنت. اتصل بالشبكة وحاول مرة أخرى.", {
            status: 503,
            headers: { "Content-Type": "text/plain; charset=utf-8" },
          })
        );
      }),
    );
    return;
  }

  const isScriptOrStyle =
    request.destination === "script" ||
    request.destination === "style" ||
    request.destination === "font";
  const hasContentHash = /(?:^|\/)assets\/.*-[a-z0-9_-]{8,}\.(?:js|css|mjs|woff2?|ttf|otf)$/i.test(
    url.pathname,
  );

  // Vite's fingerprinted assets never change at the same URL.
  if (isScriptOrStyle && hasContentHash) {
    event.respondWith(cacheFirst(request).catch(() => Response.error()));
    return;
  }

  // Public same-origin images can be shown from cache while a fresh copy downloads.
  if (request.destination === "image") {
    staleWhileRevalidate(event);
  }
});

function openBadgeDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(BADGE_DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(BADGE_STORE_NAME)) {
        request.result.createObjectStore(BADGE_STORE_NAME);
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function normalizeBadgeCount(value) {
  return Math.max(0, Math.floor(Number(value) || 0));
}

async function readBadgeCounts() {
  let db;
  try {
    db = await openBadgeDb();
    return await new Promise((resolve) => {
      const transaction = db.transaction(BADGE_STORE_NAME, "readonly");
      const store = transaction.objectStore(BADGE_STORE_NAME);
      let chat;
      let updates;
      let legacy;
      store.get(CHAT_BADGE_KEY).onsuccess = (event) => {
        chat = event.target.result;
      };
      store.get(UPDATE_BADGE_KEY).onsuccess = (event) => {
        updates = event.target.result;
      };
      store.get(LEGACY_BADGE_KEY).onsuccess = (event) => {
        legacy = event.target.result;
      };
      transaction.oncomplete = () =>
        resolve({
          chat: normalizeBadgeCount(chat === undefined ? legacy : chat),
          updates: normalizeBadgeCount(updates),
        });
      transaction.onerror = () => resolve({ chat: 0, updates: 0 });
      transaction.onabort = () => resolve({ chat: 0, updates: 0 });
    });
  } catch {
    return { chat: 0, updates: 0 };
  } finally {
    db?.close();
  }
}

async function syncPlatformBadge() {
  const counts = await readBadgeCounts();
  const total = counts.chat + counts.updates;
  try {
    if (total > 0 && self.navigator.setAppBadge) {
      await self.navigator.setAppBadge(total);
    } else if (total === 0 && self.navigator.clearAppBadge) {
      await self.navigator.clearAppBadge();
    }
  } catch {
    // Numeric icon badges depend on browser and operating-system support.
  }
}

async function setBadgeCount(key, value) {
  const count = normalizeBadgeCount(value);
  let db;
  try {
    db = await openBadgeDb();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(BADGE_STORE_NAME, "readwrite");
      const store = transaction.objectStore(BADGE_STORE_NAME);
      store.put(count, key);
      if (key === CHAT_BADGE_KEY) store.delete(LEGACY_BADGE_KEY);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } catch {
    // IndexedDB can be unavailable in private or restricted browsing contexts.
  } finally {
    db?.close();
  }
  await syncPlatformBadge();
}

async function incrementBadgeCount(key, delta = 1) {
  let db;
  try {
    db = await openBadgeDb();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(BADGE_STORE_NAME, "readwrite");
      const store = transaction.objectStore(BADGE_STORE_NAME);
      const currentRequest = store.get(key);
      currentRequest.onsuccess = () => {
        const current =
          currentRequest.result === undefined && key === CHAT_BADGE_KEY
            ? 0
            : normalizeBadgeCount(currentRequest.result);
        const next =
          currentRequest.result === undefined && key === CHAT_BADGE_KEY
            ? store.get(LEGACY_BADGE_KEY)
            : null;
        if (next) {
          next.onsuccess = () => {
            store.put(Math.max(0, normalizeBadgeCount(next.result) + delta), key);
            store.delete(LEGACY_BADGE_KEY);
          };
        } else {
          store.put(Math.max(0, current + delta), key);
        }
      };
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } catch {
    // IndexedDB can be unavailable in private or restricted browsing contexts.
  } finally {
    db?.close();
  }
  await syncPlatformBadge();
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (data?.type === "SET_CHAT_UNREAD_COUNT" || data?.type === "SET_APP_BADGE") {
    event.waitUntil(setBadgeCount(CHAT_BADGE_KEY, data.count));
  }
});

self.addEventListener("push", (event) => {
  event.waitUntil(
    (async () => {
      let data = {};
      try {
        data = event.data ? event.data.json() : {};
      } catch {
        data = {};
      }

      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const chatIsVisible = windows.some((client) => {
        try {
          return (
            new URL(client.url).origin === self.location.origin &&
            new URL(client.url).pathname === "/group-chat" &&
            client.visibilityState === "visible"
          );
        } catch {
          return false;
        }
      });

      const category = data.category === "app-update" ? "app-update" : "group-chat";
      if (category === "group-chat" && chatIsVisible) {
        await setBadgeCount(CHAT_BADGE_KEY, 0);
        return;
      }

      const appIsOpen = windows.some((client) => {
        try {
          return new URL(client.url).origin === self.location.origin;
        } catch {
          return false;
        }
      });

      if (category === "app-update") {
        await incrementBadgeCount(UPDATE_BADGE_KEY);
      } else if (!appIsOpen) {
        await incrementBadgeCount(CHAT_BADGE_KEY);
      }

      const title = typeof data.title === "string" ? data.title : "Math Empire";
      const body = typeof data.body === "string" ? data.body : "لديك إشعار جديد.";
      await self.registration.showNotification(title, {
        body,
        icon: "/icon-192.png",
        badge: "/icon-192.png",
        tag: typeof data.tag === "string" ? data.tag : "math-empire-notification",
        renotify: true,
        timestamp: Date.now(),
        data: {
          url: typeof data.url === "string" ? data.url : "/",
          category,
        },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
      const category = event.notification.data?.category;
      if (category === "app-update") {
        await incrementBadgeCount(UPDATE_BADGE_KEY, -1);
      } else if (category === "group-chat") {
        await setBadgeCount(CHAT_BADGE_KEY, 0);
      }

      let target = "/";
      try {
        const requested = new URL(event.notification.data?.url || "/", self.location.origin);
        if (requested.origin === self.location.origin) {
          target = requested.pathname + requested.search + requested.hash;
        }
      } catch {
        target = "/";
      }

      const windows = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      for (const client of windows) {
        try {
          if (new URL(client.url).origin !== self.location.origin) continue;
          await client.navigate(target);
          await client.focus();
          return;
        } catch {
          // Try another same-origin app window.
        }
      }
      await self.clients.openWindow(target);
    })(),
  );
});
