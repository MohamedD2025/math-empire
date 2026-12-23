import { lazy, Suspense, useRef, useState, useEffect } from "react";
import { useNavigate } from "@tanstack/react-router";
import { MessageCircle } from "lucide-react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useSession } from "@/hooks/useSession";
import { useServerFn } from "@tanstack/react-start";
import {
  getTestQuestionCounts,
  getTestQuestions,
  startAttempt,
  submitAnswer,
} from "@/lib/points.functions";
import type { BankQuestion } from "@/lib/test-bank";
import { buildUnitTestPool, selectDiverseQuestions } from "@/lib/test-question-pool";
import { QuestionText } from "@/components/QuestionText";
import { fmt, type TestQuestion } from "@/components/question-text.helpers";

const QuestionDiagrams = lazy(() =>
  import("@/components/QuestionDiagrams").then((module) => ({ default: module.QuestionDiagrams })),
);
const JustEarned = lazy(() =>
  import("@/components/MyCertificates").then((module) => ({ default: module.JustEarned })),
);

export const UNIT_LABEL = "الوحدة الأولى";
const UNITS = [
  { id: 1, label: "الوحدة الأولى: الأعداد والعمليات عليها" },
  { id: 2, label: "الوحدة الثانية: الجبر" },
  { id: 3, label: "الوحدة الثالثة: الهندسة" },
  { id: 4, label: "الوحدة الرابعة: الإحصاء" },
];
const TEST_SIZE = 10;
const RECENT_QUESTION_HISTORY_LIMIT = 20;

type Level = "easy" | "medium" | "hard";
type QuizQuestion = TestQuestion & { modyUsed?: boolean };
const LEVELS: { id: Level; label: string; title: string }[] = [
  { id: "easy", label: "سهل", title: "المستوى السهل" },
  { id: "medium", label: "متوسط", title: "المستوى المتوسط" },
  { id: "hard", label: "صعب", title: "المستوى الصعب" },
];
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function buildTest(bank: BankQuestion[], recentIds: number[] = []): TestQuestion[] {
  return selectDiverseQuestions(bank, TEST_SIZE, recentIds).map((q) => {
    const order = shuffle(q.options.map((_, index) => index));
    return {
      id: q.id,
      text: q.text,
      diagrams: q.diagrams ?? [],
      options: order.map((o) => q.options[o] ?? ""),
      answer: order.indexOf(q.answer),
    };
  });
}

const LETTERS = ["أ", "ب", "ج", "د"];


