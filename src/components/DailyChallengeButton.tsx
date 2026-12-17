import { lazy, Suspense, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CheckCircle2, Loader2, Target } from "lucide-react";
import { toast } from "sonner";
import { useSession } from "@/hooks/useSession";
import { QuestionText } from "@/components/QuestionText";

const QuestionDiagrams = lazy(() =>
  import("@/components/QuestionDiagrams").then((module) => ({
    default: module.QuestionDiagrams,
  })),
);

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getDailyHardChallenge, submitDailyHardChallenge } from "@/lib/daily-challenge.functions";

export function DailyChallengeButton() {
  const { session } = useSession();
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [wrongAnswer, setWrongAnswer] = useState(false);
  const queryClient = useQueryClient();
  const loadChallenge = useServerFn(getDailyHardChallenge);
  const submitAnswer = useServerFn(submitDailyHardChallenge);
  const queryKey = ["daily-hard-challenge", session?.user.id] as const;

  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey,
    queryFn: () => loadChallenge(),
    enabled: Boolean(session) && open,
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  function openChallenge() {
    setSelected(null);
    setWrongAnswer(false);
    setOpen(true);
  }

  async function submit() {
    if (!data?.question || selected === null || submitting || data.completed || data.locked) return;
    setSubmitting(true);
    setWrongAnswer(false);
    try {
      const result = await submitAnswer({
        data: {
          questionId: data.question.id,
          selected: data.question.options[selected] ?? "",
        },
      });

      queryClient.setQueryData(queryKey, {
        ...data,
        completed: result.completed,
        locked: result.locked,
        attemptsRemaining: result.attemptsRemaining,
      });

      if (result.correct && result.completed) {
        setSelected(null);
        await queryClient.invalidateQueries({ queryKey: ["my_points"] });
        if (result.awarded > 0) {
          toast.success("برافو! كسبت 20 نقطة من التحدي اليومي.");
        }
      } else {
        setSelected(null);
        setWrongAnswer(true);
      }
    } catch {
      toast.error("حصلت مشكلة أثناء تسجيل إجابتك. جرّب تاني.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <>
      <button
        type="button"
        aria-label={data?.completed ? "التحدي اليومي مكتمل" : "التحدي اليومي"}
        title={data?.completed ? "أكملت التحدي اليومي" : "التحدي اليومي"}
        onClick={() => void openChallenge()}
        className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-border/60 bg-card/70 text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"
      >
        {data?.completed ? (
          <CheckCircle2 className="h-5 w-5 text-emerald-500" aria-hidden="true" />
        ) : (
          <Target className="h-5 w-5" aria-hidden="true" />
        )}
      </button>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent dir="rtl" className="max-h-[90dvh] max-w-xl overflow-y-auto">
          <DialogHeader className="text-right">
            <DialogTitle className="flex items-center gap-2">
              {data?.completed ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-500" />
              ) : (
                <Target className="h-5 w-5 text-primary" />
              )}
              التحدي اليومي
            </DialogTitle>
            <DialogDescription>
              سؤال واحد من المستوى الصعب من أي وحدة في المنهج. الإجابة الصحيحة تكسبك 20 نقطة. مسموح
              بمحاولتين خاطئتين فقط في اليوم.
            </DialogDescription>
          </DialogHeader>

          {isLoading || (isFetching && !data) ? (
            <div className="flex min-h-36 items-center justify-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-5 w-5 animate-spin" />
              جارٍ تجهيز سؤال التحدي...
            </div>
          ) : isError || !data ? (
            <div className="space-y-3 py-5 text-center">
              <p className="text-sm text-destructive">تعذّر تحميل التحدي اليومي.</p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="rounded-md bg-primary px-4 py-2 text-sm text-primary-foreground"
              >
                حاول مرة أخرى
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="rounded-full bg-destructive/10 px-3 py-1 font-semibold text-destructive">
                  المستوى الصعب
                </span>
                <span className="rounded-full bg-primary/10 px-3 py-1 text-primary">
                  {data.question.lesson}
                </span>
                <span className="ms-auto rounded-full bg-amber-500/10 px-3 py-1 font-semibold text-amber-500">
                  +20 نقطة
                </span>
              </div>

              <div className="flex items-center justify-between gap-2 rounded-lg border border-border bg-muted/40 px-3 py-2 text-sm">
                <span className="font-medium text-muted-foreground">
                  المحاولات الخاطئة المتبقية
                </span>
                <span className="font-black tabular-nums text-primary">
                  {data.attemptsRemaining}/2
                </span>
              </div>

              <div className="rounded-xl border border-border bg-card/70 p-4 text-base leading-8">
                <QuestionText text={data.question.text} />
                {data.question.diagrams?.length ? (
                  <Suspense fallback={null}>
                    <QuestionDiagrams diagrams={data.question.diagrams} />
                  </Suspense>
                ) : null}
              </div>

              <div className="space-y-2" role="radiogroup" aria-label="اختيارات التحدي اليومي">
                {data.question.options.map((option, index) => (
                  <button
                    key={index}
                    type="button"
                    role="radio"
                    aria-checked={selected === index}
                    disabled={data.completed || data.locked || submitting}
                    onClick={() => {
                      setSelected(index);
                      setWrongAnswer(false);
                    }}
                    className={
                      "flex w-full items-start gap-3 rounded-lg border p-3 text-start text-sm transition-colors disabled:cursor-default " +
                      (selected === index
                        ? "border-primary bg-primary/10 text-foreground"
                        : "border-border bg-background hover:border-primary/50")
                    }
                  >
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current text-xs font-semibold">
                      {String.fromCharCode(65 + index)}
                    </span>
                    <span className="min-w-0 flex-1 leading-7">
                      <QuestionText text={option} />
                    </span>
                  </button>
                ))}
              </div>

              {wrongAnswer && (
                <p
                  role="alert"
                  className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive"
                >
                  {data.locked
                    ? "إجابتان غير صحيحتين! انتهت محاولاتك في تحدي النهارده. جرّب سؤال جديد بكرة."
                    : "إجابة غير صحيحة! فاضلك محاولة واحدة بس."}
                </p>
              )}

              {data.completed ? (
                <div className="flex items-center gap-2 rounded-lg bg-emerald-500/10 px-4 py-3 text-sm font-semibold text-emerald-500">
                  <CheckCircle2 className="h-5 w-5" />
                  <span>أكملت تحدي النهارده وحصلت على مكافأتك. التحدي الجديد بكرة!</span>
                </div>
              ) : data.locked ? (
                <div className="rounded-lg bg-destructive/10 px-4 py-3 text-sm font-semibold text-destructive">
                  استهلكت المحاولتين المتاحتين. التحدي الجديد متاح بكرة.
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void submit()}
                  disabled={selected === null || submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-lg bg-primary px-4 py-3 text-sm font-semibold text-primary-foreground disabled:opacity-50"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  {submitting ? "جارٍ التحقق..." : "تحقق من الإجابة"}
                </button>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </>
  );
}
