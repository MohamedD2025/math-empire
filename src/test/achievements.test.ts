import { describe, it, expect } from "vitest";
import { computeAchievements, maxStreak } from "@/lib/achievements";

const r = (difficulty: string, score: number, questions?: unknown) => ({
  difficulty,
  score,
  questions,
});
const qs = (pattern: number[]) => pattern.map((c) => ({ answer: 0, selected: c ? 0 : 1 }));

describe("certificates", () => {
  it("awards one easy certificate for every 3 perfect easy tests", () => {
    const rows = [r("المستوى السهل", 10), r("المستوى السهل", 10), r("المستوى السهل", 9)];
    expect(computeAchievements(rows).easyCerts).toBe(0);
    expect(computeAchievements([...rows, r("المستوى السهل", 10)]).easyCerts).toBe(1);
    expect(
      computeAchievements([
        ...rows,
        r("المستوى السهل", 10),
        r("المستوى السهل", 10),
        r("المستوى السهل", 10),
        r("المستوى السهل", 10),
      ]).easyCerts,
    ).toBe(2);
  });

  it("awards one medium certificate for every 2 perfect medium tests", () => {
    expect(
      computeAchievements([r("المستوى المتوسط", 10), r("المستوى المتوسط", 10)]).mediumCerts,
    ).toBe(1);
    expect(computeAchievements([r("المستوى المتوسط", 10)]).mediumCerts).toBe(0);
    expect(
      computeAchievements([
        r("المستوى المتوسط", 10),
        r("المستوى المتوسط", 10),
        r("المستوى المتوسط", 10),
        r("المستوى المتوسط", 10),
      ]).mediumCerts,
    ).toBe(2);
  });

  it("awards a legendary certificate for every 5 correct answers across all levels", () => {
    const rows = [r("المستوى السهل", 3, qs([1, 1, 1])), r("المستوى الصعب", 2, qs([1, 1]))];
    expect(computeAchievements(rows).legendaryCerts).toBe(1);
    expect(
      computeAchievements([...rows, r("المستوى المتوسط", 5, qs([1, 1, 1, 1, 1]))]).legendaryCerts,
    ).toBe(2);
    expect(computeAchievements([r("المستوى السهل", 10)]).legendaryCerts).toBe(2);
  });

  it("uses saved correct answers instead of the score when a question snapshot exists", () => {
    const row = r("المستوى السهل", 10, qs([1, 1, 0, 0]));
    expect(computeAchievements([row]).correctAnswers).toBe(2);
  });

  it("keeps max-streak calculation available for result summaries", () => {
    expect(maxStreak(qs([1, 1, 1, 1, 0, 1, 1, 1, 1, 0]))).toBe(4);
  });
});
