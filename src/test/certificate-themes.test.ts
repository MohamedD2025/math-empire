import { describe, expect, it } from "vitest";
import { wrapCertificateText } from "@/lib/certificate-themes";

describe("certificate text layout", () => {
  it("wraps long Arabic certificate reasons without losing words", () => {
    const text = "للإجابة عن خمسة أسئلة متتالية من المستوى الصعب إجابة صحيحة";
    const lines = wrapCertificateText(text, 18, (line) => line.length);

    expect(lines.length).toBeGreaterThan(1);
    expect(lines.join(" ")).toBe(text);
    expect(lines.every((line) => line.length <= 18)).toBe(true);
  });

  it("returns no lines for empty text and keeps short text on one line", () => {
    expect(wrapCertificateText("   ", 20, (line) => line.length)).toEqual([]);
    expect(wrapCertificateText("شهادة تفوق", 20, (line) => line.length)).toEqual(["شهادة تفوق"]);
  });
});
