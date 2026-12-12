export const VAULT_QUESTION_COUNT = 5;
export const VAULT_REWARD_POINTS = 300;
export const VAULT_LOCKOUT_MS = 24 * 60 * 60 * 1000;

// Reserved only inside vault-game records.
export const VAULT_LOCKOUT_QUESTION_ID = -2147483648;
export const VAULT_REWARD_QUESTION_ID = -2147483647;

export function getVaultProgress(questionIds: number[], answeredIds: number[]) {
  const answered = new Set(answeredIds);
  return [...new Set(questionIds)].filter((id) => answered.has(id)).length;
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
