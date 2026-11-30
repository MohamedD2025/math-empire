import { createHash, createHmac, timingSafeEqual } from "node:crypto";

export function sign(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("hex");
}
// Compare SHA-256 digests so the comparison takes the same time whatever the input length.
export function safeEqual(a: string, b: string) {
  const ab = createHash("sha256").update(a).digest();
  const bb = createHash("sha256").update(b).digest();
  return timingSafeEqual(ab, bb);
}
export function verifyToken(token: string, secret: string | undefined) {
  const [exp, sig] = token.split(".");
  if (!secret || !exp || !sig || !/^\d+$/.test(exp)) throw new Error("Unauthorized");
  if (!safeEqual(sig, sign(`teacher:${exp}`, secret)) || Number(exp) < Date.now()) throw new Error("Unauthorized");
}