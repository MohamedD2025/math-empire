export const FEEDBACK_TYPE_OPTIONS = [
  { value: "general", label: "ملاحظات عامة" },
  { value: "feature", label: "طلب إضافة ميزة" },
  { value: "bug", label: "الإبلاغ عن مشكلة" },
  { value: "ai_mody", label: "الذكاء الاصطناعي / MODY" },
  { value: "community", label: "المجتمع" },
  { value: "other", label: "أخرى" },
] as const;

// Every user-facing route in the app, including account and teacher pages.
// Profile detail pages are represented separately from the signed-in user's profile.
export const FEEDBACK_PAGE_OPTIONS = [
  { value: "page_tests", label: "الاختبارات" },
  { value: "page_lessons", label: "الدرس في نقط" },
  { value: "page_community", label: "المجتمع" },
  { value: "page_group_chat", label: "الدردشة الجماعية" },
  { value: "page_videos", label: "الفيديوهات" },
  { value: "page_models", label: "النماذج الاسترشادية" },
  { value: "page_important_points", label: "أهم 50 نقطة في المنهج" },
  { value: "page_mody", label: "MODY" },
  { value: "page_profile", label: "بروفايلي" },
  { value: "page_student_profile", label: "الملفات الشخصية للطلاب" },
  { value: "page_history", label: "السجل" },
  { value: "page_leaderboard", label: "لوحة المتصدرين" },
  { value: "page_feedback", label: "إرسال ملاحظات" },
  { value: "page_teacher", label: "المدرس" },
  { value: "page_top_students", label: "ازاي تبقى من الأوائل" },
  { value: "page_about", label: "عن المنصة" },
  { value: "page_auth", label: "تسجيل الدخول وإنشاء الحساب" },
] as const;

export function getFeedbackCategoryLabel(value: string): string {
  const typeOption = FEEDBACK_TYPE_OPTIONS.find((option) => option.value === value);
  if (typeOption) return typeOption.label;
  const pageOption = FEEDBACK_PAGE_OPTIONS.find((option) => option.value === value);
  return pageOption?.label ?? "أخرى";
}

export const FEEDBACK_AREAS = [
  { id: "tests", label: "الاختبارات والأسئلة" },
  { id: "mody", label: "MODY والشرح الذكي" },
  { id: "lessons", label: "الدروس والمحتوى التعليمي" },
  { id: "videos", label: "الفيديوهات" },
  { id: "models", label: "النماذج الاسترشادية" },
  { id: "tips", label: "أهم 50 نقطة والتريكات" },
  { id: "community", label: "المجتمع والتواصل" },
  { id: "rewards", label: "النقاط والشهادات والتحديات" },
  { id: "performance", label: "السرعة والأداء على الهاتف" },
  { id: "design", label: "التصميم وسهولة الاستخدام" },
  { id: "stability", label: "الاستقرار وخلو التطبيق من الأخطاء" },
] as const;

export type FeedbackAreaId = (typeof FEEDBACK_AREAS)[number]["id"];
export type FeedbackRatings = Record<FeedbackAreaId, number | null | undefined>;
export type SavedFeedbackRatings = Record<FeedbackAreaId, number | null>;

export type AppReviewPayload = {
  version: 1;
  ratings: SavedFeedbackRatings;
  comment: string;
};

const REVIEW_FORMAT = "math-empire-app-review-v1";

export function serializeAppReview(ratings: FeedbackRatings, comment: string) {
  return JSON.stringify({
    format: REVIEW_FORMAT,
    ratings,
    comment: comment.trim(),
  });
}

export function parseAppReview(value: string): AppReviewPayload | null {
  try {
    const parsed: unknown = JSON.parse(value);
    if (!parsed || typeof parsed !== "object") return null;
    const record = parsed as Record<string, unknown>;
    if (record.format !== REVIEW_FORMAT || !record.ratings || typeof record.ratings !== "object") {
      return null;
    }

    const rawRatings = record.ratings as Record<string, unknown>;
    const ratings = {} as SavedFeedbackRatings;
    for (const area of FEEDBACK_AREAS) {
      const rating = rawRatings[area.id];
      if (!(area.id in rawRatings)) return null;
      if (
        rating !== null &&
        (!Number.isInteger(rating) || Number(rating) < 1 || Number(rating) > 5)
      ) {
        return null;
      }
      ratings[area.id] = rating as number | null;
    }

    return {
      version: 1,
      ratings,
      comment: typeof record.comment === "string" ? record.comment : "",
    };
  } catch {
    return null;
  }
}
