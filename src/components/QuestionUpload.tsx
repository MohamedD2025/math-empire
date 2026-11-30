import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileUp, Loader2, Trash2 } from "lucide-react";
import {
  teacherExtractQuestions,
  teacherSaveQuestions,
  teacherListQuestions,
  teacherDeleteQuestion,
  type ExtractedQuestion,
} from "@/lib/teacher-questions.functions";
import { QuestionText } from "@/components/TestsView";
import { QuestionDiagrams } from "@/components/QuestionDiagrams";
import { questionPages, splitQuestionPage, cropQuestionDiagrams } from "@/lib/question-pages";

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
const sel = "w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
const btn = "rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50";
type PreviewQuestion = ExtractedQuestion & { keep: boolean; reviewNotes?: string[] };

export function QuestionUpload({ token }: { token: string }) {
  const qc = useQueryClient();
  const extractFn = useServerFn(teacherExtractQuestions);
  const saveFn = useServerFn(teacherSaveQuestions);
  const listFn = useServerFn(teacherListQuestions);
  const delFn = useServerFn(teacherDeleteQuestion);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [unit, setUnit] = useState(1);
  const [level, setLevel] = useState<Level>("easy");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [pageNumber, setPageNumber] = useState(0);
  const [found, setFound] = useState<PreviewQuestion[] | null>(null);
  const { data: saved } = useQuery({ queryKey: ["teacher_questions"], queryFn: () => listFn({ data: { token } }), retry: false });

  async function extract() {
    if (!file) return;
    if (!/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(file.type) || file.size > 10 * 1024 * 1024) {
      toast.error("ارفع صورة (JPG/PNG/WEBP) أو ملف PDF أقل من 10 ميجابايت.");
      return;
    }
    setBusy(true);
    setPageNumber(0);
    setFound(null);
    try {
      const questions: PreviewQuestion[] = [];
      let page = 0;
      let sectionNumber = 0;
      let fallbacks = 0;
      let omitted = 0;

      for await (const pageImage of questionPages(file)) {
        page += 1;
        const sections = await splitQuestionPage(pageImage, 3);
        for (let sectionIndex = 0; sectionIndex < sections.length; sectionIndex += 1) {
          const image = sections[sectionIndex]!;
          sectionNumber += 1;
          setPageNumber(sectionNumber);
          const r = await extractFn({
            data: {
              token,
              unit,
              level,
              fileName: `${file.name} — صفحة ${page} — جزء ${sectionIndex + 1}`,
              file: image,
            },
          });
          fallbacks += r.fullPageFallbacks;
          omitted += r.omittedCandidates;
          for (const q of r.questions) {
            const { diagram_regions, reviewNotes, ...question } = q;
            const diagrams = await cropQuestionDiagrams(image, diagram_regions);
            questions.push({ ...question, diagrams, reviewNotes, keep: true });
          }
        }
      }

      // The overlapping reading bands can see the same question at their edges.
      // Deduplicate those repeats without dropping questions just because their
      // options are similar or one option needs manual review.
      const unique = new Map<string, PreviewQuestion>();
      for (const question of questions) {
        const textKey = question.text.toLocaleLowerCase("ar").replace(/[^\p{L}\p{N}]/gu, "");
        const optionsKey = question.options.map((option) => option.toLocaleLowerCase("ar").replace(/[^\p{L}\p{N}]/gu, "")).join("|");
        const key = `${textKey}::${optionsKey}`;
        if (!unique.has(key)) unique.set(key, question);
      }
      const extracted = [...unique.values()];

      if (!extracted.length) {
        toast.error("لم يتم العثور على أسئلة. جرّب صورة أوضح أو قصّ الصفحة.");
      } else {
        toast.success(`تم استخراج ${extracted.length} سؤالًا من ${sectionNumber} أجزاء.`);
      }
      if (omitted) toast.warning(`تعذّر قراءة نص ${omitted} عنصرًا؛ راجع الصفحة الأصلية.`);
      if (fallbacks) toast.warning("بعض الأسئلة تحتاج مراجعة الرسم الأصلي قبل إضافتها.");
      setFound(extracted);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "تعذّر قراءة الملف.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const selected = (found ?? []).filter((q) => q.keep);
    if (!selected.length) return;
    if (selected.some((q) => q.options.some((option) => !option.trim() || option.startsWith("اختيار غير مقروء")))) {
      toast.error("فيه اختيارات ناقصة. راجعها واكتب الاختيارات غير المقروءة قبل الحفظ.");
      return;
    }
    if (selected.some((q) => (q.reviewNotes ?? []).some((note) => note.includes("الإجابة الصحيحة")))) {
      toast.error("راجع الإجابة الصحيحة لكل سؤال قبل الحفظ.");
      return;
    }
    const qs = selected.map(({ keep: _k, reviewNotes: _review, ...q }) => q);
    setBusy(true);
    try {
      const r = await saveFn({ data: { token, unit, level, questions: qs } });
      toast.success(`تمت إضافة ${r.added} سؤال`);
      setFound(null);
      setFile(null);
      qc.invalidateQueries({ queryKey: ["teacher_questions"] });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "تعذّر حفظ الأسئلة.");
    } finally {
      setBusy(false);
    }
  }

  async function del(id: number) {
    if (!window.confirm("حذف هذا السؤال؟")) return;
    await delFn({ data: { token, id } });
    qc.invalidateQueries({ queryKey: ["teacher_questions"] });
  }

  return (
    <div className="panel mt-8 p-5">
      <h2 className="font-semibold text-primary">إضافة أسئلة من صورة أو ملف</h2>
      <p className="mt-1 text-sm text-muted-foreground">ارفع صورة أو ملف PDF فيه الأسئلة، واختر الوحدة والمستوى، وراجع الأسئلة المستخرجة قبل إضافتها.</p>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-muted-foreground">الوحدة</span>
          <select value={unit} onChange={(e) => { setUnit(Number(e.target.value)); setFound(null); }} className={sel}>
            {UNITS.map((u) => <option key={u.id} value={u.id}>{u.label}</option>)}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-muted-foreground">المستوى</span>
          <select value={level} onChange={(e) => setLevel(e.target.value as Level)} className={sel}>
            {LEVELS.map((l) => <option key={l.id} value={l.id}>{l.label}</option>)}
          </select>
        </label>
      </div>
      <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden"
        onChange={(e) => { setFile(e.target.files?.[0] ?? null); setFound(null); e.target.value = ""; }} />
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button type="button" onClick={() => fileRef.current?.click()} disabled={busy}
          className="flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm hover:border-primary hover:text-primary disabled:opacity-50">
          <FileUp className="h-4 w-4" /> اختيار صورة أو ملف
        </button>
        {file && <span className="min-w-0 truncate text-sm text-muted-foreground"><bdi>{file.name}</bdi></span>}
        <button type="button" onClick={extract} disabled={!file || busy} className={`${btn} flex items-center gap-2`}>
          {busy && !found ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {busy && !found && pageNumber ? `استخراج الجزء ${pageNumber}…` : "استخراج الأسئلة"}
        </button>
      </div>

      {found && found.length > 0 && (
        <div className="mt-5 space-y-3">
          <p className="text-sm text-muted-foreground">
            تم استخراج {found.length} سؤال. النص والاختيارات أدناه نصوص قابلة للتعديل قبل الحفظ:
          </p>
          {found.map((q, i) => (
            <div key={i} dir="rtl" className="space-y-3 rounded-md border border-border p-3 text-sm">
              <div className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={q.keep}
                  aria-label={`اختيار السؤال ${i + 1} للحفظ`}
                  className="mt-1"
                  onChange={(e) => setFound((items) => items?.map((item, index) =>
                    index === i ? { ...item, keep: e.target.checked } : item,
                  ) ?? null)}
                />
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs text-muted-foreground">{q.lesson}</p>
                    <span className="text-xs text-muted-foreground">السؤال {i + 1}</span>
                  </div>
                  <label className="mt-2 block text-xs font-semibold text-muted-foreground">نص السؤال</label>
                  <textarea
                    value={q.text}
                    rows={3}
                    onChange={(e) => setFound((items) => items?.map((item, index) =>
                      index === i ? { ...item, text: e.target.value } : item,
                    ) ?? null)}
                    className="mt-1 w-full rounded-md border border-border bg-background p-2 text-sm leading-7"
                  />
                  <QuestionDiagrams diagrams={q.diagrams} />
                  <p className="mt-3 text-xs font-semibold text-muted-foreground">الاختيارات</p>
                  <div className="mt-1 grid gap-2 sm:grid-cols-2">
                    {q.options.map((option, optionIndex) => (
                      <label key={optionIndex} className="flex items-center gap-2">
                        <span className="shrink-0 font-semibold">{LETTERS[optionIndex]})</span>
                        <input
                          value={option}
                          onChange={(e) => setFound((items) => items?.map((item, index) => {
                            if (index !== i) return item;
                            const options = item.options.map((value, j) => j === optionIndex ? e.target.value : value);
                            const reviewNotes = options.every((value) => value.trim() && !value.startsWith("اختيار غير مقروء"))
                              ? (item.reviewNotes ?? []).filter((note) => !note.includes("الاختيارات"))
                              : item.reviewNotes;
                            return reviewNotes === undefined
                              ? { ...item, options }
                              : { ...item, options, reviewNotes };
                          }) ?? null)}
                          className="min-w-0 flex-1 rounded-md border border-border bg-background px-2 py-2 text-sm"
                        />
                      </label>
                    ))}
                  </div>
                  <label className="mt-3 block text-xs font-semibold text-muted-foreground">
                    الإجابة الصحيحة
                    <select
                      value={q.answer}
                      onChange={(e) => setFound((items) => items?.map((item, index) =>
                        index === i
                          ? {
                              ...item,
                              answer: Number(e.target.value),
                              reviewNotes: (item.reviewNotes ?? []).filter((note) => !note.includes("الإجابة الصحيحة")),
                            }
                          : item,
                      ) ?? null)}
                      className={`${sel} mt-1 max-w-xs`}
                    >
                      {LETTERS.map((letter, answerIndex) => (
                        <option key={letter} value={answerIndex}>{letter}</option>
                      ))}
                    </select>
                  </label>
                  {(q.reviewNotes ?? []).length > 0 && (
                    <ul className="mt-3 list-inside list-disc space-y-1 text-xs text-amber-600">
                      {q.reviewNotes!.map((note, noteIndex) => <li key={noteIndex}>{note}</li>)}
                    </ul>
                  )}
                </div>
              </div>
            </div>
          ))}
          <button type="button" onClick={save} disabled={busy || !found.some((q) => q.keep)} className={btn}>
            إضافة الأسئلة المحددة إلى {UNITS[unit - 1]?.label.split(":")[0]} — {LEVELS.find((l) => l.id === level)?.label}
          </button>
        </div>
      )}

      {saved && saved.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-semibold">الأسئلة المضافة من المدرس ({saved.length})</summary>
          <ul className="mt-3 space-y-2">
            {saved.map((q) => (
              <li key={q.id} className="flex items-start gap-2 rounded-md border border-border/60 p-2 text-sm">
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">الوحدة {q.unit} · {LEVELS.find((l) => l.id === q.level)?.label} · {q.lesson}</p>
                  <p className="mt-1"><QuestionText text={q.text} /></p>
                  <QuestionDiagrams diagrams={q.diagrams} />
                </div>
                <button type="button" onClick={() => del(q.id)} aria-label="حذف السؤال" className="text-destructive hover:opacity-80">
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
