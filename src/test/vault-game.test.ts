import { describe, expect, it } from "vitest";
import {
  getVaultLockUntil,
  getVaultProgress,
  isVaultLocked,
  VAULT_LOCKOUT_MS,
  VAULT_QUESTION_COUNT,
  VAULT_REWARD_POINTS,
} from "@/lib/vault-game.rules";

describe("vault game rules", () => {
  it("uses five questions and a 300-point prize", () => {
    expect(VAULT_QUESTION_COUNT).toBe(5);
    expect(VAULT_REWARD_POINTS).toBe(300);
  });

  it("counts only distinct answered questions from the attempt", () => {
    expect(getVaultProgress([1, 2, 3, 4, 5], [1, 2, 2, 9])).toBe(2);
    expect(getVaultProgress([1, 2, 3, 4, 5], [1, 2, 3, 4, 5])).toBe(5);
  });

  it("locks for exactly 24 hours after a wrong answer", () => {
    const failedAt = "2026-12-12T10:00:00.000Z";
    expect(getVaultLockUntil(failedAt)).toBe("2026-12-13T10:00:00.000Z");
    expect(VAULT_LOCKOUT_MS).toBe(24 * 60 * 60 * 1000);
  });

  it("expires the lockout at the exact unlock time", () => {
    const failedAt = "2026-12-12T10:00:00.000Z";
    const unlockAt = Date.parse(failedAt) + VAULT_LOCKOUT_MS;
    expect(isVaultLocked(failedAt, unlockAt - 1)).toBe(true);
    expect(isVaultLocked(failedAt, unlockAt)).toBe(false);
  });

  it("handles invalid timestamps safely", () => {
    expect(getVaultLockUntil("not-a-date")).toBeNull();
    expect(isVaultLocked("not-a-date")).toBe(false);
  });
});
