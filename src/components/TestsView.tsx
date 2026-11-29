import { Fragment, useState, useEffect, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useServerFn } from "@tanstack/react-start";
import { listStudentQuestions, startAttempt, submitAnswer } from "@/lib/points.functions";
import { EASY_BANK, MEDIUM_BANK, HARD_BANK, type BankQuestion } from "@/lib/test-bank";
import { QuestionDiagrams } from "@/components/QuestionDiagrams";
import { CertificateButton } from "@/components/CertificateButton";
import { JustEarned } from "@/components/MyCertificates";
import { maxStreak } from "@/lib/achievements";
import type { QuestionDiagram } from "@/lib/question-diagrams";

export const UNIT_LABEL = "الوحدة الأولى";
const UNITS = [
  { id: 1, label: "الوحدة الأولى: الأعداد والعمليات عليها" },
  { id: 2, label: "الوحدة الثانية: الجبر" },
  { id: 3, label: "الوحدة الثالثة: الهندسة" },
  { id: 4, label: "الوحدة الرابعة: الإحصاء" },
];
const BANK_BY_LEVEL: Record<"easy" | "medium" | "hard", BankQuestion[]> = { easy: EASY_BANK, medium: MEDIUM_BANK, hard: HARD_BANK };
/** Questions belong to a unit by their lesson number prefix (e.g. "2-3 ..." → unit 2). */
type StudentExtraQuestion = Omit<BankQuestion, "answer"> & { unit: number; level: string };
let EXTRA: StudentExtraQuestion[] = [];
const unitBank = (unit: number, l: "easy" | "medium" | "hard") => [
  ...BANK_BY_LEVEL[l].filter((q) => q.lesson.startsWith(`${unit}-`)),
  ...EXTRA.filter((q) => q.unit === unit && q.level === l),
];
const TEST_SIZE = 10;

type Level = "easy" | "medium" | "hard";
const LEVELS: { id: Level; label: string; title: string }[] = [
  { id: "easy", label: "سهل", title: "المستوى السهل" },
  { id: "medium", label: "متوسط", title: "المستوى المتوسط" },
  { id: "hard", label: "صعب", title: "المستوى الصعب" },
];

export type TestQuestion = { id: number; text: string; options: string[]; answer: number; selected?: number; diagrams?: QuestionDiagram[] };

const SUP: Record<string, string> = { "⁰": "0", "¹": "1", "²": "2", "³": "3", "⁴": "4", "⁵": "5", "⁶": "6", "⁷": "7", "⁸": "8", "⁹": "9", "ˣ": "x", "⁺": "+", "⁻": "−", "⁽": "(", "⁾": ")" };
const SUP_RUN = new RegExp(`([${Object.keys(SUP).join("")}]+)`, "g");

/** Math expression: always LTR; unicode superscripts and ^n become real superscripts. */
export function MathExpr({ value }: { value: string }) {
  const normalized = value.replace(SUP_RUN, (run) => `^{${[...run].map((c) => SUP[c]).join("")}}`).replace(/\^([A-Za-z0-9]+)/g, "^{$1}");
  const parts = normalized.split(/\^\{([^}]*)\}/g);
  return (
    <bdi dir="ltr" className="inline-block whitespace-nowrap font-semibold text-foreground" style={{ unicodeBidi: "isolate" }}>
      {parts.map((p, i) => (i % 2 ? <sup key={i} className="text-[0.7em]">{p.replace(/^\((.*)\)$/, "$1")}</sup> : <Fragment key={i}>{p}</Fragment>))}
    </bdi>
  );
}

/** Arabic text where `backticked` segments are math. */
export function QuestionText({ text }: { text: string }): ReactNode {
  return text.split(/`([^`]+)`/g).map((p, i) => (i % 2 ? <MathExpr key={i} value={p} /> : <Fragment key={i}>{p}</Fragment>));
}

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function buildTest(bank: (BankQuestion | StudentExtraQuestion)[]): TestQuestion[] {
  return shuffle(bank).slice(0, TEST_SIZE).map((q) => {
    const order = shuffle([0, 1, 2, 3]);
    const answer = "answer" in q ? order.indexOf(q.answer) : -1;
    return { id: q.id, text: q.text, diagrams: q.diagrams ?? [], options: order.map((o) => q.options[o] ?? ""), answer };
  });
}

export const fmt = (opt: string) => (/[\u0600-\u06FF]/.test(opt) ? opt : `\`${opt}\``);

const LETTERS = ["أ", "ب", "ج", "د"];

