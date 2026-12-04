import { createHmac, timingSafeEqual } from "node:crypto";

export function sign(payload: string, secret: string) {
  return createHmac("sha256", secret).update(payload).digest("hex");
}
export function safeEqual(a: string, b: string) {
  const ab = Buffer.from(a);
  const bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
export function verifyToken(token: string, secret: string | undefined) {
  const [exp, sig] = token.split(".");
  if (!secret || !exp || !sig || !/^\d+$/.test(exp)) throw new Error("Unauthorized");
  if (!safeEqual(sig, sign(`teacher:${exp}`, secret)) || Number(exp) < Date.now())
    throw new Error("Unauthorized");
}
