import { describe, it, expect } from "vitest";
import { computeAchievements, maxStreak } from "@/lib/achievements";

const r = (difficulty: string, score: number, questions?: unknown) => ({
  difficulty,
  score,
  questions,
});
const qs = (pattern: number[]) => pattern.map((c) => ({ answer: 0, selected: c ? 0 : 1 }));

describe("certificates", () => {
  it("easy: one certificate per 3 perfect tests", () => {
    const rows = [r("المستوى السهل", 10), r("المستوى السهل", 10), r("المستوى السهل", 9)];
    expect(computeAchievements(rows).easyCerts).toBe(0);
    expect(computeAchievements([...rows, r("المستوى السهل", 10)]).easyCerts).toBe(1);
  });
  it("medium: one certificate per 2 perfect tests", () => {
    expect(
      computeAchievements([r("المستوى المتوسط", 10), r("المستوى المتوسط", 10)]).mediumCerts,
    ).toBe(1);
    expect(computeAchievements([r("المستوى المتوسط", 10)]).mediumCerts).toBe(0);
  });
  it("hard: 5 consecutive correct inside one test", () => {
    expect(maxStreak(qs([1, 1, 1, 1, 0, 1, 1, 1, 1, 0]))).toBe(4);
    expect(
      computeAchievements([r("المستوى الصعب", 5, qs([0, 1, 1, 1, 1, 1, 0, 0, 0, 0]))]).hardCerts,
    ).toBe(1);
  });
});
