import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Star, CheckCircle2 } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";

export const Route = createFileRoute("/feedback")({
  head: () => ({
    meta: [
      { title: "Feedback | Math Empire" },
      { name: "description", content: "Rate Math Empire and share feedback to help improve it." },
      { property: "og:title", content: "Feedback | Math Empire" },
      {
        property: "og:description",
        content: "Share your rating and feedback with the Math Empire team.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: FeedbackPage,
});

const CATEGORIES = [
  { value: "general", label: "ملاحظات عامة" },
  { value: "feature", label: "طلب إضافة ميزة" },
  { value: "bug", label: "الإبلاغ عن مشكلة" },
  { value: "ai_mody", label: "الذكاء الاصطناعي / MODY" },
  { value: "community", label: "المجتمع" },
  { value: "other", label: "أخرى" },
] as const;

const LABELS = ["", "Poor", "Fair", "Good", "Very good", "Excellent"];

function FeedbackPage() {
  const { session, loading, user } = useSession();
  const navigate = useNavigate();
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [category, setCategory] = useState<string>("general");
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [loading, session, navigate]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    if (!user) return;
    if (rating < 1 || rating > 5) return setError("Please choose a rating from 1 to 5 stars.");
    const body = text.trim();
    if (body.length > 5000) return setError("Feedback must be under 5000 characters.");
    setBusy(true);
    const { error: err } = await supabase
      .from("feedback")
      .insert({ user_id: user.id, rating, feedback_text: body, category });
    setBusy(false);
    if (err) return setError("Couldn't send your feedback. Please try again.");
    setDone(true);
    setRating(0);
    setText("");
    setCategory("general");
  }

  const shown = hover || rating;

  return (
    <div className="min-h-screen">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-2xl px-5 py-10 text-start">
        <h1 className="font-display text-3xl font-semibold tracking-tight">إرسال ملاحظات</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          شاركنا رأيك في تجربة{" "}
          <bdi
            dir="ltr"
            className="inline-block whitespace-nowrap"
            style={{ unicodeBidi: "isolate" }}
          >
            Math Empire
          </bdi>
          .
        </p>

        {done ? (
          <div className="mt-8 rounded-xl border border-border bg-card/60 p-6 text-center">
            <CheckCircle2 className="mx-auto h-10 w-10 text-primary" />
            <p className="mt-3 text-base" dir="rtl">
              شكرًا لك على ملاحظاتك. تساعدنا ملاحظاتك على تحسين{" "}
              <bdi
                dir="ltr"
                className="inline-block whitespace-nowrap"
                style={{ unicodeBidi: "isolate" }}
              >
                Math Empire
              </bdi>
              .
            </p>
            <button
              onClick={() => setDone(false)}
              dir="rtl"
              className="mt-5 rounded-md px-3 py-2 text-sm text-muted-foreground hover:bg-secondary hover:text-foreground"
            >
              إرسال ملاحظات جديدة
            </button>
          </div>
        ) : (
          <form
            onSubmit={submit}
            className="mt-8 space-y-6 rounded-xl border border-border bg-card/60 p-5 sm:p-6"
          >
            <div>
              <label className="text-sm font-medium">تقييمك</label>
              <div
                className="mt-2 flex items-center gap-1"
                onMouseLeave={() => setHover(0)}
                role="radiogroup"
                aria-label="Rating"
              >
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={rating === n}
                    aria-label={`${n} star${n > 1 ? "s" : ""}`}
                    onMouseEnter={() => setHover(n)}
                    onClick={() => setRating(n)}
                    className="rounded p-1 transition-transform hover:scale-110 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary/60"
                  >
                    <Star
                      className={`h-8 w-8 transition-colors ${
                        n <= shown ? "fill-[#f5c451] text-[#f5c451]" : "text-muted-foreground/50"
                      }`}
                    />
                  </button>
                ))}
                <span className="ms-3 text-sm text-muted-foreground">
                  {shown ? LABELS[shown] : ""}
                </span>
              </div>
            </div>

            <div>
              <label htmlFor="fb-cat" className="text-sm font-medium">
                التصنيف
              </label>
              <select
                id="fb-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="mt-2 w-full rounded-md border border-border bg-background/60 px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="fb-text" className="text-sm font-medium">
                ملاحظاتك <span className="text-muted-foreground">(اختياري)</span>
              </label>
              <textarea
                id="fb-text"
                dir="auto"
                rows={6}
                maxLength={5000}
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder="شاركنا رأيك..."
                className="mt-2 w-full rounded-md border border-border bg-background/60 px-3 py-2 text-start text-sm leading-relaxed text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
              />
            </div>

            {error && <p className="text-sm text-destructive">{error}</p>}

            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50 sm:w-auto"
            >
              {busy ? "Sending…" : "إرسال الملاحظات"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}
