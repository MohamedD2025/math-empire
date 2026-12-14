import { describe, expect, it } from "vitest";
import { HARD_BANK } from "@/lib/test-bank";
import {
  getCompletedQuestionIds,
  getFreshVaultCandidateIds,
  getVaultLockUntil,
  getVaultProgress,
  getVaultReopenAt,
  isVaultLocked,
  isVaultReopenPending,
  isVaultLockMarker,
  isVaultCompletedMarker,
  MO_DAWABA_REOPEN_QUESTION_IDS,
  VAULT_COMPLETED_QUESTION_ID,
  VAULT_LOCKOUT_MS,
  VAULT_LOCKOUT_QUESTION_ID,
  VAULT_QUESTION_COUNT,
  VAULT_REOPEN_MS,
  VAULT_REWARD_POINTS,
} from "@/lib/vault-game.rules";

describe("vault game rules", () => {
  it("uses seven questions and keeps the 300-point prize", () => {
    expect(VAULT_QUESTION_COUNT).toBe(7);
    expect(VAULT_REWARD_POINTS).toBe(300);
  });

  it("calculates progress from the remaining unique questions", () => {
    expect(getVaultProgress([1, 2, 3, 4, 5, 6, 7])).toBe(0);
    expect(getVaultProgress([3, 4, 5, 6, 7])).toBe(2);
    expect(getVaultProgress([7])).toBe(6);
    expect(getVaultProgress([])).toBe(7);
  });

  it("recognizes lock and completed markers while preserving previous question ids", () => {
    expect(isVaultLockMarker([VAULT_LOCKOUT_QUESTION_ID])).toBe(true);
    expect(isVaultLockMarker([1, VAULT_LOCKOUT_QUESTION_ID])).toBe(false);
    expect(isVaultLockMarker([])).toBe(false);
    expect(isVaultCompletedMarker([VAULT_COMPLETED_QUESTION_ID])).toBe(true);
    expect(isVaultCompletedMarker([VAULT_COMPLETED_QUESTION_ID, 1, 2, 3])).toBe(true);
    expect(isVaultCompletedMarker([1, VAULT_COMPLETED_QUESTION_ID])).toBe(false);
    expect(getCompletedQuestionIds([VAULT_COMPLETED_QUESTION_ID, 8, 9, 8])).toEqual([8, 9]);
  });

  it("locks for exactly 12 hours after a wrong answer", () => {
    const failedAt = "2026-12-12T10:00:00.000Z";
    expect(getVaultLockUntil(failedAt)).toBe("2026-12-12T22:00:00.000Z");
    expect(VAULT_LOCKOUT_MS).toBe(12 * 60 * 60 * 1000);
  });

  it("expires the lockout at the exact unlock time", () => {
    const failedAt = "2026-12-12T10:00:00.000Z";
    const unlockAt = Date.parse(failedAt) + VAULT_LOCKOUT_MS;
    expect(isVaultLocked(failedAt, unlockAt - 1)).toBe(true);
    expect(isVaultLocked(failedAt, unlockAt)).toBe(false);
  });

  it("reopens exactly 24 hours after a successful completion", () => {
    const completedAt = "2026-12-12T10:00:00.000Z";
    expect(getVaultReopenAt(completedAt)).toBe("2026-12-13T10:00:00.000Z");
    expect(VAULT_REOPEN_MS).toBe(24 * 60 * 60 * 1000);
    const reopenAt = Date.parse(completedAt) + VAULT_REOPEN_MS;
    expect(isVaultReopenPending(completedAt, reopenAt - 1)).toBe(true);
    expect(isVaultReopenPending(completedAt, reopenAt)).toBe(false);
  });

  it("handles invalid timestamps safely", () => {
    expect(getVaultLockUntil("not-a-date")).toBeNull();
    expect(getVaultReopenAt("not-a-date")).toBeNull();
    expect(isVaultLocked("not-a-date")).toBe(false);
    expect(isVaultReopenPending("not-a-date")).toBe(false);
  });

  it("removes every question from the previous successful round", () => {
    expect(
      getFreshVaultCandidateIds([1, 2, 3, 4, 5, 6, 7, 8], [1, 2, 3, 4, 5, 6, 7]),
    ).toEqual([8]);
  });

  it("uses seven manually audited questions for the one-time MO Dawaba reopen", () => {
    const expectedAnswers = ["6", "6", "2", "{-3،1/2}", "2x+1", "1/(2x+1)", "(x+2)/(x-2)"];
    const questions = MO_DAWABA_REOPEN_QUESTION_IDS.map((id) =>
      HARD_BANK.find((question) => question.id === id),
    );

    expect(questions.every(Boolean)).toBe(true);
    expect(questions.map((question) => question!.options[question!.answer])).toEqual(
      expectedAnswers,
    );
    expect(
      questions.every((question) =>
        question!.answer >= 0 && question!.answer < question!.options.length,
      ),
    ).toBe(true);
  });
});
