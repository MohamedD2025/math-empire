import { describe, expect, it } from "vitest";
import {
  buildUnitTestPool,
  mapTeacherQuestionForTest,
  selectAttemptQuestions,
} from "@/lib/test-question-pool";

describe("teacher questions in test pools", () => {
  it("keeps the saved diagram when mapping a database question for a test", () => {
    const diagram = { image: "data:image/png;base64,AAAA", alt: "مثلث كامل" };
    const question = mapTeacherQuestionForTest({
      id: 81,
      lesson: "3-2 التشابه",
      text: "أوجد طول الضلع المجهول",
      options: ["2", "3", "4", "5"],
      answer: 2,
      diagrams: [diagram],
    });

    expect(question.id).toBe(-81);
    expect(question.diagrams).toEqual([diagram]);
  });

  it("replaces a matching built-in question with its image-enriched imported version", () => {
    const builtIn = [
      {
        id: 201,
        lesson: "2-1 الدالة التربيعية",
        text: "ما قيمة الدالة؟",
        options: ["1", "2", "3", "4"],
        answer: 0,
      },
    ];
    const imported = mapTeacherQuestionForTest({
      id: 145,
      lesson: "2-1 الدالة التربيعية",
      text: "ما قيمة الدالة؟",
      options: ["1", "2", "3", "4"],
      answer: 2,
      diagrams: [{ image: "data:image/png;base64,AAAA", alt: "رسم السؤال" }],
    });

    const pool = buildUnitTestPool(2, builtIn, [imported]);
    expect(pool.map((item) => item.id)).toEqual([-145]);
    expect(pool[0]?.answer).toBe(2);
    expect(pool[0]?.diagrams?.[0]?.alt).toBe("رسم السؤال");
  });

  it("keeps only the best image-enriched copy when teacher rows repeat a question", () => {
    const withoutImage = mapTeacherQuestionForTest({
      id: 146,
      lesson: "2-1 الدالة التربيعية",
      text: "سؤال مكرر",
      options: ["1", "2", "3", "4"],
      answer: 1,
    });
    const withImage = mapTeacherQuestionForTest({
      id: 147,
      lesson: "2-1 الدالة التربيعية",
      text: "سؤال مكرر",
      options: ["1", "2", "3", "4"],
      answer: 1,
      diagrams: [{ image: "data:image/png;base64,AAAA", alt: "صورة محفوظة" }],
    });

    const pool = buildUnitTestPool(2, [], [withoutImage, withImage]);
    expect(pool).toHaveLength(1);
    expect(pool[0]?.id).toBe(-147);
    expect(pool[0]?.diagrams?.[0]?.alt).toBe("صورة محفوظة");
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
    expect(selected.map((question) => question.id)).toEqual([-82, 2, -81]);
  });

  it("omits unavailable ids so the server can reject an incomplete attempt", () => {
    const selected = selectAttemptQuestions([1, -999], builtIn, teacher);
    expect(selected.map((question) => question.id)).toEqual([1]);
  });
});
