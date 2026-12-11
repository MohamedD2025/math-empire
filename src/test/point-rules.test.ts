import { describe, expect, it } from "vitest";
import { applyWrongAnswerPenalty } from "@/lib/point-rules";

describe("wrong-answer point penalty", () => {
  it("does not deduct points in the hard level", () => {
    expect(applyWrongAnswerPenalty("hard", 50)).toEqual({ total: 50, deducted: 0 });
  });

  it("does not deduct points at or below the 20-point minimum", () => {
    expect(applyWrongAnswerPenalty("easy", 20)).toEqual({ total: 20, deducted: 0 });
    expect(applyWrongAnswerPenalty("medium", 12)).toEqual({ total: 12, deducted: 0 });
  });

  it("deducts two points for easy and medium answers above the minimum", () => {
    expect(applyWrongAnswerPenalty("easy", 25)).toEqual({ total: 23, deducted: 2 });
    expect(applyWrongAnswerPenalty("medium", 42)).toEqual({ total: 40, deducted: 2 });
  });

  it("never lowers the balance below 20 points", () => {
    expect(applyWrongAnswerPenalty("easy", 21)).toEqual({ total: 20, deducted: 1 });
    expect(applyWrongAnswerPenalty("medium", 22)).toEqual({ total: 20, deducted: 2 });
  });
});
