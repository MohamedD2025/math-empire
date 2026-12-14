import { describe, expect, it } from "vitest";
import { HARD_BANK } from "@/lib/test-bank";
import {
  MO_DAWABA_REOPEN_QUESTION_IDS,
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
  it("uses five manually audited questions for the one-time MO Dawaba reopen", () => {
    const expectedAnswers = ["6", "6", "2", "{-3،1/2}", "2x+1"];
    const questions = MO_DAWABA_REOPEN_QUESTION_IDS.map((id) =>
      HARD_BANK.find((question) => question.id === id),
    );

    expect(questions.every(Boolean)).toBe(true);
    expect(questions.map((question) => question!.options[question!.answer])).toEqual(
      expectedAnswers,
    );
    expect(questions.every((question) => question!.answer >= 0 &&
      question!.answer < question!.options.length)).toBe(true);
  });

});
