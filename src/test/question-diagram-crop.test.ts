import { describe, expect, it } from "vitest";
import { expandDiagramRegion } from "@/lib/question-pages";

describe("question diagram crop bounds", () => {
  it("adds enough space around all sides of the detected figure", () => {
    expect(
      expandDiagramRegion({
        x: 280,
        y: 350,
        width: 100,
        height: 80,
        alt: "مثلث",
      }),
    ).toEqual({
      x: 256,
      y: 326,
      width: 148,
      height: 128,
      alt: "مثلث",
    });
  });

  it("keeps the expanded crop inside the original page", () => {
    expect(
      expandDiagramRegion({
        x: 0,
        y: 0,
        width: 60,
        height: 70,
        alt: "رسم عند الحافة",
      }),
    ).toEqual({
      x: 0,
      y: 0,
      width: 84,
      height: 94,
      alt: "رسم عند الحافة",
    });
    expect(
      expandDiagramRegion({
        x: 900,
        y: 920,
        width: 100,
        height: 80,
        alt: "رسم عند الحافة",
      }),
    ).toEqual({
      x: 876,
      y: 896,
      width: 124,
      height: 104,
      alt: "رسم عند الحافة",
    });
  });
});
