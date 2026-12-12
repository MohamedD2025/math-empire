import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { lazy, Suspense, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpenCheck,
  CheckCircle2,
  Clock3,
  FileCheck2,
  Loader2,
  RotateCcw,
  Send,
  Timer,
  Trophy,
  XCircle,
} from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/AppHeader";
import { QuestionText } from "@/components/QuestionText";
import { useSession } from "@/hooks/useSession";
import { getComprehensiveExamQuestions } from "@/lib/comprehensive-exam.functions";
import {
  COMPREHENSIVE_EXAM_DURATION_SECONDS,
  COMPREHENSIVE_EXAM_QUESTION_COUNT,
  scoreComprehensiveExam,
  type ComprehensiveExamQuestion,
} from "@/lib/comprehensive-exam.rules";

const QuestionDiagrams = lazy(() =>
  import("@/components/QuestionDiagrams").then((module) => ({
    default: module.QuestionDiagrams,
  })),
);

type StoredExam = {
  version: 1;
  questions: ComprehensiveExamQuestion[];
  totalAvailable: number;
  answers: Record<string, number>;
  currentIndex: number;
  startedAt: number;
  endsAt: number;
  status: "active" | "finished";
  finishReason?: "time" | "manual";
  finishedAt?: number;
};

function isStoredExam(value: unknown): value is StoredExam {
  if (!value || typeof value !== "object") return false;
  const exam = value as Partial<StoredExam>;
  return (
    exam.version === 1 &&
    Array.isArray(exam.questions) &&
    exam.questions.length === COMPREHENSIVE_EXAM_QUESTION_COUNT &&
    exam.questions.every(
      (question) =>
        question &&
        typeof question.key === "string" &&
        typeof question.text === "string" &&
        Array.isArray(question.options) &&
        Number.isInteger(question.answer),
    ) &&
    !!exam.answers &&
    typeof exam.answers === "object" &&
    Number.isInteger(exam.currentIndex) &&
    Number(exam.currentIndex) >= 0 &&
    Number(exam.currentIndex) < COMPREHENSIVE_EXAM_QUESTION_COUNT &&
    Number.isFinite(exam.startedAt) &&
    Number.isFinite(exam.endsAt) &&
    (exam.status === "active" || exam.status === "finished")
  );
}

function formatClock(seconds: number) {
  const safe = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safe / 60);
  const remainder = safe % 60;
  return String(minutes).padStart(2, "0") + ":" + String(remainder).padStart(2, "0");
}

function levelLabel(level: ComprehensiveExamQuestion["level"]) {
  if (level === "easy") return "سهل";
  if (level === "medium") return "متوسط";
  return "صعب";
}

