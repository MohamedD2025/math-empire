import { describe, expect, it } from "vitest";
import {
  FEEDBACK_AREAS,
  FEEDBACK_PAGE_OPTIONS,
  FEEDBACK_TYPE_OPTIONS,
  getFeedbackCategoryLabel,
  parseAppReview,
  serializeAppReview,
  type FeedbackRatings,
} from "@/lib/feedback-review";

describe("structured app feedback", () => {
  const ratings = Object.fromEntries(
    FEEDBACK_AREAS.map((area, index) => [area.id, (index % 5) + 1]),
  ) as FeedbackRatings;

  it("offers every user-facing app page in the feedback details options", () => {
    expect(FEEDBACK_PAGE_OPTIONS.map((option) => option.value)).toEqual([
      "page_tests",
      "page_lessons",
      "page_community",
      "page_group_chat",
      "page_videos",
      "page_models",
      "page_important_points",
      "page_mody",
      "page_profile",
      "page_student_profile",
      "page_history",
      "page_leaderboard",
      "page_feedback",
      "page_teacher",
      "page_top_students",
      "page_about",
      "page_auth",
    ]);
    expect(getFeedbackCategoryLabel("page_group_chat")).toBe("الدردشة الجماعية");
  });

  it("keeps existing feedback type labels compatible", () => {
    expect(FEEDBACK_TYPE_OPTIONS.map((option) => option.value)).toContain("general");
    expect(getFeedbackCategoryLabel("bug")).toBe("الإبلاغ عن مشكلة");
    expect(getFeedbackCategoryLabel("unknown-value")).toBe("أخرى");
  });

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
    expect(
      parseAppReview('{"format":"math-empire-app-review-v1","ratings":{},"comment":""}'),
    ).toBeNull();
    const invalid = { ...ratings, tests: 6 };
    expect(parseAppReview(serializeAppReview(invalid, ""))).toBeNull();
  });
});
