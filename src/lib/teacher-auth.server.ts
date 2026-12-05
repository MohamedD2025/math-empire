import { createHmac, timingSafeEqual } from "node:crypto";

export function sign(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("hex");
}
export function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
export const TEACHER_TOKEN_TTL_MS = 2 * 60 * 60 * 1000;

export function verifyToken(token: string, secret: string | undefined) {
  const [exp, sig, ...extra] = token.split(".");
  if (
    !secret ||
    extra.length > 0 ||
    !exp ||
    !sig ||
    !/^\d{13}$/.test(exp) ||
    !/^[a-f0-9]{64}$/i.test(sig)
  ) {
    throw new Error("Unauthorized");
  }

  const expiresAt = Number(exp);
  const now = Date.now();
  if (
    !Number.isSafeInteger(expiresAt) ||
    expiresAt <= now ||
    expiresAt > now + TEACHER_TOKEN_TTL_MS + 60_000 ||
    !safeEqual(sig, sign(`teacher:${exp}`, secret))
  ) {
    throw new Error("Unauthorized");
  }
}
