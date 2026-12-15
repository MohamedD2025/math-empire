import { describe, expect, it } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

import { QuestionText } from "@/components/QuestionText";

describe("QuestionText superscript rendering", () => {
  it("renders unicode superscript y as a styled exponent in Arabic questions", () => {
    const html = renderToStaticMarkup(
      <QuestionText text="إذا كان 3ʸ = 2، فما قيمة 9ʸ؟" />,
    );

    expect(html.match(/<sup/g)).toHaveLength(2);
    expect(html.match(/<sup[^>]*>y<\/sup>/g)).toHaveLength(2);
  });
});
