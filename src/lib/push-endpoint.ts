const EXACT_PUSH_HOSTS = new Set([
  "fcm.googleapis.com",
  "push.services.mozilla.com",
  "web.push.apple.com",
  "notify.windows.com",
]);

const PUSH_HOST_SUFFIXES = [
  ".push.services.mozilla.com",
  ".notify.windows.com",
];

/**
 * Browser Push API endpoints are externally supplied and later fetched by the
 * server. Keep that outbound request pinned to the official push providers.
 * This prevents a stored subscription from turning the server into an SSRF proxy.
 */
export function isAllowedPushEndpoint(value: string): boolean {
  if (typeof value !== "string" || value.length > 2048) return false;

  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username.length > 0 ||
      url.password.length > 0 ||
      url.port.length > 0
    ) {
      return false;
    }

    const hostname = url.hostname.toLowerCase();
    if (EXACT_PUSH_HOSTS.has(hostname)) return true;

    return PUSH_HOST_SUFFIXES.some(
      (suffix) => hostname.length > suffix.length && hostname.endsWith(suffix),
    );
  } catch {
    return false;
  }
}
