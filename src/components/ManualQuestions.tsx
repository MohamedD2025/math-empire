import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Plus, Trash2 } from "lucide-react";
import { teacherSaveQuestions } from "@/lib/teacher-questions.functions";
import { UNIT_LESSONS } from "@/lib/unit-lessons";

const UNITS = [
  { id: 1, label: "الوحدة الأولى: الأعداد والعمليات عليها" },
  { id: 2, label: "الوحدة الثانية: الجبر" },
  { id: 3, label: "الوحدة الثالثة: الهندسة" },
  { id: 4, label: "الوحدة الرابعة: الإحصاء" },
];
const LEVELS = [
  { id: "easy", label: "سهل" },
  { id: "medium", label: "متوسط" },
  { id: "hard", label: "صعب" },
] as const;
type Level = (typeof LEVELS)[number]["id"];
const LETTERS = ["أ", "ب", "ج", "د"];
const inp =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
const btn =
  "rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50";

type Draft = { lesson: string; text: string; options: string[]; answer: number };
const blank = (lesson: string): Draft => ({
  lesson,
  text: "",
  options: ["", "", "", ""],
  answer: 0,
});

export function ManualQuestions({ token }: { token: string }) {
  const qc = useQueryClient();
  const saveFn = useServerFn(teacherSaveQuestions);
  const [unit, setUnit] = useState(1);
  const [level, setLevel] = useState<Level>("easy");
  const lessons = (UNIT_LESSONS as Record<number, string[]>)[unit] ?? [];
  const [items, setItems] = useState<Draft[]>([blank(lessons[0] ?? "")]);
  const [busy, setBusy] = useState(false);

  const update = (i: number, patch: Partial<Draft>) =>
    setItems((a) => a.map((x, j) => (j === i ? { ...x, ...patch } : x)));
  const valid = (q: Draft) =>
    q.text.trim() &&
    q.options.every((o) => o.trim()) &&
    new Set(q.options.map((o) => o.trim())).size === 4;

  async function save() {
    const qs = items.filter(valid);
    if (!qs.length) {
      toast.error("اكتب السؤال و4 اختيارات مختلفة.");
      return;
    }
    if (qs.length < items.length) {
      toast.error("في أسئلة ناقصة أو اختياراتها مكررة.");
      return;
    }
    setBusy(true);
    try {
      const r = await saveFn({
        data: {
          token,
          unit,
          level,
          questions: qs.map((q) => ({
            lesson: q.lesson || lessons[0] || "",
            text: q.text.trim(),
            options: q.options.map((o) => o.trim()),
            answer: q.answer,
            diagrams: [],
          })),
        },
      });
      toast.success(`تمت إضافة ${r.added} سؤال`);
      setItems([blank(lessons[0] ?? "")]);
      qc.invalidateQueries({ queryKey: ["teacher_questions"] });
      qc.invalidateQueries({ queryKey: ["teacher-test-question-counts"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "تعذّر حفظ الأسئلة.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="panel mt-8 p-5">
      <h2 className="font-semibold text-primary">كتابة أسئلة يدويًا</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        اكتب أي عدد من الأسئلة واختر الإجابة الصحيحة، وهتتضاف للاختبارات.
      </p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-muted-foreground">الوحدة</span>
          <select
            value={unit}
            onChange={(e) => {
              const u = Number(e.target.value);
              setUnit(u);
              const l = (UNIT_LESSONS as Record<number, string[]>)[u]?.[0] ?? "";
              setItems((a) => a.map((x) => ({ ...x, lesson: l })));
            }}
            className={inp}
          >
            {UNITS.map((u) => (
              <option key={u.id} value={u.id}>
                {u.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-muted-foreground">المستوى</span>
          <select value={level} onChange={(e) => setLevel(e.target.value as Level)} className={inp}>
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4 space-y-4">
        {items.map((q, i) => (
          <div key={i} className="rounded-md border border-border p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold">سؤال {i + 1}</span>
              {items.length > 1 && (
                <button
                  type="button"
                  aria-label="حذف السؤال"
                  onClick={() => setItems((a) => a.filter((_, j) => j !== i))}
                  className="text-destructive hover:opacity-80"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <select
              value={q.lesson}
              onChange={(e) => update(i, { lesson: e.target.value })}
              className={`${inp} mt-2`}
            >
              {lessons.map((l) => (
                <option key={l} value={l}>
                  {l}
                </option>
              ))}
            </select>
            <textarea
              value={q.text}
              onChange={(e) => update(i, { text: e.target.value })}
              placeholder="نص السؤال"
              rows={2}
              className={`${inp} mt-2`}
            />
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {q.options.map((o, k) => (
                <label key={k} className="flex items-center gap-2 text-sm">
                  <input
                    type="radio"
                    name={`ans-${i}`}
                    checked={q.answer === k}
                    onChange={() => update(i, { answer: k })}
                    aria-label={`الإجابة الصحيحة ${LETTERS[k]}`}
                  />
                  <span>{LETTERS[k]})</span>
                  <input
                    value={o}
                    onChange={(e) =>
                      update(i, {
                        options: q.options.map((x, j) => (j === k ? e.target.value : x)),
                      })
                    }
                    placeholder={`الاختيار ${LETTERS[k]}`}
                    className={inp}
                  />
                </label>
              ))}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">اختار الدائرة جنب الإجابة الصحيحة.</p>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setItems((a) => [...a, blank(lessons[0] ?? "")])}
          className="flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm hover:border-primary hover:text-primary"
        >
          <Plus className="h-4 w-4" /> سؤال جديد
        </button>
        <button type="button" onClick={save} disabled={busy} className={btn}>
          إضافة الأسئلة ({items.length})
        </button>
      </div>
    </div>
  );
}
