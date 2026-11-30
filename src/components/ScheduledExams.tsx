import { useEffect, useRef, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { CalendarClock, Timer } from "lucide-react";
import { listMyExams, startExam, submitExam } from "@/lib/scheduled-exams.functions";
import { QuestionText, fmt } from "@/components/TestsView";
import { QuestionDiagrams } from "@/components/QuestionDiagrams";
import { CertificateButton } from "@/components/CertificateButton";

const LETTERS = ["أ", "ب", "ج", "د"];
const gold = "rounded-md bg-[#C9A227] px-5 py-2 text-sm font-semibold text-black hover:opacity-90 disabled:opacity-50";

type Running = {
  examId: string;
  title: string;
  deadline: number;
  questions: { id: number; text: string; options: string[]; diagrams: unknown[] }[];
};
type Result = { title: string; score: number; correct: number; total: number };

function useNow(enabled: boolean, ms = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return;
    const t = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(t);
  }, [enabled, ms]);
  return now;
}

function fmtLeft(ms: number) {
  const s = Math.max(0, Math.floor(ms / 1000));
  const d = Math.floor(s / 86400);
  const h = Math.floor((s % 86400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  const hms = `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
  return d ? `${d} يوم و ${hms}` : hms;
}
const fmtDate = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });
const answersKey = (id: string) => `scheduled_exam_answers_${id}`;

export function ScheduledExams({ children }: { children: ReactNode }) {
  const qc = useQueryClient();
  const listFn = useServerFn(listMyExams);
  const startFn = useServerFn(startExam);
  const submitFn = useServerFn(submitExam);
  const [running, setRunning] = useState<Running | null>(null);
  const [answers, setAnswers] = useState<number[]>([]);
  const [index, setIndex] = useState(0);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const submittingRef = useRef(false);
  const { data } = useQuery({ queryKey: ["my_scheduled_exams"], queryFn: () => listFn(), refetchInterval: 60_000 });
  const hasUpcomingExam = (data?.exams ?? []).some(
    (exam) => new Date(exam.ends_at).getTime() > Date.now(),
  );
  // No ticking timer on the home page when there is no scheduled exam.
  const now = useNow(Boolean(running) || hasUpcomingExam);
  const skew = data ? new Date(data.now).getTime() - Date.now() : 0;

  async function begin(examId: string) {
    setBusy(true);
    try {
      const r = await startFn({ data: { examId } });
      const offset = new Date(r.now).getTime() - Date.now();
      let saved: number[] = [];
      try { saved = JSON.parse(localStorage.getItem(answersKey(examId)) ?? "[]"); } catch { /* ignore */ }
      setAnswers(r.questions.map((_, i) => (typeof saved[i] === "number" ? saved[i]! : -1)));
      setIndex(0);
      setRunning({ examId, title: r.title, deadline: new Date(r.deadline).getTime() - offset, questions: r.questions as Running["questions"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "تعذّر بدء الامتحان");
      qc.invalidateQueries({ queryKey: ["my_scheduled_exams"] });
    } finally {
      setBusy(false);
    }
  }

  async function finish(auto = false) {
    if (!running || submittingRef.current) return;
    submittingRef.current = true;
    setBusy(true);
    try {
      const r = await submitFn({ data: { examId: running.examId, answers } });
      localStorage.removeItem(answersKey(running.examId));
      if (auto) toast.info("الوقت خلص — اتسلّم الامتحان تلقائيًا");
      setResult({ title: running.title, score: r.score, correct: r.correct, total: r.total });
      setRunning(null);
      qc.invalidateQueries({ queryKey: ["my_scheduled_exams"] });
    } catch {
      toast.error("تعذّر تسليم الامتحان، جرّب تاني");
    } finally {
      submittingRef.current = false;
      setBusy(false);
    }
  }

  const left = running ? running.deadline - now : 0;
  useEffect(() => {
    if (running && left <= 0) void finish(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, left <= 0]);

  function pick(i: number) {
    if (!running) return;
    const next = answers.map((a, j) => (j === index ? i : a));
    setAnswers(next);
    localStorage.setItem(answersKey(running.examId), JSON.stringify(next));
  }

  if (running) {
    const q = running.questions[index]!;
    const last = index === running.questions.length - 1;
    const answered = answers.filter((a) => a >= 0).length;
    return (
      <div dir="rtl" className="text-start">
        <div className="sticky top-0 z-20 -mx-5 mb-6 flex items-center justify-between gap-3 border-b border-[#C9A227]/40 bg-background/95 px-5 py-3 backdrop-blur">
          <p className="truncate font-semibold">{running.title}</p>
          <span className={`flex items-center gap-2 rounded-md px-3 py-1.5 font-mono text-lg font-bold ${left < 60_000 ? "animate-pulse bg-destructive text-destructive-foreground" : "bg-[#C9A227] text-black"}`}>
            <Timer className="h-5 w-5" />
            <bdi dir="ltr">{fmtLeft(left)}</bdi>
          </span>
        </div>
        <div className="panel p-5 sm:p-8">
          <div className="flex items-center justify-between text-sm text-muted-foreground">
            <span>السؤال {index + 1} من {running.questions.length}</span>
            <span>أجبت على {answered}</span>
          </div>
          <div className="mt-3 flex flex-wrap gap-1.5">
            {running.questions.map((_, i) => (
              <button key={i} onClick={() => setIndex(i)}
                className={`h-8 w-8 rounded-md border text-xs font-semibold ${i === index ? "border-[#C9A227] text-[#C9A227]" : answers[i]! >= 0 ? "border-primary bg-primary/15" : "border-border"}`}>
                {i + 1}
              </button>
            ))}
          </div>
          <p className="mt-6 break-words text-lg leading-loose sm:text-xl"><QuestionText text={q.text} /></p>
          <QuestionDiagrams diagrams={q.diagrams} />
          <div className="mt-6 grid gap-3 sm:grid-cols-2">
            {q.options.map((opt, i) => (
              <button key={i} onClick={() => pick(i)}
                className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-start transition-colors ${answers[index] === i ? "border-[#C9A227] bg-[#C9A227]/15" : "border-border hover:border-primary"}`}>
                <span className="text-sm text-muted-foreground">{LETTERS[i]})</span>
                <span className="min-w-0 break-words"><QuestionText text={fmt(opt)} /></span>
              </button>
            ))}
          </div>
          <div className="mt-6 flex flex-wrap gap-2">
            <button disabled={index === 0} onClick={() => setIndex(index - 1)} className="rounded-md border border-border px-4 py-2 text-sm disabled:opacity-40">السابق</button>
            {!last && <button onClick={() => setIndex(index + 1)} className="rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground">التالي</button>}
            <button disabled={busy} onClick={() => {
              if (window.confirm(answered < running.questions.length ? "لسه فيه أسئلة ماجاوبتش عليها. تسلّم الامتحان؟" : "تسليم الامتحان؟")) void finish();
            }} className={gold}>تسليم الامتحان</button>
          </div>
        </div>
      </div>
    );
  }

  const exams = data?.exams ?? [];
  return (
    <>
      {result && (
        <div dir="rtl" className="panel mb-6 border-[#C9A227] p-6 text-start">
          <p className="text-sm text-muted-foreground">نتيجة {result.title}</p>
          <p className="mt-1 text-4xl font-semibold text-[#C9A227]"><bdi dir="ltr">{result.correct} / {result.total}</bdi> <span className="text-xl">({result.score}%)</span></p>
          <div className="mt-4 flex flex-wrap gap-2"><CertificateButton title={result.title} score={result.score} /><button onClick={() => setResult(null)} className="rounded-md border border-border px-4 py-2 text-sm">إغلاق</button></div>
        </div>
      )}
      {exams.length > 0 && (
        <section dir="rtl" className="mb-10 text-start">
          <h2 className="mb-3 flex items-center gap-2 font-display text-2xl font-semibold"><CalendarClock className="h-6 w-6 text-[#C9A227]" /> الامتحانات المجدولة</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            {exams.map((e) => {
              const t = now + skew;
              const starts = new Date(e.starts_at).getTime();
              const ends = new Date(e.ends_at).getTime();
              const a = e.attempt;
              return (
                <div key={e.id} className="panel border-[#C9A227]/50 p-5">
                  <p className="text-lg font-semibold">{e.title}</p>
                  <p className="mt-1 text-xs text-muted-foreground">{e.questionCount} سؤال • {e.duration_minutes} دقيقة</p>
                  <p className="mt-1 text-xs text-muted-foreground">من <bdi dir="ltr">{fmtDate(e.starts_at)}</bdi> إلى <bdi dir="ltr">{fmtDate(e.ends_at)}</bdi></p>
                  <div className="mt-4">
                    {a?.submitted_at ? (
                      <>
                      <p className="font-semibold text-[#C9A227]">تم التسليم — درجتك <bdi dir="ltr">{a.correct_count}/{a.total}</bdi> ({a.score}%)</p>
                      <div className="mt-3"><CertificateButton title={e.title} score={a.score ?? 0} /></div>
                      </>
                    ) : t < starts ? (
                      <p className="text-sm">يبدأ خلال <bdi dir="ltr" className="font-mono font-bold text-[#C9A227]">{fmtLeft(starts - t)}</bdi></p>
                    ) : a || t < ends ? (
                      <button disabled={busy} onClick={() => begin(e.id)} className={gold}>{a ? "استكمال الامتحان" : "بدء الامتحان"}</button>
                    ) : (
                      <p className="text-sm text-muted-foreground">الامتحان انتهى</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
      {children}
    </>
  );
}
