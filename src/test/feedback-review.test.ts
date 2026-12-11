import { describe, expect, it } from "vitest";
import {
  FEEDBACK_AREAS,
  parseAppReview,
  serializeAppReview,
  type FeedbackRatings,
} from "@/lib/feedback-review";

describe("structured app feedback", () => {
  const ratings = Object.fromEntries(
    FEEDBACK_AREAS.map((area, index) => [area.id, index % 5 + 1]),
  ) as FeedbackRatings;

  it("round-trips all section ratings and the optional comment", () => {
    const serialized = serializeAppReview(ratings, "التطبيق ممتاز");
    expect(parseAppReview(serialized)).toEqual({
      version: 1,
      ratings,
      comment: "التطبيق ممتاز",
    });
  });

  it("preserves sections the user has not tried", () => {
    const partial = { ...ratings, videos: null };
    expect(parseAppReview(serializeAppReview(partial, ""))?.ratings.videos).toBeNull();
  });

  it("does not treat legacy plain-text feedback as a structured review", () => {
    expect(parseAppReview("التطبيق جميل جدًا")).toBeNull();
  });

  it("rejects invalid or incomplete rating payloads", () => {
    expect(parseAppReview('{"format":"math-empire-app-review-v1","ratings":{},"comment":""}')).toBeNull();
    const invalid = { ...ratings, tests: 6 };
    expect(parseAppReview(serializeAppReview(invalid, ""))).toBeNull();
  });
});
