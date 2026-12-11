import { describe, expect, it } from "vitest";
import { splitManualQuestionText } from "@/lib/manual-question-text";

describe("splitManualQuestionText", () => {
  it("splits questions separated by six hyphens", () => {
    expect(
      splitManualQuestionText("السؤال الأول\n------\nالسؤال الثاني\n------\nالسؤال الثالث"),
    ).toEqual(["السؤال الأول", "السؤال الثاني", "السؤال الثالث"]);
  });

  it("ignores blank blocks and accepts separators with extra hyphens", () => {
    expect(
      splitManualQuestionText("\nالسؤال الأول\n\n------\n\n--------\nالسؤال الثاني\n"),
    ).toEqual(["السؤال الأول", "السؤال الثاني"]);
  });

  it("returns an empty list for empty input", () => {
    expect(splitManualQuestionText("  \n  ")).toEqual([]);
  });
});
