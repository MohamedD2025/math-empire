import { describe, expect, it } from "vitest";
import { cleanModyResponse } from "@/lib/mody-response";

describe("cleanModyResponse", () => {
  it("converts LaTeX wrappers and common operators into readable math", () => {
    const cleaned = cleanModyResponse("$$x^2 - 5x + 6 = 0$$ \\implies \\frac{x+1}{2} \\times 3");

    expect(cleaned).toBe("x^2 - 5x + 6 = 0 إذن (x+1)/2 × 3");
    expect(cleaned).not.toContain("$");
    expect(cleaned).not.toContain("\\");
  });

  it("keeps Arabic explanations and cleans square roots and inequality commands", () => {
    expect(cleanModyResponse("إذن \\sqrt{x+1} \\leq 4")).toBe("إذن √(x+1) <= 4");
  });

  it("replaces ellipsis commands and uncommon math arrows with clear words", () => {
    expect(cleanModyResponse("x \\dots y \\implies z")).toBe("x ... y إذن z");
    expect(cleanModyResponse("a ⇒ b")).toBe("a إذن b");
  });
});