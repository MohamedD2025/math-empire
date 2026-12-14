export const VAULT_QUESTION_COUNT = 5;
export const VAULT_REWARD_POINTS = 300;
export const VAULT_LOCKOUT_MS = 24 * 60 * 60 * 1000;

// A private marker stored only in test_attempts.question_ids.
export const VAULT_LOCKOUT_QUESTION_ID = -2147483648;
export const VAULT_COMPLETED_QUESTION_ID = -2147483647;
/** Five built-in hard questions manually checked for the one-time MO Dawaba reopen. */
export const MO_DAWABA_REOPEN_QUESTION_IDS = [2, 603, 615, 625, 641] as const;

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

export function isVaultLocked(createdAt: string, now = Date.now()) {
  const lockedUntil = getVaultLockUntil(createdAt);
  return lockedUntil !== null && Date.parse(lockedUntil) > now;
}

export function isVaultLockMarker(questionIds: number[]) {
  return questionIds.length === 1 && questionIds[0] === VAULT_LOCKOUT_QUESTION_ID;
}

export function isVaultCompletedMarker(questionIds: number[]) {
  return questionIds.length === 1 && questionIds[0] === VAULT_COMPLETED_QUESTION_ID;
}