export function TestsView() {
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  const [unit, setUnit] = useState<number | null>(null);
  const [level, setLevel] = useState<Level | null>(null);
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [mathFact, setMathFact] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const [finishing, setFinishing] = useState(false);
  const [resultSaved, setResultSaved] = useState(false);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const pendingAwardsRef = useRef<Promise<void>[]>([]);
  const feedbackRequestRef = useRef(0);
  const startLockRef = useRef(false);
  const answerLockRef = useRef(false);
  const finishLockRef = useRef(false);
  const startAttemptFn = useServerFn(startAttempt);
  const submitAnswerFn = useServerFn(submitAnswer);
  const getQuestionCountsFn = useServerFn(getTestQuestionCounts);
  const getTestQuestionsFn = useServerFn(getTestQuestions);
  const { user } = useSession();
  const userId = user?.id ?? null;
  const [restored, setRestored] = useState(false);
  const {
    data: questionCounts,
    isLoading: questionCountsLoading,
    error: questionCountsError,
  } = useQuery({
    queryKey: ["teacher-test-question-counts", unit],
    queryFn: () => getQuestionCountsFn({ data: { unit: unit ?? 1 } }),
    enabled: unit !== null,
    staleTime: 5 * 60_000,
  });
  const storeKey = userId ? `df_active_test_${userId}` : null;

  useEffect(() => {
    if (!userId) {
      setRestored(true);
      return;
    }

    try {
      const raw = localStorage.getItem(`df_active_test_${userId}`);
      if (raw) {
        const saved = JSON.parse(raw);
        if (
          saved &&
          saved.level &&
          Array.isArray(saved.questions) &&
          saved.questions.length === TEST_SIZE &&
          Number.isInteger(saved.index ?? 0) &&
          (saved.index ?? 0) >= 0 &&
          (saved.index ?? 0) < TEST_SIZE &&
          typeof saved.attemptId === "string"
        ) {
          setUnit(saved.unit ?? 1);
          setLevel(saved.level);
          setQuestions(saved.questions);
          setIndex(saved.index ?? 0);
          setChoice(saved.choice ?? null);
          setSubmitted(!!saved.submitted);
          setAttemptId(saved.attemptId);
          setDone(false);
        } else {
          localStorage.removeItem(`df_active_test_${userId}`);
        }
      }
    } catch {
      // Ignore invalid saved progress and start fresh.
    }

    setRestored(true);
  }, [userId]);

  useEffect(() => {
    if (!restored || !storeKey) return;
    if (level && !done && questions.length) {
      localStorage.setItem(
        storeKey,
        JSON.stringify({ unit, level, questions, index, choice, submitted, attemptId }),
      );
    } else {
      localStorage.removeItem(storeKey);
    }
  }, [restored, storeKey, unit, level, done, questions, index, choice, submitted, attemptId]);

  function exitTest() {
    feedbackRequestRef.current += 1;
    answerLockRef.current = false;
    finishLockRef.current = false;
    if (storeKey) localStorage.removeItem(storeKey);
    setLevel(null);
    setQuestions([]);
    setIndex(0);
    setChoice(null);
    setSubmitted(false);
    setMathFact(null);
    setAttemptId(null);
    setDone(false);
  }

  async function start(l: Level) {
    if (
      startLockRef.current ||
      starting ||
      unit === null ||
      questionCountsLoading ||
      questionCountsError
    ) return;
    startLockRef.current = true;
    feedbackRequestRef.current += 1;
    setStarting(true);
    try {
      // Reuse this unit/level's teacher-question list for five minutes.
      // Teacher updates appear after the short cache window, while repeated tests avoid extra requests.
      const [teacherQuestions, testBank] = await Promise.all([
        queryClient.fetchQuery({
          queryKey: ["teacher-test-questions", unit, l],
          queryFn: () => getTestQuestionsFn({ data: { unit, level: l } }),
          staleTime: 5 * 60_000,
        }),
        import("@/lib/test-bank"),
      ]);
      const builtInBank =
        l === "easy"
          ? testBank.EASY_BANK
          : l === "medium"
            ? testBank.MEDIUM_BANK
            : testBank.HARD_BANK;
      const pool = buildUnitTestPool(unit, builtInBank, teacherQuestions);
      if (pool.length < TEST_SIZE) {
        toast.error(
          `المتاح ${pool.length} أسئلة فقط في هذا المستوى. لازم يتوفر 10 أسئلة قبل بدء الاختبار.`,
        );
        return;
      }
      const historyKey = userId
        ? "df_recent_test_questions_" + userId + "_" + unit + "_" + l
        : null;
      let recentQuestionIds: number[] = [];
      if (historyKey) {
        try {
          const saved = JSON.parse(localStorage.getItem(historyKey) ?? "[]");
          if (Array.isArray(saved)) {
            recentQuestionIds = saved.filter(
              (id): id is number => Number.isSafeInteger(id),
            );
          }
        } catch {
          recentQuestionIds = [];
        }
      }
      const qs = buildTest(pool, recentQuestionIds);
      if (qs.length !== TEST_SIZE) {
        throw new Error("تعذّر تجهيز 10 أسئلة كاملة. حاول مرة أخرى.");
      }

      // Do not show the first question until the server has created the exact 10-question attempt.
      const r = await startAttemptFn({ data: { level: l, questionIds: qs.map((q) => q.id) } });
      if (historyKey) {
        try {
          localStorage.setItem(
            historyKey,
            JSON.stringify(
              [...recentQuestionIds, ...qs.map((question) => question.id)].slice(
                -RECENT_QUESTION_HISTORY_LIMIT,
              ),
            ),
          );
        } catch {
          // Recent-question history improves variety but is not required to start a test.
        }
      }
      pendingAwardsRef.current = [];
      answerLockRef.current = false;
      finishLockRef.current = false;
      setMathFact(null);
      setAttemptId(r.attemptId);
      setLevel(l);
      setDone(false);
      setFinishing(false);
      setResultSaved(false);
      setIndex(0);
      setChoice(null);
      setSubmitted(false);
      setQuestions(qs);
    } catch (error) {
      console.error("[TestsView] Could not start 10-question test:", error);
      toast.error(error instanceof Error ? error.message : "تعذّر بدء الاختبار. حاول مرة أخرى.");
    } finally {
      startLockRef.current = false;
      setStarting(false);
    }
  }

  function submit(picked: number | null = choice) {
    if (picked === null || submitted || answerLockRef.current) return;
    const cq = questions[index];
    if (!cq || !attemptId) {
      toast.error("تعذّر تسجيل الإجابة. أعد بدء الاختبار.");
      return;
    }
    answerLockRef.current = true;
    const choice = picked;
    setChoice(choice);
    setQuestions((qs) => qs.map((q, i) => (i === index ? { ...q, selected: choice } : q)));
    setSubmitted(true);
    const feedbackRequestId = ++feedbackRequestRef.current;
    setMathFact(null);
    if (choice === cq.answer) {
      const correctCount =
        questions.filter(
          (question) => question.selected !== undefined && question.selected === question.answer,
        ).length + 1;
      if (correctCount % 2 === 0) {
        void import("@/data/test-feedback")
          .then(({ MATH_FACTS }) => {
            if (feedbackRequestRef.current === feedbackRequestId) {
              setMathFact(MATH_FACTS[Math.floor(Math.random() * MATH_FACTS.length)]!);
            }
          })
          .catch((error) => console.error("[TestsView] Could not load math fact:", error));
      }
    }
    // A question sent to MODY is still answerable, but never earns points.
    // Wrong answers still follow the level-based penalty rules.
    const awardTask: Promise<void> = submitAnswerFn({
      data: {
        attemptId,
        questionId: cq.id,
        selected: cq.options[choice]!,
        assisted: Boolean(cq.modyUsed),
      },
    })
      .then((r) => {
        if (r.total !== null) queryClient.setQueryData(["my_points"], r.total);
        if (r.deducted === 1) {
          toast.error("إجابة خاطئة: تم خصم نقطة واحدة للحفاظ على الحد الأدنى 20 نقطة.");
        }
        void queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      })
      .catch(() => {
        toast.error("تعذّر حفظ النقاط");
      });
    pendingAwardsRef.current.push(awardTask);
  }

  function previous() {
    if (index <= 0) return;

    feedbackRequestRef.current += 1;
    setMathFact(null);

    const previousQuestion = questions[index - 1];
    const hasPreviousAnswer = previousQuestion?.selected !== undefined;
    answerLockRef.current = hasPreviousAnswer;
    setIndex(index - 1);
    setChoice(previousQuestion?.selected ?? null);
    setSubmitted(hasPreviousAnswer);
  }

  async function next() {
    if (finishLockRef.current || finishing) return;
    feedbackRequestRef.current += 1;
    if (index < questions.length - 1) {
      answerLockRef.current = false;
      setMathFact(null);
      setIndex(index + 1);
      setChoice(null);
      setSubmitted(false);
      return;
    }
    finishLockRef.current = true;
    setFinishing(true);
    try {
      await Promise.all(pendingAwardsRef.current);
      pendingAwardsRef.current = [];
      const correct = questions.filter((q) => q.selected === q.answer).length;
      const row = {
        difficulty:
          level === "medium"
            ? "المستوى المتوسط"
            : level === "hard"
              ? "المستوى الصعب"
              : "المستوى السهل",
        unit: unitLabel,
        score: correct,
        correct_count: correct,
        incorrect_count: questions.length - correct,
      };
      let { error } = await supabase.from("test_results").insert({ ...row, questions });
      if (error) {
        const lite = questions.map(({ diagrams, ...q }) => q);
        ({ error } = await supabase.from("test_results").insert({ ...row, questions: lite }));
      }
      setResultSaved(!error);
      if (error) toast.error("تعذّر حفظ النتيجة في السجل");
      else await queryClient.invalidateQueries({ queryKey: ["test_results"] });
      setDone(true);
    } catch {
      setResultSaved(false);
      setDone(true);
      toast.error("تعذّر إنهاء الاختبار وحفظ النتيجة");
    } finally {
      finishLockRef.current = false;
      setFinishing(false);
    }
  }

  const unitLabel = UNITS.find((u) => u.id === unit)?.label ?? UNIT_LABEL;
  const header = (
    <div className="mb-8">
      <h1 className="font-display text-3xl font-semibold">الاختبارات</h1>
      <p className="mt-2 text-sm text-muted-foreground">
        رياضيات الصف الثالث الإعدادي{unit ? ` — ${unitLabel}` : ""}
      </p>
    </div>
  );

  // Unit picker
  if (!unit) {
    return (
      <div dir="rtl" className="text-start">
        {header}
        <p className="mb-4 text-sm text-muted-foreground">اختر الوحدة</p>
        <div className="grid gap-4 sm:grid-cols-2">
          {UNITS.map((u) => (
            <button
              key={u.id}
              onClick={() => setUnit(u.id)}
              className="panel p-6 text-start transition-colors hover:border-primary"
            >
              <p className="text-lg font-semibold text-primary">{u.label}</p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  // Level picker
  if (!level) {
    return (
      <div dir="rtl" className="text-start">
        {header}
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm text-muted-foreground">اختر المستوى</p>
          <button
            onClick={() => setUnit(null)}
            className="rounded-md border border-primary bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20"
          >
            تغيير الوحدة
          </button>
        </div>
        {questionCountsLoading && (
          <p className="mb-3 text-sm text-muted-foreground">جاري تحميل أعداد الأسئلة...</p>
        )}
        {questionCountsError && (
          <p
            role="alert"
            className="mb-3 rounded-lg border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive"
          >
            تعذّر تحميل أعداد الأسئلة. حدّث الصفحة وحاول مرة أخرى؛ لن يبدأ اختبار بعدد غير مكتمل.
          </p>
        )}
        <div className="grid gap-4 sm:grid-cols-3">
          {LEVELS.map((l) => {
            const available = questionCounts?.[l.id] ?? 0;
            const enoughQuestions = available >= TEST_SIZE;
            const cardDisabled = starting || questionCountsLoading || !!questionCountsError;
            return enoughQuestions ? (
              <button
                key={l.id}
                disabled={cardDisabled}
                onClick={() => void start(l.id)}
                className="panel p-6 text-start transition-colors hover:border-primary disabled:opacity-50"
              >
                <p className="text-xl font-semibold text-primary">{l.label}</p>
                <p className="mt-1 text-sm text-muted-foreground">{l.title}</p>
                <p className="mt-3 text-xs text-muted-foreground">
                  {questionCountsLoading
                    ? "جاري تحميل الأسئلة..."
                    : `سيتم اختيار 10 أسئلة من أصل ${available}`}
                </p>
              </button>
            ) : (
              <div key={l.id} className="panel p-6 text-start opacity-70">
                <p className="text-xl font-semibold text-primary">{l.label}</p>
                <p className="mt-1 text-sm text-muted-foreground">{l.title}</p>
                <p className="mt-3 text-xs text-muted-foreground">
                  {available === 0
                    ? "لا توجد أسئلة متاحة بعد"
                    : `متاح ${available} فقط — يلزم 10 أسئلة لبدء الاختبار`}
                </p>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  const back = (
    <button
      onClick={() => setLevel(null)}
      className="rounded-md border border-border px-4 py-2 text-sm hover:border-primary hover:text-primary"
    >
      العودة إلى المستويات
    </button>
  );

  if (done) {
    const correct = questions.filter((q) => q.selected === q.answer).length;
    return (
      <div dir="rtl" className="text-start">
        {header}
        <div className="panel p-6 sm:p-8">
          <p className="text-sm text-muted-foreground">الدرجة</p>
          <p className="mt-1 text-5xl font-semibold text-primary">
            <bdi dir="ltr">
              {correct} / {TEST_SIZE}
            </bdi>
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div>
              <dt className="text-muted-foreground">الإجابات الصحيحة</dt>
              <dd className="mt-1 font-semibold">
                {correct} من {TEST_SIZE}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">الإجابات الخاطئة</dt>
              <dd className="mt-1 font-semibold">{questions.length - correct}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">مستوى الاختبار</dt>
              <dd className="mt-1 font-semibold">{LEVELS.find((l) => l.id === level)?.label}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">الوحدة</dt>
              <dd className="mt-1 font-semibold">{unitLabel}</dd>
            </div>
          </dl>
          <div className="mt-8 flex flex-wrap gap-2">
            <button
              disabled={starting}
              onClick={() => void start(level)}
              className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              إعادة الاختبار
            </button>
            {back}
          </div>
          <Suspense fallback={null}>
            <JustEarned level={level} resultSaved={resultSaved} />
          </Suspense>
        </div>
      </div>
    );
  }

  const q = questions[index]!;
  const last = index === questions.length - 1;

  function askMody() {
    const assistedQuestions = questions.map((question, i) =>
      i === index ? { ...question, modyUsed: true } : question,
    );
    const prompt = [
      "حل السؤال وحدد الإجابة الصحيحة من الاختيارات. ابدأ بوضوح بكتابة: الإجابة الصحيحة هي (حرف الاختيار) ثم نص الإجابة. بعد ذلك اشرح طريقة الحل خطوة بخطوة وبأسلوب بسيط. لا تكتفِ بتلميح ولا تخفِ الإجابة.",
      `السؤال: ${q.text}`,
      `الاختيارات:\n${q.options.map((option, i) => `${LETTERS[i]}) ${option}`).join("\n")}`,
      q.diagrams?.map((diagram, i) => `الرسم التوضيحي ${i + 1}: ${diagram.alt}`).join("\n") ?? "",
      "اعرض الإجابة النهائية بوضوح، واشرح لماذا هي صحيحة.",
    ]
      .filter(Boolean)
      .join("\n\n");

    try {
      if (!storeKey) throw new Error("Active test is not ready to save.");
      // Save the anti-cheat flag before leaving this page so it survives navigation.
      localStorage.setItem(
        storeKey,
        JSON.stringify({
          unit,
          level,
          questions: assistedQuestions,
          index,
          choice,
          submitted,
          attemptId,
        }),
      );
      setQuestions(assistedQuestions);
      const firstDiagram = q.diagrams?.[0]?.image;
      if (firstDiagram) sessionStorage.setItem("mody-pending-image", firstDiagram);
      else sessionStorage.removeItem("mody-pending-image");
      sessionStorage.setItem("mody-pending-question", prompt);
      sessionStorage.setItem("mody-return-to-test", "1");
      void navigate({ to: "/mody" });
    } catch {
      toast.error("تعذّر حفظ حالة الاختبار أو تجهيز السؤال. حاول مرة أخرى.");
    }
  }

  return (
    <div dir="rtl" className="text-start">
      {header}
      <div className="panel p-5 sm:p-8">
        <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>
            السؤال {index + 1} من {questions.length}
          </span>
          <span>{LEVELS.find((l) => l.id === level)?.title}</span>
        </div>
        <div className="mt-3 flex justify-end">
          <button
            onClick={exitTest}
            className="rounded-md bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground hover:opacity-90"
          >
            خروج من الاختبار
          </button>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
          <div
            className="h-full bg-primary transition-all"
            style={{ width: `${((index + (submitted ? 1 : 0)) / questions.length) * 100}%` }}
          />
        </div>
        <p className="mt-6 break-words text-lg leading-loose sm:text-xl">
          <QuestionText text={q.text} />
        </p>
        {q.diagrams?.length ? (
          <Suspense fallback={null}>
            <QuestionDiagrams diagrams={q.diagrams} />
          </Suspense>
        ) : null}
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {q.options.map((opt, i) => {
            let cls = "border-border hover:border-primary";
            if (submitted && i === q.answer) cls = "border-green-600 bg-green-600/15";
            else if (submitted && i === choice) cls = "border-destructive bg-destructive/15";
            return (
              <button
                key={i}
                disabled={submitted}
                onClick={() => submit(i)}
                className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-start transition-colors ${cls}`}
              >
                <span className="text-sm text-muted-foreground">{LETTERS[i]})</span>
                <span className="min-w-0 break-words">
                  <QuestionText text={fmt(opt)} />
                </span>
              </button>
            );
          })}
        </div>

        {submitted && mathFact && (
          <p
            role="status"
            className="mt-4 rounded-md border border-border bg-muted/40 px-4 py-3 text-sm"
          >
            معلومة عن الرياضيات: {mathFact}
          </p>
        )}

        <div className="mt-6 flex flex-wrap gap-2">
          <button
            type="button"
            disabled={index === 0 || finishing}
            onClick={previous}
            className="rounded-md border border-border px-5 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:border-primary hover:text-primary disabled:cursor-not-allowed disabled:opacity-40"
          >
            السابق
          </button>
          {!submitted && !q.modyUsed && (
            <button
              type="button"
              onClick={askMody}
              className="inline-flex items-center gap-2 rounded-md border border-primary/40 bg-primary/10 px-4 py-2 text-sm font-semibold text-primary transition-colors hover:bg-primary/15"
            >
              <MessageCircle className="h-4 w-4" />
              Ask MODY
            </button>
          )}
          {!submitted ? (
            <button
              type="button"
              onClick={() => void next()}
              className="rounded-md border border-border px-5 py-2 text-sm font-semibold text-muted-foreground transition-colors hover:border-primary hover:text-primary"
            >
              تخطي السؤال
            </button>
          ) : (
            <button
              onClick={next}
              disabled={finishing}
              className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50"
            >
              {finishing ? "جارٍ حفظ النتيجة..." : last ? "إنهاء الاختبار" : "التالي"}
            </button>
          )}
        </div>
        {q.modyUsed && (
          <p className="mt-3 text-xs font-medium text-amber-600">
            استخدمت MODY في هذا السؤال؛ يمكنك حله، لكن لن تحصل على نقاطه.
          </p>
        )}
      </div>
    </div>
  );
}
