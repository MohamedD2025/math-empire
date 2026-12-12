const BADGE_DB_NAME = "math-empire-notifications";
const BADGE_STORE_NAME = "state";
const BADGE_KEY = "unread-count";

self.addEventListener("install", (event) => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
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
