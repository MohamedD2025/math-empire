import { describe, expect, it } from "vitest";
import { filterVisibleStoragePaths } from "@/lib/storage-visibility";

describe("shared storage links", () => {
  it("signs only unique paths referenced by rows visible to the caller", () => {
    expect(
      filterVisibleStoragePaths(
        ["student-a/video.mp4", "student-b/hidden.pdf", "student-a/video.mp4"],
        ["student-a/video.mp4", null],
      ),
    ).toEqual(["student-a/video.mp4"]);
  });
});
