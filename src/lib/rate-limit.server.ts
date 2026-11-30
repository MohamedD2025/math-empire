// Best-effort failed-attempt limiter, kept in memory.
// Serverless instances do not share memory, so this slows brute force down but cannot guarantee
// a hard cap: keep TEACHER_CODE long and random, which is the real protection.
type Bucket = { fails: number; windowStart: number; lockedUntil: number };

const WINDOW_MS = 15 * 60 * 1000;
const LOCK_MS = 15 * 60 * 1000;
const MAX_FAILS = 5;
const MAX_KEYS = 5000;
const buckets = new Map<string, Bucket>();

export async function clientKey(): Promise<string> {
  const { getRequest } = await import("@tanstack/react-start/server");
  const h = getRequest().headers;
  const ip =
    h.get("x-vercel-forwarded-for") ??
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("x-real-ip") ??
    "unknown";
  return ip.slice(0, 64);
}

export function isLocked(key: string, now = Date.now()): boolean {
  const b = buckets.get(key);
  return !!b && b.lockedUntil > now;
}

export function registerFailure(key: string, now = Date.now()): void {
  if (buckets.size >= MAX_KEYS) {
    for (const [k, v] of buckets) if (v.lockedUntil <= now && now - v.windowStart > WINDOW_MS) buckets.delete(k);
    if (buckets.size >= MAX_KEYS) buckets.clear();
  }
  const b = buckets.get(key);
  if (!b || now - b.windowStart > WINDOW_MS) {
    buckets.set(key, { fails: 1, windowStart: now, lockedUntil: 0 });
    return;
  }
  b.fails += 1;
  if (b.fails >= MAX_FAILS) b.lockedUntil = now + LOCK_MS;
}

export function clearFailures(key: string): void {
  buckets.delete(key);
}
