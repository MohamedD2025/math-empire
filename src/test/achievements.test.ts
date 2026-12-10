import { describe, it, expect } from "vitest";
import {
  computeAchievements,
  countCorrectAnswers,
  maxStreak,
  EASY_LABEL,
  MEDIUM_LABEL,
  HARD_LABEL,
} from "@/lib/achievements";

const r = (
  difficulty: string,
  score: number,
  questions?: unknown,
  created_at?: string,
  unit?: string,
) => ({ difficulty, score, questions, created_at, unit });
const qs = (pattern: number[]) =>
  pattern.map((correct) => ({ answer: 0, selected: correct ? 0 : 1 }));
const perfect = (difficulty: string, created_at?: string, unit?: string) =>
  r(difficulty, 10, qs(Array(10).fill(1)), created_at, unit);

describe("certificates", () => {
  it("requires three consecutive perfect easy tests and resets after an imperfect easy test", () => {
    expect(
      computeAchievements([
        perfect(EASY_LABEL),
        perfect(MEDIUM_LABEL),
        perfect(EASY_LABEL),
        perfect(HARD_LABEL),
        perfect(EASY_LABEL),
      ]).easyCerts,
    ).toBe(1);
    expect(
      computeAchievements([
        perfect(EASY_LABEL),
        perfect(EASY_LABEL),
        r(EASY_LABEL, 9),
        perfect(EASY_LABEL),
        perfect(EASY_LABEL),
      ]).easyCerts,
    ).toBe(0);
    expect(
      computeAchievements(Array.from({ length: 6 }, () => perfect(EASY_LABEL))).easyCerts,
    ).toBe(2);
  });

  it("requires two consecutive perfect medium tests and resets after an imperfect medium test", () => {
    expect(
      computeAchievements([perfect(MEDIUM_LABEL), perfect(EASY_LABEL), perfect(MEDIUM_LABEL)])
        .mediumCerts,
    ).toBe(1);
    expect(
      computeAchievements([perfect(MEDIUM_LABEL), r(MEDIUM_LABEL, 8), perfect(MEDIUM_LABEL)])
        .mediumCerts,
    ).toBe(0);
    expect(
      computeAchievements(Array.from({ length: 4 }, () => perfect(MEDIUM_LABEL))).mediumCerts,
    ).toBe(2);
  });

  it("awards hard certificates for every five consecutive correct hard answers across units", () => {
    const rows = [
      r(EASY_LABEL, 10, qs(Array(10).fill(1)), undefined, "الوحدة الأولى"),
      r(HARD_LABEL, 3, qs([1, 1, 1]), undefined, "الوحدة الأولى"),
      r(MEDIUM_LABEL, 10, qs(Array(10).fill(1)), undefined, "الوحدة الثانية"),
      r(HARD_LABEL, 2, qs([1, 1]), undefined, "الوحدة الرابعة"),
    ];
    expect(computeAchievements(rows).legendaryCerts).toBe(1);
  });

  it("ignores correct answers in easy and medium tests for the hard certificate", () => {
    expect(
      computeAchievements([
        perfect(EASY_LABEL),
        perfect(MEDIUM_LABEL),
        r(HARD_LABEL, 4, qs([1, 1, 1, 1])),
      ]).legendaryCerts,
    ).toBe(0);
  });

  it("resets the hard streak after a wrong or skipped hard answer", () => {
    expect(
      computeAchievements([r(HARD_LABEL, 8, qs([1, 1, 1, 0, 1, 1, 1, 1]))]).legendaryCerts,
    ).toBe(0);
    expect(
      computeAchievements([r(HARD_LABEL, 9, qs([1, 1, 1, 0, 1, 1, 1, 1, 1]))]).legendaryCerts,
    ).toBe(1);
  });

  it("uses chronological order when hard results are returned newest first", () => {
    const newest = r(HARD_LABEL, 1, qs([0, 1]), "2026-12-02T10:00:00.000Z");
    const oldest = r(HARD_LABEL, 4, qs([1, 1, 1, 1]), "2026-12-01T10:00:00.000Z");
    expect(computeAchievements([newest, oldest]).legendaryCerts).toBe(0);
  });

  it("recognizes a legacy 10/10 hard test without a question snapshot", () => {
    expect(computeAchievements([r(HARD_LABEL, 10)]).legendaryCerts).toBe(2);
  });

  it("uses saved correct answers instead of the score when a question snapshot exists", () => {
    const row = r(EASY_LABEL, 10, qs([1, 1, 0, 0]));
    expect(countCorrectAnswers(row)).toBe(2);
    expect(computeAchievements([row]).easyCerts).toBe(0);
  });

  it("keeps max-streak calculation available for result summaries", () => {
    expect(maxStreak(qs([1, 1, 1, 1, 0, 1, 1, 1, 1, 0]))).toBe(4);
  });
});
