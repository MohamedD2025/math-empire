import { describe, expect, it } from "vitest";
import {
  COMPREHENSIVE_EXAM_DURATION_SECONDS,
  COMPREHENSIVE_EXAM_QUESTION_COUNT,
  scoreComprehensiveExam,
  selectComprehensiveExamQuestions,
  type ComprehensiveExamQuestion,
  type ComprehensiveExamLevel,
} from "@/lib/comprehensive-exam.rules";

function makeQuestion(
  id: number,
  level: ComprehensiveExamLevel,
  unit: number,
): ComprehensiveExamQuestion {
  return {
    id,
    key: level + ":" + id,
    level,
    unit,
    lesson: unit + "-1 درس تجريبي",
    text: "سؤال " + level + " " + id,
    options: ["اختيار 1", "اختيار 2", "اختيار 3", "اختيار 4"],
    answer: id % 4,
  };
}

describe("comprehensive exam setup", () => {
  const pool = (["easy", "medium", "hard"] as const).flatMap((level) =>
    Array.from({ length: 12 }, (_, index) => makeQuestion(index + 1, level, (index % 4) + 1)),
  );

  it("uses 24 questions and a 30-minute timer", () => {
    expect(COMPREHENSIVE_EXAM_QUESTION_COUNT).toBe(24);
    expect(COMPREHENSIVE_EXAM_DURATION_SECONDS).toBe(1800);
  });

  it("selects eight different questions from each difficulty and covers all units", () => {
    const selected = selectComprehensiveExamQuestions(pool, 24, () => 0.42);
    expect(selected).toHaveLength(24);
    expect(new Set(selected.map((question) => question.key)).size).toBe(24);

    for (const level of ["easy", "medium", "hard"] as const) {
      const levelQuestions = selected.filter((question) => question.level === level);
      expect(levelQuestions).toHaveLength(8);
      expect(new Set(levelQuestions.map((question) => question.unit))).toEqual(
        new Set([1, 2, 3, 4]),
      );
    }
  });

  it("keeps the correct answer attached when options are shuffled", () => {
    const selected = selectComprehensiveExamQuestions(pool, 24);
    for (const question of selected) {
      expect(question.options[question.answer]).toBe("اختيار " + ((question.id % 4) + 1));
    }
  });

  it("scores correct, incorrect, and unanswered questions separately", () => {
    const questions = [
      makeQuestion(1, "easy", 1),
      makeQuestion(2, "medium", 2),
      makeQuestion(3, "hard", 3),
    ];
    const result = scoreComprehensiveExam(questions, {
      "easy:1": 1,
      "medium:2": 0,
    });

    expect(result).toEqual({
      correct: 1,
      incorrect: 1,
      unanswered: 1,
      total: 3,
      percentage: 33,
    });
  });
});