function ExamPage() {
  const { session, loading } = useSession();
  const navigate = useNavigate();
  const loadExam = useServerFn(getComprehensiveExamQuestions);
  const userId = session?.user.id ?? null;
  const storeKey = userId ? "math-empire:comprehensive-exam:" + userId : null;
  const [restoredUserId, setRestoredUserId] = useState<string | null>(null);
  const [exam, setExam] = useState<StoredExam | null>(null);
  const [starting, setStarting] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(COMPREHENSIVE_EXAM_DURATION_SECONDS);
  const [confirmFinish, setConfirmFinish] = useState(false);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [loading, session, navigate]);

  useEffect(() => {
    if (!userId) return;
    setRestoredUserId(null);
    let restored: StoredExam | null = null;
    try {
      const raw = localStorage.getItem("math-empire:comprehensive-exam:" + userId);
      if (raw) {
        const parsed: unknown = JSON.parse(raw);
        if (isStoredExam(parsed)) restored = parsed;
        else localStorage.removeItem("math-empire:comprehensive-exam:" + userId);
      }
    } catch {
      localStorage.removeItem("math-empire:comprehensive-exam:" + userId);
    }

    if (restored?.status === "active" && restored.endsAt <= Date.now()) {
      restored = {
        ...restored,
        status: "finished",
        finishReason: "time",
        finishedAt: Date.now(),
      };
    }
    setExam(restored);
    setRemainingSeconds(
      restored?.status === "active"
        ? Math.max(0, Math.ceil((restored.endsAt - Date.now()) / 1000))
        : COMPREHENSIVE_EXAM_DURATION_SECONDS,
    );
    setRestoredUserId(userId);
  }, [userId]);

  useEffect(() => {
    if (!storeKey || restoredUserId !== userId) return;
    try {
      if (exam) localStorage.setItem(storeKey, JSON.stringify(exam));
      else localStorage.removeItem(storeKey);
    } catch {
      toast.error("تعذّر حفظ تقدم الامتحان على هذا الجهاز.");
    }
  }, [exam, storeKey, restoredUserId, userId]);

  const activeEndsAt = exam?.status === "active" ? exam.endsAt : null;

  useEffect(() => {
    if (activeEndsAt === null) return;

    const updateTimer = () => {
      const left = Math.max(0, Math.ceil((activeEndsAt - Date.now()) / 1000));
      setRemainingSeconds(left);
      if (left <= 0) {
        setExam((current) =>
          current && current.status === "active"
            ? {
                ...current,
                status: "finished",
                finishReason: "time",
                finishedAt: Date.now(),
              }
            : current,
        );
      }
    };

    updateTimer();
    const interval = window.setInterval(updateTimer, 1000);
    return () => window.clearInterval(interval);
  }, [activeEndsAt]);

  async function startExam() {
    if (starting) return;
    setStarting(true);
    try {
      const result = await loadExam();
      const startedAt = Date.now();
      setExam({
        version: 1,
        questions: result.questions,
        totalAvailable: result.totalAvailable,
        answers: {},
        currentIndex: 0,
        startedAt,
        endsAt: startedAt + COMPREHENSIVE_EXAM_DURATION_SECONDS * 1000,
        status: "active",
      });
      setRemainingSeconds(COMPREHENSIVE_EXAM_DURATION_SECONDS);
      setConfirmFinish(false);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذّر تجهيز امتحان بمؤقت.");
    } finally {
      setStarting(false);
    }
  }

  function finishExam(reason: "time" | "manual") {
    setExam((current) => {
      if (!current || current.status !== "active") return current;
      return {
        ...current,
        status: "finished",
        finishReason: reason,
        finishedAt: Date.now(),
      };
    });
    setConfirmFinish(false);
  }

  function chooseAnswer(questionKey: string, choice: number) {
    setExam((current) => {
      if (!current || current.status !== "active") return current;
      if (Date.now() >= current.endsAt) {
        return {
          ...current,
          status: "finished",
          finishReason: "time",
          finishedAt: Date.now(),
        };
      }
      return { ...current, answers: { ...current.answers, [questionKey]: choice } };
    });
  }

  function goToQuestion(nextIndex: number) {
    setExam((current) => {
      if (!current || current.status !== "active") return current;
      return {
        ...current,
        currentIndex: Math.max(0, Math.min(current.questions.length - 1, nextIndex)),
      };
    });
  }

  const score = useMemo(
    () => (exam ? scoreComprehensiveExam(exam.questions, exam.answers) : null),
    [exam],
  );
  const currentQuestion = exam?.questions[exam.currentIndex];
  const answeredCount = exam ? Object.keys(exam.answers).length : 0;
  const elapsedSeconds = exam
    ? Math.min(
        COMPREHENSIVE_EXAM_DURATION_SECONDS,
        Math.max(0, Math.floor(((exam.finishedAt ?? Date.now()) - exam.startedAt) / 1000)),
      )
    : 0;

  if (loading || !session || restoredUserId !== userId) {
    return (
      <main className="hero-surface flex min-h-screen items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-amber-300" />
      </main>
    );
  }

  return (
    <div className="hero-surface min-h-screen overflow-x-hidden">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-5xl px-4 py-6 text-start sm:px-5 sm:py-10">
        <section className="relative isolate overflow-hidden rounded-[28px] border border-amber-400/25 bg-[radial-gradient(ellipse_at_85%_10%,rgba(218,165,32,0.28),transparent_46%),linear-gradient(135deg,#07112f_0%,#101c4a_55%,#101a35_100%)] p-5 shadow-[0_24px_70px_rgba(3,8,30,0.38)] sm:p-8">
          <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-amber-400/10 blur-3xl" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-200/25 bg-amber-300/10 px-3 py-1.5 text-xs font-bold text-amber-100">
                <BookOpenCheck className="h-4 w-4" />
                مراجعة من بنك الأسئلة بالكامل
              </div>
              <h1 className="mt-4 text-3xl font-black text-white sm:text-4xl">امتحان بمؤقت</h1>
              <p className="mt-3 text-sm leading-7 text-amber-100/85 sm:text-base">
                24 سؤالًا متنوعًا من الوحدات الأربعة والمستويات الثلاثة، في 30 دقيقة.
              </p>
            </div>
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl border border-amber-200/25 bg-amber-300/10 text-amber-100">
              <Timer className="h-10 w-10" />
            </div>
          </div>

          {!exam ? (
            <div className="relative mt-6 grid gap-3 sm:grid-cols-3">
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-center">
                <FileCheck2 className="mx-auto h-5 w-5 text-amber-200" />
                <p className="mt-2 text-2xl font-black text-white">24</p>
                <p className="text-xs text-amber-100/70">سؤالًا متنوعًا</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-center">
                <Clock3 className="mx-auto h-5 w-5 text-amber-200" />
                <p className="mt-2 text-2xl font-black text-white">30</p>
                <p className="text-xs text-amber-100/70">دقيقة كاملة</p>
              </div>
              <div className="rounded-2xl border border-white/10 bg-black/20 p-4 text-center">
                <Award className="mx-auto h-5 w-5 text-amber-200" />
                <p className="mt-2 text-2xl font-black text-white">3</p>
                <p className="text-xs text-amber-100/70">مستويات مختلفة</p>
              </div>
              <div className="sm:col-span-3">
                <p className="text-center text-xs leading-6 text-amber-100/70">
                  الوقت يبدأ مع بدء الامتحان، ويتوقف الحل تلقائيًا عند وصول العداد إلى صفر. تقدر
                  تتنقل بين الأسئلة، وإجاباتك بتتحفظ على نفس الجهاز.
                </p>
                <button
                  type="button"
                  disabled={starting}
                  onClick={() => void startExam()}
                  className="mt-4 flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-amber-300 to-yellow-500 px-5 py-3.5 text-sm font-black text-slate-950 shadow-lg shadow-amber-500/15 transition-transform hover:-translate-y-0.5 disabled:cursor-wait disabled:opacity-60 sm:mx-auto sm:max-w-sm"
                >
                  {starting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Timer className="h-4 w-4" />
                  )}
                  {starting ? "بنجهّز الأسئلة..." : "ابدأ الامتحان"}
                </button>
              </div>
            </div>
          ) : exam.status === "active" ? (
            <div className="relative mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-black/25 p-4">
              <div>
                <p className="text-xs text-amber-100/70">الوقت المتبقي</p>
                <p
                  className={
                    "mt-1 font-mono text-3xl font-black tracking-wider " +
                    (remainingSeconds <= 60 ? "text-rose-300" : "text-white")
                  }
                  dir="ltr"
                  aria-live="off"
                >
                  {formatClock(remainingSeconds)}
                </p>
              </div>
              <div className="text-end">
                <p className="text-xs text-amber-100/70">الإجابات المسجلة</p>
                <p className="mt-1 text-2xl font-black text-white">
                  {answeredCount} / {COMPREHENSIVE_EXAM_QUESTION_COUNT}
                </p>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-white/10">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-300 to-yellow-500 transition-[width]"
                  style={{ width: (answeredCount / COMPREHENSIVE_EXAM_QUESTION_COUNT) * 100 + "%" }}
                />
              </div>
            </div>
          ) : null}
        </section>

        {!exam ? null : exam.status === "active" && currentQuestion ? (
          <section className="mt-5 grid gap-4 lg:grid-cols-[minmax(0,1fr)_250px]">
            <div className="rounded-3xl border border-border/80 bg-card/80 p-4 shadow-lg sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="rounded-full bg-amber-400/10 px-3 py-1 text-xs font-bold text-amber-300">
                  السؤال {exam.currentIndex + 1} من {COMPREHENSIVE_EXAM_QUESTION_COUNT}
                </span>
                <span className="rounded-full border border-border px-3 py-1 text-xs text-muted-foreground">
                  {levelLabel(currentQuestion.level)} · {currentQuestion.lesson}
                </span>
              </div>
              <div className="mt-5 text-base font-semibold leading-8 text-foreground sm:text-lg">
                <QuestionText text={currentQuestion.text} />
                <Suspense fallback={null}>
                  <QuestionDiagrams diagrams={currentQuestion.diagrams ?? []} />
                </Suspense>
              </div>

              <div className="mt-5 space-y-2.5" role="group" aria-label="اختيارات الإجابة">
                {currentQuestion.options.map((option, index) => {
                  const selected = exam.answers[currentQuestion.key] === index;
                  return (
                    <button
                      key={index}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => chooseAnswer(currentQuestion.key, index)}
                      className={
                        "flex w-full items-start gap-3 rounded-xl border p-3.5 text-start transition-colors sm:p-4 " +
                        (selected
                          ? "border-amber-400/40 bg-amber-400/10 ring-1 ring-amber-400/30"
                          : "border-border bg-background/70 hover:border-amber-400/50 hover:bg-amber-400/5")
                      }
                    >
                      <span
                        className={
                          "flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border text-xs font-bold " +
                          (selected
                            ? "border-amber-400/40 bg-amber-400 text-slate-950"
                            : "border-border text-muted-foreground")
                        }
                      >
                        {["أ", "ب", "ج", "د"][index]}
                      </span>
                      <span className="min-w-0 flex-1 text-sm leading-7 text-foreground">
                        <QuestionText text={option} />
                      </span>
                      {selected ? (
                        <CheckCircle2 className="mt-1 h-4 w-4 shrink-0 text-amber-300" />
                      ) : null}
                    </button>
                  );
                })}
              </div>

              <div className="mt-6 flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  disabled={exam.currentIndex === 0}
                  onClick={() => goToQuestion(exam.currentIndex - 1)}
                  className="inline-flex items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-sm font-semibold hover:border-amber-400 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ArrowRight className="h-4 w-4" />
                  السابق
                </button>
                {exam.currentIndex < exam.questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => goToQuestion(exam.currentIndex + 1)}
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-yellow-500/90"
                  >
                    التالي
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmFinish(true)}
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-sm font-bold text-slate-950 hover:bg-yellow-500/90"
                  >
                    <Send className="h-4 w-4" />
                    إنهاء وتسليم
                  </button>
                )}
              </div>

              {confirmFinish ? (
                <div className="mt-4 rounded-2xl border border-amber-400/30 bg-amber-400/5 p-4">
                  <p className="text-sm font-bold">متأكد إنك عايز تنهي الامتحان؟</p>
                  <p className="mt-1 text-xs leading-6 text-muted-foreground">
                    الأسئلة اللي من غير إجابة هتتحسب غير مجابة، وبعد التسليم هتشوف مراجعة كاملة.
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => finishExam("manual")}
                      className="rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950"
                    >
                      أيوه، سلّم الامتحان
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmFinish(false)}
                      className="rounded-lg border border-border px-4 py-2 text-xs font-semibold"
                    >
                      أكمل الحل
                    </button>
                  </div>
                </div>
              ) : null}
            </div>

            <aside className="h-fit rounded-3xl border border-border/80 bg-card/75 p-4 shadow-lg">
              <h2 className="font-bold">التنقل بين الأسئلة</h2>
              <div className="mt-3 grid grid-cols-6 gap-2 lg:grid-cols-4">
                {exam.questions.map((question, index) => {
                  const answered = exam.answers[question.key] !== undefined;
                  const current = exam.currentIndex === index;
                  return (
                    <button
                      key={question.key}
                      type="button"
                      aria-label={"انتقل إلى السؤال " + (index + 1)}
                      aria-current={current ? "step" : undefined}
                      onClick={() => goToQuestion(index)}
                      className={
                        "flex aspect-square items-center justify-center rounded-lg border text-xs font-bold transition-colors " +
                        (current
                          ? "border-amber-400/40 bg-amber-400 text-slate-950"
                          : answered
                            ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-500"
                            : "border-border bg-background text-muted-foreground hover:border-amber-400/50")
                      }
                    >
                      {index + 1}
                    </button>
                  );
                })}
              </div>
              <div className="mt-4 space-y-2 text-xs text-muted-foreground">
                <p>
                  <span className="me-2 inline-block h-2.5 w-2.5 rounded-sm bg-amber-400" />
                  السؤال الحالي
                </p>
                <p>
                  <span className="me-2 inline-block h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                  تمت الإجابة
                </p>
                <p>
                  <span className="me-2 inline-block h-2.5 w-2.5 rounded-sm bg-muted" />
                  لم تتم الإجابة
                </p>
              </div>
              <button
                type="button"
                onClick={() => setConfirmFinish(true)}
                className="mt-5 w-full rounded-xl border border-amber-400/40 px-4 py-2.5 text-sm font-bold text-amber-300 hover:bg-amber-400/5"
              >
                إنهاء الامتحان
              </button>
            </aside>
          </section>
        ) : null}

        {exam?.status === "finished" && score ? (
          <section className="mt-5">
            <div className="rounded-3xl border border-amber-400/25 bg-card/85 p-5 text-center shadow-lg sm:p-8">
              <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-400/25 bg-amber-400/10 text-amber-300">
                <Trophy className="h-8 w-8" />
              </div>
              <p className="mt-4 text-xs font-bold text-amber-300">نتيجة امتحان بمؤقت</p>
              <h2 className="mt-2 text-3xl font-black">
                {score.correct} / {score.total}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                النسبة المئوية: {score.percentage}%
              </p>
              <p className="mt-3 text-xs text-muted-foreground">
                {exam.finishReason === "time"
                  ? "انتهى الوقت وتم إغلاق الامتحان تلقائيًا."
                  : "تم تسليم الامتحان بنجاح."}{" "}
                مدة الحل (دقيقة:ثانية): {formatClock(elapsedSeconds)}.
              </p>
              <div className="mt-6 grid grid-cols-3 gap-2">
                <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-3">
                  <CheckCircle2 className="mx-auto h-5 w-5 text-emerald-500" />
                  <p className="mt-2 text-xl font-black text-emerald-500">{score.correct}</p>
                  <p className="text-[11px] text-muted-foreground">إجابة صحيحة</p>
                </div>
                <div className="rounded-2xl border border-rose-500/20 bg-rose-500/5 p-3">
                  <XCircle className="mx-auto h-5 w-5 text-rose-500" />
                  <p className="mt-2 text-xl font-black text-rose-500">{score.incorrect}</p>
                  <p className="text-[11px] text-muted-foreground">إجابة خاطئة</p>
                </div>
                <div className="rounded-2xl border border-border bg-background/70 p-3">
                  <Clock3 className="mx-auto h-5 w-5 text-muted-foreground" />
                  <p className="mt-2 text-xl font-black">{score.unanswered}</p>
                  <p className="text-[11px] text-muted-foreground">لم تُجب</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  setExam(null);
                  setConfirmFinish(false);
                }}
                className="mt-6 inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-yellow-500/90"
              >
                <RotateCcw className="h-4 w-4" />
                امتحان جديد
              </button>
            </div>

            <div className="mt-5">
              <h3 className="mb-3 text-xl font-black">مراجعة كل الأسئلة والإجابات</h3>
              <div className="space-y-3">
                {exam.questions.map((question, index) => {
                  const selected = exam.answers[question.key];
                  const isCorrect = selected === question.answer;
                  return (
                    <article
                      key={question.key}
                      className="rounded-2xl border border-border/80 bg-card/80 p-4 shadow-sm sm:p-5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <p className="text-sm font-black">السؤال {index + 1}</p>
                        <span className="rounded-full bg-amber-400/10 px-3 py-1 text-xs text-amber-300">
                          {levelLabel(question.level)} · {question.lesson}
                        </span>
                      </div>
                      <div className="mt-3 text-sm font-semibold leading-8">
                        <QuestionText text={question.text} />
                        <Suspense fallback={null}>
                          <QuestionDiagrams diagrams={question.diagrams ?? []} />
                        </Suspense>
                      </div>
                      <div className="mt-3 space-y-2">
                        {question.options.map((option, optionIndex) => {
                          const correctOption = optionIndex === question.answer;
                          const selectedOption = selected === optionIndex;
                          return (
                            <div
                              key={optionIndex}
                              className={
                                "flex items-start gap-2 rounded-xl border px-3 py-2.5 text-sm " +
                                (correctOption
                                  ? "border-emerald-500/40 bg-emerald-500/5"
                                  : selectedOption
                                    ? "border-rose-500/40 bg-rose-500/5"
                                    : "border-border bg-background/50")
                              }
                            >
                              <span className="mt-0.5 shrink-0 font-bold">
                                {["أ", "ب", "ج", "د"][optionIndex]}.
                              </span>
                              <span className="min-w-0 flex-1 leading-7">
                                <QuestionText text={option} />
                              </span>
                              {correctOption ? (
                                <span className="shrink-0 text-xs font-bold text-emerald-500">
                                  الإجابة الصحيحة
                                </span>
                              ) : selectedOption ? (
                                <span className="shrink-0 text-xs font-bold text-rose-500">
                                  إجابتك
                                </span>
                              ) : null}
                            </div>
                          );
                        })}
                      </div>
                      <p className="mt-3 text-xs font-semibold">
                        {selected === undefined
                          ? "لم تتم الإجابة عن هذا السؤال."
                          : isCorrect
                            ? "إجابتك صحيحة."
                            : "إجابتك غير صحيحة. الإجابة الصحيحة موضحة باللون الأخضر."}
                      </p>
                    </article>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
}

export const Route = createFileRoute("/comprehensive-exam")({
  head: () => ({
    meta: [
      { title: "امتحان بمؤقت | Math Empire" },
      {
        name: "description",
        content: "امتحان شامل من بنك أسئلة Math Empire مع مؤقت ومراجعة كاملة للإجابات.",
      },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: ExamPage,
});
