import { afterEach, describe, expect, it, vi } from "vitest";
import { TEACHER_TOKEN_TTL_MS, safeEqual, sign, verifyToken } from "@/lib/teacher-auth.server";

const SECRET = "test-only-teacher-token-secret";

function createToken(expiresAt: number) {
  const exp = String(expiresAt);
  return `${exp}.${sign(`teacher:${exp}`, SECRET)}`;
}

describe("teacher token security", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("accepts a correctly signed token within its allowed lifetime", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00.000Z"));

    expect(() => verifyToken(createToken(Date.now() + TEACHER_TOKEN_TTL_MS), SECRET)).not.toThrow();
  });

  it("rejects an expired token", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00.000Z"));

    expect(() => verifyToken(createToken(Date.now() - 1), SECRET)).toThrow("Unauthorized");
  });

  it("rejects tokens that claim an excessive lifetime", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00.000Z"));

    expect(() =>
      verifyToken(createToken(Date.now() + TEACHER_TOKEN_TTL_MS + 60_001), SECRET),
    ).toThrow("Unauthorized");
  });

  it("rejects tampered signatures and tokens with extra segments", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00.000Z"));
    const valid = createToken(Date.now() + 60_000);
    const [exp, sig] = valid.split(".");

    expect(() => verifyToken(`${exp}.${"0".repeat(64)}`, SECRET)).toThrow("Unauthorized");
    expect(() => verifyToken(`${valid}.extra`, SECRET)).toThrow("Unauthorized");
  });

  it("fails closed when the signing secret is missing", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T12:00:00.000Z"));

    expect(() => verifyToken(createToken(Date.now() + 60_000), undefined)).toThrow("Unauthorized");
  });

  it("compares secrets only when their byte lengths match", () => {
    expect(safeEqual("same-length", "same-length")).toBe(true);
    expect(safeEqual("short", "longer")).toBe(false);
  });
});
