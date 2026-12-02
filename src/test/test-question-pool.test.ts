import { describe, expect, it } from "vitest";
import { buildUnitTestPool, mapTeacherQuestionForTest } from "@/lib/test-question-pool";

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
