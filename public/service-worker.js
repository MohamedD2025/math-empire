const BADGE_DB_NAME = "math-empire-notifications";
const BADGE_STORE_NAME = "state";
const BADGE_KEY = "unread-count";

const CACHE_PREFIX = "math-empire-";
const STATIC_CACHE_NAME = "math-empire-static-v2";
const SHELL_CACHE_NAME = "math-empire-shell-v2";
const MAX_STATIC_CACHE_ENTRIES = 140;
const MAX_STATIC_CACHE_BYTES = 2_500_000;
const HOME_SHELL_PATH = "/";
const PRECACHE_STATIC_PATHS = [
  "/icon-192-82.webp",
  "/icon-192.png",
  "/manifest.webmanifest",
  "/favicon.png",
  "/apple-touch-icon.png",
];

function hasPrivateCacheDirective(response) {
  const cacheControl = (response.headers.get("Cache-Control") || "").toLowerCase();
  return /(?:^|,)\s*(?:private|no-store)(?:\s|,|$)/.test(cacheControl);
}

function hasSensitiveVary(response) {
  const vary = (response.headers.get("Vary") || "").toLowerCase();
  return vary === "*" || /(?:^|,)\s*(?:cookie|authorization)(?:\s|,|$)/.test(vary);
}

function canCacheStaticAsset(response) {
  if (!response || !response.ok || response.type !== "basic") return false;
  if (hasPrivateCacheDirective(response)) return false;
  const contentLength = Number(response.headers.get("Content-Length") || 0);
  return !contentLength || contentLength <= MAX_STATIC_CACHE_BYTES;
}

function canCacheHomeShell(response) {
  if (!response || !response.ok || response.type !== "basic") return false;
  if (!((response.headers.get("Content-Type") || "").toLowerCase().includes("text/html"))) {
    return false;
  }
  return !hasPrivateCacheDirective(response) && !hasSensitiveVary(response);
}

async function fetchWithTimeout(input, timeoutMs = 5000) {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(input, { signal: controller.signal });
  } finally {
    clearTimeout(timeoutId);
  }
}

async function trimStaticCache(cache) {
  const keys = await cache.keys();
  const excess = keys.length - MAX_STATIC_CACHE_ENTRIES;
  if (excess > 0) {
    await Promise.all(keys.slice(0, excess).map((key) => cache.delete(key)));
  }
}

async function cacheStaticPath(path) {
  try {
    const cache = await caches.open(STATIC_CACHE_NAME);
    const request = new Request(new URL(path, self.location.origin));
    const existing = await cache.match(request);
    if (existing) return;
    const response = await fetchWithTimeout(request, 1500);
    if (canCacheStaticAsset(response)) {
      await cache.put(request, response);
      await trimStaticCache(cache);
    }
  } catch {
    // Pre-caching is best-effort; the app must still install when offline.
  }
}

async function cacheHomeShell() {
  try {
    const response = await fetchWithTimeout(HOME_SHELL_PATH, 1500);
    if (!canCacheHomeShell(response)) return;
    const cache = await caches.open(SHELL_CACHE_NAME);
    await cache.put(HOME_SHELL_PATH, response);
  } catch {
    // The first online visit will populate the shell cache if install-time fetch fails.
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      await Promise.all([
        cacheHomeShell(),
        ...PRECACHE_STATIC_PATHS.map((path) => cacheStaticPath(path)),
      ]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const cacheNames = await caches.keys();
      await Promise.all(
        cacheNames
          .filter((name) => name.startsWith(CACHE_PREFIX))
          .filter((name) => name !== STATIC_CACHE_NAME && name !== SHELL_CACHE_NAME)
          .map((name) => caches.delete(name)),
      );
      await self.clients.claim();
    })(),
  );
});

function isStaticAssetRequest(url) {
  return (
    url.pathname.startsWith("/assets/") ||
    PRECACHE_STATIC_PATHS.includes(url.pathname)
  );
}

async function handleStaticAsset(request, event) {
  const cache = await caches.open(STATIC_CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;

  const response = await fetch(request);
  if (canCacheStaticAsset(response)) {
    event.waitUntil(
      cache
        .put(request, response.clone())
        .then(() => trimStaticCache(cache))
        .catch(() => undefined),
    );
  }
  return response;
}

async function handleHomeNavigation(event) {
  const cache = await caches.open(SHELL_CACHE_NAME);
  const cached = await cache.match(HOME_SHELL_PATH);
  const refresh = fetchWithTimeout(event.request, 5000).then(async (response) => {
    if (canCacheHomeShell(response)) {
      await cache.put(HOME_SHELL_PATH, response.clone());
    }
    return response;
  });

  if (cached) {
    event.waitUntil(refresh.then(() => undefined).catch(() => undefined));
    return cached;
  }

  return refresh;
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET" || request.headers.has("Authorization")) return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (
    request.mode === "navigate" &&
    url.pathname === HOME_SHELL_PATH &&
    !url.search
  ) {
    event.respondWith(handleHomeNavigation(event));
    return;
  }

  if (isStaticAssetRequest(url)) {
    event.respondWith(handleStaticAsset(request, event));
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

async function readBadge() {
  let db;
  try {
    db = await openBadgeDb();
    return await new Promise((resolve) => {
      const request = db
        .transaction(BADGE_STORE_NAME, "readonly")
        .objectStore(BADGE_STORE_NAME)
        .get(BADGE_KEY);
      request.onsuccess = () => resolve(Number(request.result) || 0);
      request.onerror = () => resolve(0);
    });
  } catch {
    return 0;
  } finally {
    db?.close();
  }
}

async function writeBadge(value) {
  const count = Math.max(0, Math.floor(Number(value) || 0));
  let db;
  try {
    db = await openBadgeDb();
    await new Promise((resolve, reject) => {
      const transaction = db.transaction(BADGE_STORE_NAME, "readwrite");
      transaction.objectStore(BADGE_STORE_NAME).put(count, BADGE_KEY);
      transaction.oncomplete = resolve;
      transaction.onerror = () => reject(transaction.error);
      transaction.onabort = () => reject(transaction.error);
    });
  } catch {
    // IndexedDB can be unavailable in private or restricted browsing contexts.
  } finally {
    db?.close();
  }

  try {
    if (count > 0 && self.navigator.setAppBadge) {
      await self.navigator.setAppBadge(count);
    } else if (count === 0 && self.navigator.clearAppBadge) {
      await self.navigator.clearAppBadge();
    }
  } catch {
    // Icon badges are optional and depend on browser and OS support.
  }
}

self.addEventListener("message", (event) => {
  const data = event.data;
  if (data?.type !== "SET_APP_BADGE") return;
  event.waitUntil(writeBadge(data.count));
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

      if (chatIsVisible) {
        await writeBadge(0);
        return;
      }

      const appIsOpen = windows.some((client) => {
        try {
          return new URL(client.url).origin === self.location.origin;
        } catch {
          return false;
        }
      });

      if (!appIsOpen) {
        await writeBadge((await readBadge()) + 1);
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
        },
      });
    })(),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    (async () => {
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
