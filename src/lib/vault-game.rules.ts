export const VAULT_QUESTION_COUNT = 7;
export const VAULT_REWARD_POINTS = 300;
export const VAULT_LOCKOUT_MS = 12 * 60 * 60 * 1000;
export const VAULT_REOPEN_MS = 24 * 60 * 60 * 1000;

// Existing active attempts created before this release are refreshed to seven questions.
export const VAULT_SEVEN_QUESTION_RELEASE_AT = "2026-12-14T20:24:11.961Z";

// Private markers stored only in test_attempts.question_ids.
export const VAULT_LOCKOUT_QUESTION_ID = -2147483648;
export const VAULT_COMPLETED_QUESTION_ID = -2147483647;

/** Seven built-in hard questions manually checked for the one-time MO Dawaba reopen. */
export const MO_DAWABA_REOPEN_QUESTION_IDS = [2, 603, 615, 625, 641, 642, 650] as const;

export function getVaultProgress(remainingQuestionIds: number[]) {
  const remaining = [...new Set(remainingQuestionIds)].filter(
    (id) => id !== VAULT_LOCKOUT_QUESTION_ID && id !== VAULT_COMPLETED_QUESTION_ID,
  ).length;
  return Math.max(0, VAULT_QUESTION_COUNT - Math.min(VAULT_QUESTION_COUNT, remaining));
}

export function getVaultLockUntil(createdAt: string): string | null {
  const startedAt = Date.parse(createdAt);
  if (!Number.isFinite(startedAt)) return null;
  return new Date(startedAt + VAULT_LOCKOUT_MS).toISOString();
}

export function getVaultReopenAt(completedAt: string): string | null {
  const timestamp = Date.parse(completedAt);
  if (!Number.isFinite(timestamp)) return null;
  return new Date(timestamp + VAULT_REOPEN_MS).toISOString();
}

export function isVaultLocked(createdAt: string, now = Date.now()) {
  const lockedUntil = getVaultLockUntil(createdAt);
  return lockedUntil !== null && Date.parse(lockedUntil) > now;
}

export function isVaultReopenPending(completedAt: string, now = Date.now()) {
  const reopenAt = getVaultReopenAt(completedAt);
  return reopenAt !== null && Date.parse(reopenAt) > now;
}

export function isVaultLockMarker(questionIds: number[]) {
  return questionIds.length === 1 && questionIds[0] === VAULT_LOCKOUT_QUESTION_ID;
}

export function isVaultCompletedMarker(questionIds: number[]) {
  return questionIds[0] === VAULT_COMPLETED_QUESTION_ID;
}

/** Completed attempts keep their previous question ids after the private marker. */
export function getCompletedQuestionIds(questionIds: number[]) {
  if (!isVaultCompletedMarker(questionIds)) return [];
  return [...new Set(questionIds.slice(1))].filter(
    (id) => id !== VAULT_LOCKOUT_QUESTION_ID && id !== VAULT_COMPLETED_QUESTION_ID,
  );
}

/** Filters out the previous successful round so the next vault has a fresh set. */
export function getFreshVaultCandidateIds(candidateIds: number[], previousQuestionIds: number[]) {
  const previous = new Set(previousQuestionIds);
  return [...new Set(candidateIds)].filter((id) => !previous.has(id));
}
