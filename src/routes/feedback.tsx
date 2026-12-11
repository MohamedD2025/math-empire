import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Star, CheckCircle2, ClipboardCheck } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";
import {
  FEEDBACK_AREAS,
  FEEDBACK_PAGE_OPTIONS,
  FEEDBACK_TYPE_OPTIONS,
  serializeAppReview,
  type FeedbackAreaId,
  type FeedbackRatings,
} from "@/lib/feedback-review";

export const Route = createFileRoute("/feedback")({
  head: () => ({
    meta: [
      { title: "تقييم التطبيق | Math Empire" },
      { name: "description", content: "قيّم جميع أقسام Math Empire وساعدنا على تطوير تجربة أفضل." },
      { property: "og:title", content: "تقييم التطبيق | Math Empire" },
      { property: "og:description", content: "شاركنا تقييمك لكل أقسام Math Empire." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: FeedbackPage,
});

const RATING_LABELS = ["", "ضعيف جدًا", "ضعيف", "مقبول", "جيد", "ممتاز"];

const emptyRatings = (): FeedbackRatings =>
  Object.fromEntries(FEEDBACK_AREAS.map((area) => [area.id, undefined])) as FeedbackRatings;

function RatingStars({
  value,
  onChange,
  label,
  compact = false,
}: {
  value: number;
  onChange: (value: number) => void;
  label: string;
  compact?: boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <div className="flex items-center gap-0.5" role="radiogroup" aria-label={label} dir="ltr">
        {[1, 2, 3, 4, 5].map((number) => (
          <button
            key={number}
            type="button"
            role="radio"
            aria-checked={value === number}
            aria-label={`${label}: ${number} من 5`}
            onClick={() => onChange(number)}
            className={`rounded-md p-1 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60 ${compact ? "" : "sm:p-1.5"}`}
          >
            <Star
              className={`${compact ? "h-5 w-5" : "h-6 w-6 sm:h-7 sm:w-7"} transition-colors ${
                number <= value ? "fill-[#f5c451] text-[#d49a20]" : "text-muted-foreground/35"
              }`}
            />
          </button>
        ))}
      </div>
      <span className="min-w-16 text-xs text-muted-foreground">
        {value ? RATING_LABELS[value] : "اختار تقييمًا"}
      </span>
    </div>
  );
}

function FeedbackPage() {
  const { session, loading, user } = useSession();
  const navigate = useNavigate();
  const [overallRating, setOverallRating] = useState(0);
  const [ratings, setRatings] = useState<FeedbackRatings>(emptyRatings);
  const [category, setCategory] = useState<string>("general");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [loading, session, navigate]);

  const answeredCount = useMemo(
    () => FEEDBACK_AREAS.filter((area) => ratings[area.id] !== undefined).length,
    [ratings],
  );
  const progress = Math.round((answeredCount / FEEDBACK_AREAS.length) * 100);

  function updateRating(id: FeedbackAreaId, value: number | null) {
    setRatings((current) => ({ ...current, [id]: value }));
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!user) return;
    if (overallRating < 1 || overallRating > 5) {
      setError("اختار تقييمك العام للتطبيق من نجمة إلى 5 نجوم.");
      return;
    }
    if (answeredCount !== FEEDBACK_AREAS.length) {
      setError("قيّم كل قسم أو اختار «لم أستخدمه» للأقسام التي لم تجربها.");
      return;
    }

    const feedbackText = serializeAppReview(ratings, comment);
    if (feedbackText.length > 5000) {
      setError("التعليق طويل جدًا. اختصره قليلًا وحاول مرة أخرى.");
      return;
    }

    setBusy(true);
    try {
      const { error: insertError } = await supabase.from("feedback").insert({
        user_id: user.id,
        rating: overallRating,
        feedback_text: feedbackText,
        category,
      });
      if (insertError) throw insertError;

      setDone(true);
      setOverallRating(0);
      setRatings(emptyRatings());
      setComment("");
      setCategory("general");
    } catch {
      setError("تعذّر إرسال التقييم. تأكد من اتصال الإنترنت وحاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-3xl px-4 py-7 text-start sm:px-5 sm:py-10">
        <div className="flex items-start gap-3">
          <div className="rounded-xl bg-primary/10 p-3 text-primary">
            <ClipboardCheck className="h-6 w-6" />
          </div>
          <div>
            <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              تقييم شامل للتطبيق
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              قيّم كل جزء في Math Empire؛ رأيك بيساعدنا نعرف إيه اللي شغال كويس وإيه اللي محتاج
              تطوير.
            </p>
          </div>
        </div>

        {done ? (
          <div className="mt-7 rounded-2xl border border-border bg-card/60 p-7 text-center sm:p-9">
            <CheckCircle2 className="mx-auto h-12 w-12 text-primary" />
            <h2 className="mt-4 text-xl font-semibold">شكرًا لمشاركتك!</h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-muted-foreground">
              تم إرسال تقييمك الشامل بنجاح. كل تقييم بيوصلنا بيساعدنا نحسّن Math Empire.
            </p>
            <button
              type="button"
              onClick={() => setDone(false)}
              className="mt-5 rounded-lg border border-border px-4 py-2 text-sm font-medium hover:bg-secondary"
            >
              إرسال تقييم آخر
            </button>
          </div>
        ) : (
          <form onSubmit={submit} className="mt-7 space-y-5">
            <section className="rounded-2xl border border-border bg-card/60 p-4 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-semibold">تقييمك العام لـ Math Empire</h2>
                  <p className="mt-1 text-xs text-muted-foreground">التقييم العام مطلوب</p>
                </div>
                <span className="text-sm font-semibold text-primary">
                  {overallRating ? `${overallRating} من 5` : "اختار تقييمك"}
                </span>
              </div>
              <div className="mt-3">
                <RatingStars
                  value={overallRating}
                  onChange={setOverallRating}
                  label="التقييم العام للتطبيق"
                />
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card/60 p-4 sm:p-6">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="font-semibold">قيّم أقسام التطبيق</h2>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    اختار من نجمة إلى 5 لكل قسم، أو «لم أستخدمه» لو لسه مجربتوش.
                  </p>
                </div>
                <span className="text-xs font-semibold tabular-nums text-primary">
                  {answeredCount}/{FEEDBACK_AREAS.length}
                </span>
              </div>
              <div
                className="mt-3 h-1.5 overflow-hidden rounded-full bg-secondary"
                role="progressbar"
                aria-label="تقدم التقييم"
                aria-valuemin={0}
                aria-valuemax={FEEDBACK_AREAS.length}
                aria-valuenow={answeredCount}
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-200"
                  style={{ width: `${progress}%` }}
                />
              </div>

              <div className="mt-4 divide-y divide-border">
                {FEEDBACK_AREAS.map((area, index) => {
                  const value = ratings[area.id];
                  return (
                    <div
                      key={area.id}
                      className="flex flex-col gap-2.5 py-4 first:pt-1 last:pb-1 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                    >
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs text-muted-foreground">
                          {index + 1}
                        </span>
                        <span className="text-sm font-medium">{area.label}</span>
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
                        <RatingStars
                          compact
                          value={value ?? 0}
                          onChange={(next) => updateRating(area.id, next)}
                          label={area.label}
                        />
                        <button
                          type="button"
                          aria-pressed={value === null}
                          onClick={() => updateRating(area.id, null)}
                          className={`rounded-md border px-2.5 py-1.5 text-xs transition-colors ${
                            value === null
                              ? "border-primary bg-primary/10 font-semibold text-primary"
                              : "border-border text-muted-foreground hover:bg-secondary"
                          }`}
                        >
                          لم أستخدمه
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            <section className="rounded-2xl border border-border bg-card/60 p-4 sm:p-6">
              <h2 className="font-semibold">تفاصيل إضافية</h2>
              <div className="mt-4">
                <label htmlFor="fb-cat" className="text-sm font-medium">
                  نوع الملاحظة أو الصفحة المتعلقة بها
                  <span className="me-1 text-xs text-muted-foreground">(اختياري)</span>
                </label>
                <select
                  id="fb-cat"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2.5 text-sm text-foreground outline-none focus:ring-2 focus:ring-primary/50"
                >
                  <optgroup label="نوع الملاحظة">
                    {FEEDBACK_TYPE_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="صفحات الموقع">
                    {FEEDBACK_PAGE_OPTIONS.map((item) => (
                      <option key={item.value} value={item.value}>
                        {item.label}
                      </option>
                    ))}
                  </optgroup>
                </select>
              </div>
              <div className="mt-4">
                <div className="flex items-center justify-between gap-2">
                  <label htmlFor="fb-text" className="text-sm font-medium">
                    اقتراحاتك أو المشاكل اللي قابلتك
                    <span className="me-1 text-xs text-muted-foreground">(اختياري)</span>
                  </label>
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {comment.length}/3500
                  </span>
                </div>
                <textarea
                  id="fb-text"
                  dir="auto"
                  rows={5}
                  maxLength={3500}
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  placeholder="إيه أكتر حاجة عجبتك؟ وإيه اللي تحب نطوره أو نضيفه؟"
                  className="mt-2 w-full resize-y rounded-lg border border-border bg-background px-3 py-3 text-start text-sm leading-7 text-foreground placeholder:text-muted-foreground outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
            </section>

            {error && (
              <p
                role="alert"
                className="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
              >
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy ? "جارٍ إرسال تقييمك..." : "إرسال التقييم الشامل"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
