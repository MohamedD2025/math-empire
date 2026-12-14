import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import {
  CheckCircle2,
  Clock3,
  Crown,
  Gift,
  Loader2,
  LockKeyhole,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Trophy,
} from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/AppHeader";
import { QuestionDiagrams } from "@/components/QuestionDiagrams";
import { QuestionText } from "@/components/QuestionText";
import { useSession } from "@/hooks/useSession";
import { getVaultGameState, submitVaultAnswer } from "@/lib/vault-game.functions";
import { VAULT_QUESTION_COUNT, VAULT_REWARD_POINTS } from "@/lib/vault-game.rules";

export const Route = createFileRoute("/vault")({
  head: () => ({
    meta: [
      { title: "البنك | Math Empire" },
      {
        name: "description",
        content: "حل خمسة أسئلة رياضيات صعبة وافتح البنك لتحصل على 300 نقطة.",
      },
      { property: "og:title", content: "البنك | Math Empire" },
      { property: "og:description", content: "خمسة أسئلة صعبة تفصلك عن مكافأة 300 نقطة من البنك." },
      { property: "og:type", content: "website" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: VaultPage,
});

function formatRemaining(milliseconds: number) {
  const seconds = Math.max(0, Math.ceil(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainder = seconds % 60;
  return (
    String(hours).padStart(2, "0") +
    ":" +
    String(minutes).padStart(2, "0") +
    ":" +
    String(remainder).padStart(2, "0")
  );
}

function VaultPage() {
  const { session, loading } = useSession();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const loadVault = useServerFn(getVaultGameState);
  const sendAnswer = useServerFn(submitVaultAnswer);
  const queryKey = ["vault-game", session?.user.id] as const;

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [loading, session, navigate]);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey,
    queryFn: () => loadVault(),
    enabled: Boolean(session),
    staleTime: 15_000,
    refetchOnWindowFocus: false,
    refetchInterval: (query) =>
      query.state.data?.status === "locked" ||
      (query.state.data?.status === "completed" && Boolean(query.state.data.lockedUntil))
        ? 30_000
        : false,
  });

  useEffect(() => {
    setSelectedIndex(null);
  }, [data?.progress, data?.status]);

  useEffect(() => {
    if (data?.status !== "locked" && data?.status !== "completed") return;
    if (!data.lockedUntil) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [data?.status, data?.lockedUntil]);

  useEffect(() => {
    if (!data?.rewardedNow) return;
    toast.success("البنك اتفتح! كسبت 300 نقطة هدية.");
    void queryClient.invalidateQueries({ queryKey: ["my_points"] });
    void queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
  }, [data?.rewardedNow, queryClient]);

  async function handleAnswer() {
    const game = data;
    if (!game?.attemptId || game.status !== "ready" || submitting) return;
    const question = game.questions[0];
    const selected = question?.options[selectedIndex ?? -1];
    if (!question || selected === undefined) return;

    setSubmitting(true);
    try {
      const result = await sendAnswer({
        data: { attemptId: game.attemptId, questionId: question.id, selected },
      });

      if (result.lockedUntil) {
        queryClient.setQueryData(queryKey, (previous) =>
          previous
            ? { ...previous, status: "locked" as const, lockedUntil: result.lockedUntil }
            : previous,
        );
        toast.error("إجابة غير صحيحة! البنك اتقفل لمدة 12 ساعة.");
        setSelectedIndex(null);
        return;
      }

      if (!result.correct) {
        toast.error("تعذّر التحقق من الإجابة. حاول مرة أخرى.");
        return;
      }

      if (result.awarded > 0) {
        toast.success("مبروك! فتحت البنك وكسبت 300 نقطة.");
        await queryClient.invalidateQueries({ queryKey: ["my_points"] });
        await queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      } else {
        toast.success(result.completed ? "البنك مفتوح بالفعل!" : "إجابة صحيحة! كمل.");
      }
      setSelectedIndex(null);
      await queryClient.invalidateQueries({ queryKey });
    } catch {
      toast.error("حصلت مشكلة أثناء تسجيل الإجابة. حاول مرة أخرى.");
    } finally {
      setSubmitting(false);
    }
  }

  if (loading || !session) return <main className="hero-surface min-h-screen" />;

  const remainingMilliseconds =
    (data?.status === "locked" || data?.status === "completed") && data.lockedUntil
      ? Math.max(0, Date.parse(data.lockedUntil) - now)
      : 0;
  const currentQuestion = data?.questions[0];

  return (
    <div className="hero-surface min-h-screen overflow-x-hidden">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-5xl px-4 py-6 text-start sm:px-5 sm:py-10">
        <section className="relative isolate overflow-hidden rounded-[28px] border border-amber-400/25 bg-[radial-gradient(ellipse_at_80%_10%,rgba(39,91,216,0.34),transparent_48%),linear-gradient(135deg,#07112f_0%,#101c4a_54%,#1e1740_100%)] shadow-[0_24px_70px_rgba(3,8,30,0.42)]">
          <div className="pointer-events-none absolute -right-20 -top-24 h-64 w-64 rounded-full bg-blue-500/10 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-20 left-10 h-64 w-64 rounded-full bg-amber-400/10 blur-3xl" />
          <div className="relative grid items-center gap-1 md:grid-cols-[1.05fr_0.95fr]">
            <div className="order-2 px-5 pb-6 pt-1 sm:px-8 sm:pb-8 md:order-1 md:py-9">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300/30 bg-amber-300/10 px-3 py-1.5 text-xs font-semibold text-amber-200">
                <Crown className="h-4 w-4" />
                تحدي Math Empire
              </div>
              <h1 className="mt-4 text-3xl font-black leading-tight text-white sm:text-4xl">
                افتح البنك
              </h1>
              <p className="mt-3 max-w-xl text-sm leading-7 text-blue-100/85 sm:text-base">
                سبع مسائل من المستوى الصعب. جاوب عنها كلها صح وافتح البنك وخد مكافأة 300 نقطة.
              </p>
              <p className="mt-2 text-xs text-blue-100/65">
                بعد الفوز، البنك يتجدد بعد 24 ساعة بأسئلة مختلفة. أي إجابة غلط تقفله لمدة 12 ساعة.
              </p>

              <div className="mt-6 grid grid-cols-3 gap-2">
                <div className="rounded-2xl border border-amber-200/20 bg-slate-950/30 p-3 text-center">
                  <Gift className="mx-auto h-5 w-5 text-amber-300" />
                  <p className="mt-2 text-xl font-black text-amber-200">+300</p>
                  <p className="mt-1 text-[10px] text-blue-100/70 sm:text-xs">نقطة هدية</p>
                </div>
                <div className="rounded-2xl border border-blue-200/15 bg-slate-950/30 p-3 text-center">
                  <ShieldCheck className="mx-auto h-5 w-5 text-blue-200" />
                  <p className="mt-2 text-xl font-black text-white">7</p>
                  <p className="mt-1 text-[10px] text-blue-100/70 sm:text-xs">أسئلة صعبة</p>
                </div>
                <div className="rounded-2xl border border-blue-200/15 bg-slate-950/30 p-3 text-center">
                  <Clock3 className="mx-auto h-5 w-5 text-blue-200" />
                  <p className="mt-2 text-xl font-black text-white">12</p>
                  <p className="mt-1 text-[10px] text-blue-100/70 sm:text-xs">ساعة عند الخطأ</p>
                </div>
              </div>
            </div>

            <div className="order-1 relative mx-auto flex w-full max-w-[420px] items-center justify-center px-3 pt-3 md:order-2 md:max-w-none md:px-3 md:py-4">
              <img
                src="/vault-hero.webp"
                alt="باب البنك الذهبي ينتظر فتحه"
                width={320}
                height={268}
                fetchPriority="high"
                decoding="async"
                className="h-auto max-h-[260px] w-full object-contain drop-shadow-[0_18px_32px_rgba(0,0,0,0.42)] sm:max-h-[330px] md:max-h-[390px]"
              />
              <div className="pointer-events-none absolute inset-x-10 bottom-3 h-8 rounded-full bg-amber-400/20 blur-2xl" />
            </div>
          </div>
        </section>

        <section className="mt-6 rounded-3xl border border-border/80 bg-card/75 p-4 shadow-lg backdrop-blur sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-lg font-bold sm:text-xl">مهمتك لفتح البنك</h2>
              <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                لازم تجاوب عن الأسئلة السبعة صح من غير أي خطأ.
              </p>
            </div>
            <div className="rounded-full border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-sm font-bold text-amber-300">
              <Gift className="me-1 inline h-4 w-4" /> +{VAULT_REWARD_POINTS} نقطة
            </div>
          </div>

          {isLoading || (!data && !isError) ? (
            <div className="flex min-h-56 flex-col items-center justify-center gap-3 text-center">
              <Loader2 className="h-8 w-8 animate-spin text-amber-400" />
              <p className="text-sm text-muted-foreground">بنجهّز أسئلة البنك...</p>
            </div>
          ) : isError || !data ? (
            <div className="flex min-h-48 flex-col items-center justify-center gap-3 text-center">
              <LockKeyhole className="h-8 w-8 text-muted-foreground" />
              <p className="text-sm text-destructive">تعذّر تحميل البنك.</p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground"
              >
                <RefreshCw className="h-4 w-4" />
                حاول مرة أخرى
              </button>
            </div>
          ) : data.status === "locked" ? (
            <div className="mt-5 overflow-hidden rounded-2xl border border-rose-400/25 bg-gradient-to-br from-rose-950/35 to-slate-950/40 p-5 text-center sm:p-8">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-rose-300/25 bg-rose-400/10 text-rose-300">
                <LockKeyhole className="h-8 w-8" />
              </div>
              <h3 className="mt-4 text-xl font-bold text-rose-100">البنك اتقفل مؤقتًا</h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-7 text-rose-100/75">
                حصلت إجابة غير صحيحة. تقدر تحاول تفتح البنك مرة تانية بعد انتهاء مدة القفل.
              </p>
              {remainingMilliseconds > 0 ? (
                <div className="mx-auto mt-5 max-w-xs rounded-2xl border border-rose-300/20 bg-black/25 px-4 py-4">
                  <p className="text-xs text-rose-100/70">الوقت المتبقي</p>
                  <p
                    className="mt-2 font-mono text-3xl font-black tracking-wider text-white"
                    dir="ltr"
                  >
                    {formatRemaining(remainingMilliseconds)}
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground"
                >
                  <RefreshCw className="h-4 w-4" />
                  افتح محاولة جديدة
                </button>
              )}
            </div>
          ) : data.status === "completed" ? (
            <div className="mt-5 overflow-hidden rounded-2xl border border-amber-300/30 bg-[radial-gradient(ellipse_at_top,rgba(245,183,50,0.16),transparent_60%),linear-gradient(135deg,rgba(20,25,52,0.9),rgba(45,30,12,0.38))] p-5 text-center sm:p-8">
              <div className="mx-auto flex h-20 w-20 items-center justify-center rounded-3xl border border-amber-200/35 bg-amber-300/10 text-amber-300 shadow-[0_0_40px_rgba(251,191,36,0.16)]">
                <Trophy className="h-10 w-10" />
              </div>
              <div className="mt-4 flex items-center justify-center gap-2 text-amber-200">
                <Sparkles className="h-4 w-4" />
                <span className="text-xs font-bold tracking-wide">MISSION COMPLETE</span>
                <Sparkles className="h-4 w-4" />
              </div>
              <h3 className="mt-2 text-2xl font-black text-white">مبروك! فتحت البنك</h3>
              <p className="mt-2 text-sm text-blue-100/75">
                أثبت إنك قدّ التحدي وحصلت على مكافأتك.
              </p>
              <p className="mt-5 text-4xl font-black text-amber-300">+300</p>
              <p className="mt-1 text-sm font-semibold text-amber-100">نقطة أُضيفت لرصيدك</p>
              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-emerald-300/20 bg-emerald-400/10 px-4 py-2 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-4 w-4" />
                أكملت الأسئلة السبعة بنجاح
              </div>
              {remainingMilliseconds > 0 ? (
                <div className="mx-auto mt-5 max-w-xs rounded-2xl border border-amber-300/20 bg-black/25 px-4 py-4">
                  <p className="text-xs text-amber-100/70">الخزنة هتتفتح بأسئلة مختلفة بعد</p>
                  <p className="mt-2 font-mono text-3xl font-black tracking-wider text-white" dir="ltr">
                    {formatRemaining(remainingMilliseconds)}
                  </p>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void refetch()}
                  className="mt-5 inline-flex items-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-bold text-primary-foreground"
                >
                  <RefreshCw className="h-4 w-4" />
                  افتح أسئلة جديدة
                </button>
              )}
            </div>
          ) : (
            <>
              <div className="mt-5 flex items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-muted-foreground">
                  السؤال {data.progress + 1} من {VAULT_QUESTION_COUNT}
                </span>
                <span className="font-bold text-primary">
                  {data.progress}/{VAULT_QUESTION_COUNT} مكتمل
                </span>
              </div>
              <div className="mt-3 flex gap-2" aria-label="تقدمك في البنك">
                {Array.from({ length: VAULT_QUESTION_COUNT }, (_, index) => (
                  <div
                    key={index}
                    className={
                      "h-2.5 flex-1 overflow-hidden rounded-full " +
                      (index < data.progress ? "bg-amber-400" : "bg-muted")
                    }
                  >
                    {index < data.progress ? (
                      <div className="h-full w-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-500" />
                    ) : null}
                  </div>
                ))}
              </div>

              {currentQuestion ? (
                <div className="mt-5 rounded-2xl border border-border bg-background/70 p-4 sm:p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-destructive/10 px-3 py-1 text-xs font-bold text-destructive">
                      المستوى الصعب
                    </span>
                    <span className="min-w-0 rounded-full bg-primary/10 px-3 py-1 text-xs text-primary">
                      {currentQuestion.lesson}
                    </span>
                  </div>
                  <div className="mt-4 text-base font-medium leading-8 text-foreground sm:text-lg">
                    <QuestionText text={currentQuestion.text} />
                    <QuestionDiagrams diagrams={currentQuestion.diagrams ?? []} />
                  </div>

                  <div className="mt-5 space-y-2.5" role="group" aria-label="اختيارات الإجابة">
                    {currentQuestion.options.map((option, index) => {
                      const isSelected = selectedIndex === index;
                      return (
                        <button
                          key={index}
                          type="button"
                          aria-pressed={isSelected}
                          disabled={submitting}
                          onClick={() => setSelectedIndex(index)}
                          className={
                            "flex w-full items-start gap-3 rounded-xl border p-3.5 text-start transition-colors duration-150 disabled:cursor-wait disabled:opacity-60 sm:p-4 " +
                            (isSelected
                              ? "border-amber-400 bg-amber-400/10 ring-1 ring-amber-400/40"
                              : "border-border bg-card hover:border-primary/50 hover:bg-primary/5")
                          }
                        >
                          <span
                            className={
                              "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold " +
                              (isSelected
                                ? "border-amber-400 bg-amber-400 text-slate-950"
                                : "border-border text-muted-foreground")
                            }
                          >
                            {String.fromCharCode(65 + index)}
                          </span>
                          <span className="min-w-0 flex-1 text-sm leading-7 text-foreground">
                            <QuestionText text={option} />
                          </span>
                          {isSelected ? (
                            <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-amber-400" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>

                  <button
                    type="button"
                    disabled={selectedIndex === null || submitting}
                    onClick={() => void handleAnswer()}
                    className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 px-4 py-3.5 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/10 transition-transform duration-150 hover:-translate-y-0.5 disabled:translate-y-0 disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    {submitting ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <LockKeyhole className="h-4 w-4" />
                    )}
                    {submitting ? "جارٍ التحقق..." : "تحقق من الإجابة"}
                  </button>
                </div>
              ) : (
                <div className="mt-5 rounded-2xl border border-border p-5 text-center text-sm text-muted-foreground">
                  جارٍ مزامنة تقدمك...
                  <button
                    type="button"
                    onClick={() => void refetch()}
                    className="mx-auto mt-3 flex items-center gap-2 rounded-lg bg-primary px-4 py-2 font-semibold text-primary-foreground"
                  >
                    <RefreshCw className="h-4 w-4" />
                    تحديث
                  </button>
                </div>
              )}
            </>
          )}
        </section>
      </main>
    </div>
  );
}
