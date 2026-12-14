import { describe, expect, it } from "vitest";
import {
  buildUnitTestPool,
  deduplicateBankQuestions,
  mapTeacherQuestionForTest,
  selectAttemptQuestions,
  selectDiverseQuestions,
} from "@/lib/test-question-pool";

const question = (id: number, lesson: string, text = "سؤال " + id) => ({
  id,
  lesson,
  text,
  options: ["A", "B", "C", "D"],
  answer: 0,
});

describe("teacher questions in test pools", () => {
  it("keeps the saved diagram when mapping a database question for a test", () => {
    const diagram = { image: "data:image/png;base64,AAAA", alt: "مثلث كامل" };
    const mapped = mapTeacherQuestionForTest({
      id: 81,
      lesson: "3-2 التشابه",
      text: "أوجد طول الضلع المجهول",
      options: ["2", "3", "4", "5"],
      answer: 2,
      diagrams: [diagram],
    });

    expect(mapped.id).toBe(-81);
    expect(mapped.diagrams).toEqual([diagram]);
  });

  it("includes imported teacher questions in the selected unit's test pool", () => {
    const builtIn = [
      { id: 1, lesson: "2-1 جبر", text: "قديم", options: ["1", "2", "3", "4"], answer: 0 },
      { id: 2, lesson: "3-1 هندسة", text: "أساسي", options: ["1", "2", "3", "4"], answer: 1 },
    ];
    const imported = mapTeacherQuestionForTest({
      id: 81,
      lesson: "3-2 التشابه",
      text: "سؤال بصورة",
      options: ["1", "2", "3", "4"],
      answer: 3,
      diagrams: [{ image: "data:image/png;base64,AAAA", alt: "شكل هندسي" }],
    });

    const pool = buildUnitTestPool(3, builtIn, [imported]);
    expect(pool.map((item) => item.id)).toEqual([2, -81]);
    expect(pool[1]?.diagrams?.[0]?.alt).toBe("شكل هندسي");
  });

  it("accepts two to four answer choices so teacher tests can keep their original format", () => {
    const twoChoices = { ...question(5, "1-1"), options: ["نعم", "لا"] };
    expect(deduplicateBankQuestions([twoChoices]).map((item) => item.id)).toEqual([5]);
  });

  it("removes duplicate prompts despite small formatting differences", () => {
    const builtIn = [question(1, "1-1", "ما قيمة x²؟")];
    const imported = [question(-81, "1-1", "ما قيمة x^2 ؟")];

    expect(buildUnitTestPool(1, builtIn, imported).map((item) => item.id)).toEqual([1]);
  });

  it("prefers a duplicate version that preserves its diagram", () => {
    const plain = question(1, "1-1", "أوجد طول الضلع");
    const illustrated = {
      ...question(-81, "1-1", "أوجد طول الضلع"),
      diagrams: [{ image: "data:image/png;base64,AAAA", alt: "مثلث" }],
    };

    expect(deduplicateBankQuestions([plain, illustrated])[0]?.id).toBe(-81);
  });

  it("filters invalid answer indexes, incomplete choices, and duplicate answer choices", () => {
    const valid = question(1, "1-1");
    const invalidAnswer = { ...question(2, "1-1"), answer: 5 };
    const duplicateOptions = { ...question(3, "1-1"), options: ["A", "A", "B", "C"] };
    const tooManyChoices = { ...question(4, "1-1"), options: ["A", "B", "C", "D", "E"] };

    expect(
      deduplicateBankQuestions([valid, invalidAnswer, duplicateOptions, tooManyChoices]).map((item) => item.id),
    ).toEqual([1]);
  });
});

describe("requested test questions", () => {
  const builtIn = [
    { id: 1, lesson: "1-1", text: "Built-in one", options: ["A", "B"], answer: 0 },
    { id: 2, lesson: "1-2", text: "Built-in two", options: ["A", "B"], answer: 1 },
  ];
  const teacher = [
    { id: -81, lesson: "1-1", text: "Teacher one", options: ["A", "B"], answer: 1 },
    { id: -82, lesson: "1-2", text: "Teacher two", options: ["A", "B"], answer: 0 },
  ];

  it("returns only the requested questions in the exact attempt order", () => {
    const selected = selectAttemptQuestions([-82, 2, -81], builtIn, teacher);
    expect(selected.map((item) => item.id)).toEqual([-82, 2, -81]);
  });

  it("omits unavailable ids so the server can reject an incomplete attempt", () => {
    const selected = selectAttemptQuestions([1, -999], builtIn, teacher);
    expect(selected.map((item) => item.id)).toEqual([1]);
  });

  it("spreads one test across lessons before repeating a lesson", () => {
    const pool = [
      question(1, "1-1"), question(2, "1-1"), question(3, "1-1"),
      question(4, "1-2"), question(5, "1-2"), question(6, "1-2"),
      question(7, "1-3"), question(8, "1-3"), question(9, "1-3"),
    ];
    const selected = selectDiverseQuestions(pool, 3, [], () => 0);
    expect(new Set(selected.map((item) => item.lesson)).size).toBe(3);
  });

  it("avoids the last attempt's questions when enough fresh questions remain", () => {
    const pool = Array.from({ length: 20 }, (_, index) => question(index + 1, "1-1"));
    const selected = selectDiverseQuestions(pool, 5, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], () => 0);
    expect(selected.every((item) => item.id > 10)).toBe(true);
  });

  it("relaxes older history only when needed to fill the test", () => {
    const pool = Array.from({ length: 10 }, (_, index) => question(index + 1, "1-1"));
    const selected = selectDiverseQuestions(pool, 10, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10], () => 0);
    expect(selected).toHaveLength(10);
    expect(new Set(selected.map((item) => item.id)).size).toBe(10);
  });
});
