type BadgeNavigator = Navigator & {
  setAppBadge?: (contents?: number) => Promise<void>;
  clearAppBadge?: () => Promise<void>;
};

function updateWorkerChatBadge(count: number) {
  if (!("serviceWorker" in navigator)) return;
  const message = { type: "SET_CHAT_UNREAD_COUNT", count };
  if (navigator.serviceWorker.controller) {
    navigator.serviceWorker.controller.postMessage(message);
    return;
  }
  void navigator.serviceWorker.ready
    .then((registration) => registration.active?.postMessage(message))
    .catch(() => undefined);
}

/** Update the chat portion of the badge; the worker combines it with unread app updates. */
export function syncApplicationBadge(unreadCount: number) {
  if (typeof navigator === "undefined") return;
  const count = Math.max(0, Math.floor(unreadCount));

  if ("serviceWorker" in navigator) {
    updateWorkerChatBadge(count);
    return;
  }

  const badgeNavigator = navigator as BadgeNavigator;
  if (count > 0 && badgeNavigator.setAppBadge) {
    void badgeNavigator.setAppBadge(count).catch(() => undefined);
  } else if (count === 0 && badgeNavigator.clearAppBadge) {
    void badgeNavigator.clearAppBadge().catch(() => undefined);
  }
}
