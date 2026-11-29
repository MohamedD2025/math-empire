import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { teacherCreateExam, teacherListExams, teacherDeleteExam } from "@/lib/scheduled-exams.functions";

const UNITS = ["الأعداد والعمليات عليها", "الجبر", "الهندسة", "الإحصاء"];
const LEVELS = [{ id: "easy", label: "سهل" }, { id: "medium", label: "متوسط" }, { id: "hard", label: "صعب" }] as const;
const input = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
const fmtDate = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" });

export function ScheduledExamsManager({ token }: { token: string }) {
  const qc = useQueryClient();
  const createFn = useServerFn(teacherCreateExam);
  const listFn = useServerFn(teacherListExams);
  const delFn = useServerFn(teacherDeleteExam);
  const [title, setTitle] = useState("");
  const [unit, setUnit] = useState(1);
  const [level, setLevel] = useState<"easy" | "medium" | "hard">("medium");
  const [count, setCount] = useState(10);
  const [duration, setDuration] = useState(30);
  const [startsAt, setStartsAt] = useState("");
  const [endsAt, setEndsAt] = useState("");
  const [busy, setBusy] = useState(false);
  const { data: exams } = useQuery({ queryKey: ["teacher_exams"], queryFn: () => listFn({ data: { token } }) });

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim() || !startsAt || !endsAt) { toast.error("اكتب العنوان وحدد وقت البداية والنهاية"); return; }
    const s = new Date(startsAt), en = new Date(endsAt);
    if (en <= s) { toast.error("وقت النهاية لازم يكون بعد البداية"); return; }
    setBusy(true);
    try {
      const r = await createFn({ data: { token, title, unit, level, count, durationMinutes: duration, startsAt: s.toISOString(), endsAt: en.toISOString() } });
      toast.success(`اتعمل الامتحان بـ ${r.count} سؤال`);
      setTitle("");
      qc.invalidateQueries({ queryKey: ["teacher_exams"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذّر إنشاء الامتحان");
    } finally {
      setBusy(false);
    }
  }

  async function del(id: string) {
    if (!window.confirm("حذف الامتحان ونتايجه؟")) return;
    await delFn({ data: { token, id } });
    qc.invalidateQueries({ queryKey: ["teacher_exams"] });
  }

  return (
    <section className="panel mt-8 p-6">
      <h2 className="font-display text-2xl font-semibold">الامتحانات المجدولة</h2>
      <form onSubmit={create} className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="block text-sm text-start sm:col-span-2">عنوان الامتحان
          <input className={`${input} mt-1`} value={title} onChange={(e) => setTitle(e.target.value)} placeholder="مثلاً: امتحان الجبر الشهري" />
        </label>
        <label className="block text-sm text-start">الوحدة
          <select className={`${input} mt-1`} value={unit} onChange={(e) => setUnit(Number(e.target.value))}>
            {UNITS.map((u, i) => <option key={i} value={i + 1}>الوحدة {i + 1}: {u}</option>)}
          </select>
        </label>
        <label className="block text-sm text-start">المستوى
          <select className={`${input} mt-1`} value={level} onChange={(e) => setLevel(e.target.value as typeof level)}>
            {LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
        </label>
        <label className="block text-sm text-start">عدد الأسئلة
          <input type="number" lang="en" dir="ltr" style={{textAlign:"right"}} min={1} max={50} className={`${input} mt-1 text-right`} value={count} onChange={(e) => setCount(Number(e.target.value))} />
        </label>
        <label className="block text-sm text-start">مدة الامتحان (بالدقائق)
          <input type="number" lang="en" dir="ltr" style={{textAlign:"right"}} min={1} max={600} className={`${input} mt-1 text-right`} value={duration} onChange={(e) => setDuration(Number(e.target.value))} />
        </label>
        <label className="block text-sm text-start">يفتح في
          <input type="datetime-local" lang="en" dir="ltr" className={`${input} mt-1 text-right`} value={startsAt} onChange={(e) => setStartsAt(e.target.value)} />
        </label>
        <label className="block text-sm text-start">يقفل في
          <input type="datetime-local" lang="en" dir="ltr" className={`${input} mt-1 text-right`} value={endsAt} onChange={(e) => setEndsAt(e.target.value)} />
        </label>
        <div className="sm:col-span-2">
          <button disabled={busy} className="rounded-md bg-[#C9A227] px-5 py-2 text-sm font-semibold text-black hover:opacity-90 disabled:opacity-50">إنشاء الامتحان</button>
        </div>
      </form>
      <div className="mt-6 space-y-3">
        {!exams?.length ? <p className="text-sm text-muted-foreground">مفيش امتحانات مجدولة.</p> : exams.map((e) => (
          <div key={e.id} className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4">
            <div>
              <p className="font-semibold">{e.title}</p>
              <p className="text-xs text-muted-foreground">الوحدة {e.unit} • {e.questionCount} سؤال • {e.duration_minutes} دقيقة</p>
              <p className="text-xs text-muted-foreground">من <bdi dir="ltr">{fmtDate(e.starts_at)}</bdi> إلى <bdi dir="ltr">{fmtDate(e.ends_at)}</bdi></p>
              <p className="text-xs text-muted-foreground">بدأ {e.started} طالب • سلّم {e.submitted}</p>
            </div>
            <button onClick={() => del(e.id)} className="rounded-md border border-destructive px-3 py-1.5 text-xs text-destructive hover:bg-destructive/10">حذف</button>
          </div>
        ))}
      </div>
    </section>
  );
}
