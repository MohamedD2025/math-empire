export type TestLevel = "easy" | "medium" | "hard";

export function applyWrongAnswerPenalty(level: TestLevel, currentPoints: number) {
  const balance = Number.isFinite(currentPoints) ? Math.max(0, currentPoints) : 0;
  if (level === "hard" || balance <= 20) {
    return { total: balance, deducted: 0 };
  }

  const total = Math.max(20, balance - 2);
  return { total, deducted: balance - total };
}
