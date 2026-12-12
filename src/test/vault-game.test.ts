import { describe, expect, it } from "vitest";
import {
  getVaultLockUntil,
  getVaultProgress,
  isVaultLocked,
  isVaultLockMarker,
  isVaultCompletedMarker,
  VAULT_COMPLETED_QUESTION_ID,
  VAULT_LOCKOUT_MS,
  VAULT_LOCKOUT_QUESTION_ID,
  VAULT_QUESTION_COUNT,
  VAULT_REWARD_POINTS,
} from "@/lib/vault-game.rules";

describe("vault game rules", () => {
  it("uses five questions and a 300-point prize", () => {
    expect(VAULT_QUESTION_COUNT).toBe(5);
    expect(VAULT_REWARD_POINTS).toBe(300);
  });

  it("calculates progress from the remaining unique questions", () => {
    expect(getVaultProgress([1, 2, 3, 4, 5])).toBe(0);
    expect(getVaultProgress([3, 4, 5])).toBe(2);
    expect(getVaultProgress([5])).toBe(4);
    expect(getVaultProgress([])).toBe(5);
  });

  it("recognizes only the dedicated lock marker", () => {
    expect(isVaultLockMarker([VAULT_LOCKOUT_QUESTION_ID])).toBe(true);
    expect(isVaultLockMarker([1, VAULT_LOCKOUT_QUESTION_ID])).toBe(false);
    expect(isVaultLockMarker([])).toBe(false);
    expect(isVaultCompletedMarker([VAULT_COMPLETED_QUESTION_ID])).toBe(true);
    expect(isVaultCompletedMarker([1, VAULT_COMPLETED_QUESTION_ID])).toBe(false);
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
