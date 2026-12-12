type BadgeNavigator = Navigator & {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

function updateWorkerBadge(count: number) {
  if (!("serviceWorker" in navigator)) return;
  const message = { type: "SET_APP_BADGE", count };
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage(message);
    return;
  }
  void navigator.serviceWorker.ready
    .then((registration) => registration.active?.postMessage(message))
    .catch(() => undefined);
}

/** Keep the installed app icon badge in sync with the unread group-chat count. */
export function syncApplicationBadge(unreadCount: number) {
  if (typeof navigator === "undefined") return;
  const count = Math.max(0, Math.floor(unreadCount));
  const badgeNavigator = navigator as BadgeNavigator;

  if (count > 0 && badgeNavigator.setAppBadge) {
    void badgeNavigator.setAppBadge(count).catch(() => undefined);
  } else if (count === 0 && badgeNavigator.clearAppBadge) {
    void badgeNavigator.clearAppBadge().catch(() => undefined);
  }

  updateWorkerBadge(count);
}
