import { describe, expect, it } from "vitest";

import { isPreviewableImage } from "@/lib/community-files";

describe("community image previews", () => {
  it.each(["solution.png", "diagram.jpg", "GRAPH.JPEG"])("previews %s directly", (name) => {
    expect(isPreviewableImage(name)).toBe(true);
  });

  it.each(["lesson.pdf", "worksheet.docx", "scores.xlsx"])(
    "keeps %s as a file download",
    (name) => {
      expect(isPreviewableImage(name)).toBe(false);
    },
  );
});