export function TestsView() {
  const queryClient = useQueryClient();
  const [unit, setUnit] = useState<number | null>(null);
  const [level, setLevel] = useState<Level | null>(null);
  const [questions, setQuestions] = useState<TestQuestion[]>([]);
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<number | null>(null);
  const [submitted, setSubmitted] = useState(false);
  const [grading, setGrading] = useState(false);
  const [done, setDone] = useState(false);
  const [attemptId, setAttemptId] = useState<string | null>(null);
  const startAttemptFn = useServerFn(startAttempt);
  const submitAnswerFn = useServerFn(submitAnswer);
  const listStudentQuestionsFn = useServerFn(listStudentQuestions);
  const [userId, setUserId] = useState<string | null>(null);
  const [restored, setRestored] = useState(false);
  const [, setExtraTick] = useState(0);

  useEffect(() => {
    if (!userId) return;
    let active = true;
    EXTRA = [];
    setExtraTick((t) => t + 1);
    listStudentQuestionsFn()
      .then((data) => {
        if (!active) return;
        EXTRA = data as StudentExtraQuestion[];
        setExtraTick((t) => t + 1);
      })
      .catch(() => {
        if (active) toast.error("تعذّر تحميل أسئلة المدرس");
      });
    return () => { active = false; };
  }, [userId, listStudentQuestionsFn]);
  const storeKey = userId ? `df_active_test_${userId}` : null;

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const uid = data.session?.user.id ?? null;
      setUserId(uid);
      if (uid) {
        try {
          const raw = localStorage.getItem(`df_active_test_${uid}`);
          if (raw) {
            const s = JSON.parse(raw);
            if (s && s.level && Array.isArray(s.questions) && s.questions.length) {
              setUnit(s.unit ?? 1);
              setLevel(s.level);
              setQuestions(s.questions);
              setIndex(s.index ?? 0);
              setChoice(s.choice ?? null);
              setSubmitted(!!s.submitted);
              setAttemptId(s.attemptId ?? null);
              setDone(false);
            }
          }
        } catch {}
      }
      setRestored(true);
    });
  }, []);

  useEffect(() => {
    if (!restored || !storeKey) return;
    if (level && !done && questions.length) {
      localStorage.setItem(storeKey, JSON.stringify({ unit, level, questions, index, choice, submitted, attemptId }));
    } else {
      localStorage.removeItem(storeKey);
    }
  }, [restored, storeKey, unit, level, done, questions, index, choice, submitted, attemptId]);

  function exitTest() {
    if (storeKey) localStorage.removeItem(storeKey);
    setLevel(null);
    setQuestions([]);
    setIndex(0);
    setChoice(null);
    setSubmitted(false);
    setGrading(false);
    setAttemptId(null);
    setDone(false);
  }

  function start(l: Level) {
    setLevel(l);
    setDone(false);
    setIndex(0);
    setChoice(null);
    setSubmitted(false);
    setGrading(false);
    const qs = buildTest(unitBank(unit ?? 1, l));
    setQuestions(qs);
    setAttemptId(null);
    startAttemptFn({ data: { level: l, questionIds: qs.map((q) => q.id) } })
      .then((r) => setAttemptId(r.attemptId))
      .catch(() => toast.error("تعذّر تسجيل محاولة النقاط"));
  }

  async function submit(picked: number | null = choice) {
    if (picked === null || submitted || grading) return;
    const cq = questions[index];
    if (!cq) return;
    setChoice(picked);
    if (cq.answer !== -1) {
      setQuestions((qs) => qs.map((q, i) => (i === index ? { ...q, selected: picked } : q)));
      setSubmitted(true);
      if (attemptId) {
        void submitAnswerFn({ data: { attemptId, questionId: cq.id, selected: cq.options[picked] ?? "" } })
          .then((r) => {
            if (r.correct && r.total !== null) queryClient.setQueryData(["my_points"], r.total);
            queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
          })
          .catch(() => toast.error("تعذّر حفظ النقاط"));
      }
      return;
    }

    if (!attemptId) {
      toast.error("تعذّر تسجيل المحاولة، أعد الاختبار وحاول مرة أخرى.");
      return;
    }
    setGrading(true);
    try {
      const result = await submitAnswerFn({ data: { attemptId, questionId: cq.id, selected: cq.options[picked] ?? "" } });
      const answer = result.correctOption === null ? -1 : cq.options.indexOf(result.correctOption);
      if (answer < 0) throw new Error("Could not verify answer");
      setQuestions((qs) => qs.map((q, i) => (i === index ? { ...q, selected: picked, answer } : q)));
      setSubmitted(true);
      if (result.correct && result.total !== null) queryClient.setQueryData(["my_points"], result.total);
      queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
    } catch {
      toast.error("تعذّر التحقق من الإجابة، حاول مرة أخرى.");
    } finally {
      setGrading(false);
    }
  }

  async function next() {
    if (index < questions.length - 1) {
      setIndex(index + 1);
      setChoice(null);
      setSubmitted(false);
      return;
    }
    setDone(true);
    const correct = questions.filter((q) => q.selected === q.answer).length;
    const row = {
      difficulty: level === "medium" ? "المستوى المتوسط" : level === "hard" ? "المستوى الصعب" : "المستوى السهل",
      unit: unitLabel,
      score: correct,
      correct_count: correct,
      incorrect_count: questions.length - correct,
    };
    let { error } = await supabase.from("test_results").insert({ ...row, questions });
    if (error) {
      // Snapshot with diagram images can be too large; retry without the images so the result is never lost.
      const lite = questions.map(({ diagrams, ...q }) => q);
      ({ error } = await supabase.from("test_results").insert({ ...row, questions: lite }));
    }
    if (error) toast.error("تعذّر حفظ النتيجة في السجل");
    else queryClient.invalidateQueries({ queryKey: ["test_results"] });
  }

  const unitLabel = UNITS.find((u) => u.id === unit)?.label ?? UNIT_LABEL;
  const header = (
    <div className="mb-8">
      <h1 className="font-display text-3xl font-semibold">الاختبارات</h1>
      <p className="mt-2 text-sm text-muted-foreground">رياضيات الصف الثالث الإعدادي{unit ? ` — ${unitLabel}` : ""}</p>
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
            <button key={u.id} onClick={() => setUnit(u.id)} className="panel p-6 text-start transition-colors hover:border-primary">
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
          <button onClick={() => setUnit(null)} className="rounded-md border border-primary bg-primary/10 px-3 py-1.5 text-xs font-semibold text-primary hover:bg-primary/20">تغيير الوحدة</button>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          {LEVELS.map((l) => unitBank(unit, l.id).length === 0 ? (
            <div key={l.id} className="panel p-6 text-start opacity-50">
              <p className="text-xl font-semibold text-primary">{l.label}</p>
              <p className="mt-1 text-sm text-muted-foreground">{l.title}</p>
              <p className="mt-3 text-xs text-muted-foreground">لا توجد أسئلة متاحة بعد</p>
            </div>
          ) : (
            <button key={l.id} onClick={() => start(l.id)} className="panel p-6 text-start transition-colors hover:border-primary">
              <p className="text-xl font-semibold text-primary">{l.label}</p>
              <p className="mt-1 text-sm text-muted-foreground">{l.title}</p>
              <p className="mt-3 text-xs text-muted-foreground">
                {`${TEST_SIZE} أسئلة اختيار من متعدد`}
              </p>
            </button>
          ))}
        </div>
      </div>
    );
  }

  const back = (
    <button onClick={() => setLevel(null)} className="rounded-md border border-border px-4 py-2 text-sm hover:border-primary hover:text-primary">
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
          <p className="mt-1 text-5xl font-semibold text-primary"><bdi dir="ltr">{correct} / {TEST_SIZE}</bdi></p>
          <dl className="mt-6 grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div><dt className="text-muted-foreground">الإجابات الصحيحة</dt><dd className="mt-1 font-semibold">{correct} من {TEST_SIZE}</dd></div>
            <div><dt className="text-muted-foreground">الإجابات الخاطئة</dt><dd className="mt-1 font-semibold">{questions.length - correct}</dd></div>
            <div><dt className="text-muted-foreground">مستوى الاختبار</dt><dd className="mt-1 font-semibold">{LEVELS.find((l) => l.id === level)?.label}</dd></div>
            <div><dt className="text-muted-foreground">الوحدة</dt><dd className="mt-1 font-semibold">{unitLabel}</dd></div>
          </dl>
          <div className="mt-8 flex flex-wrap gap-2">
            <button onClick={() => start(level)} className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
              إعادة الاختبار
            </button>
            <CertificateButton title={`اختبار ${unitLabel}`} score={Math.round((correct / TEST_SIZE) * 100)} />
            {back}
          </div>
          <JustEarned level={level} correct={correct} streak={maxStreak(questions)} />
        </div>
      </div>
    );
  }

  const q = questions[index]!;
  const last = index === questions.length - 1;
  return (
    <div dir="rtl" className="text-start">
      {header}
      <div className="panel p-5 sm:p-8">
        <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>السؤال {index + 1} من {questions.length}</span>
          <span>{LEVELS.find((l) => l.id === level)?.title}</span>
        </div>
        <div className="mt-3 flex justify-end">
          <button onClick={exitTest} className="rounded-md bg-destructive px-3 py-1.5 text-xs font-semibold text-destructive-foreground hover:opacity-90">
            خروج من الاختبار
          </button>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
          <div className="h-full bg-primary transition-all" style={{ width: `${((index + (submitted ? 1 : 0)) / questions.length) * 100}%` }} />
        </div>
        <p className="mt-6 break-words text-lg leading-loose sm:text-xl"><QuestionText text={q.text} /></p>
        <QuestionDiagrams diagrams={q.diagrams} />
        <div className="mt-6 grid gap-3 sm:grid-cols-2">
          {q.options.map((opt, i) => {
            let cls = "border-border hover:border-primary";
            if (submitted && i === q.answer) cls = "border-green-600 bg-green-600/15";
            else if (submitted && i === choice) cls = "border-destructive bg-destructive/15";
            return (
              <button
                key={i}
                disabled={submitted || grading}
                onClick={() => void submit(i)}
                className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-start transition-colors ${cls}`}
              >
                <span className="text-sm text-muted-foreground">{LETTERS[i]})</span>
                <span className="min-w-0 break-words"><QuestionText text={fmt(opt)} /></span>
              </button>
            );
          })}
        </div>

        {grading && <p className="mt-4 text-sm text-muted-foreground">جارٍ التحقق من الإجابة…</p>}

        {submitted && (
          <div className="mt-6 flex flex-wrap gap-2">
            <button onClick={next} className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90">
              {last ? "إنهاء الاختبار" : "التالي"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
