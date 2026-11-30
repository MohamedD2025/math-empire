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
import { QuestionText, fmt } from "@/components/TestsView";
import { QuestionDiagrams } from "@/components/QuestionDiagrams";
import { questionPages, questionSections, cropQuestionDiagrams } from "@/lib/question-pages";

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

type LocatedQuestion = ExtractedQuestion & {
  keep: boolean;
  sourcePage: number;
  sourceSection: number;
};

function normalizeQuestionPart(value: string): string {
  return value
    .normalize("NFKC")
    .toLocaleLowerCase("ar")
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[\u064B-\u065F\u0670ـ]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}]/gu, "");
}

function questionNumbers(value: string): string[] {
  const withoutQuestionNumber = value.replace(
    /^\s*(?:(?:سؤال|السؤال)\s*)?\d{1,3}\s*[).:\-،]\s*/iu,
    "",
  );
  return withoutQuestionNumber.match(/\d+(?:[.,]\d+)?/g) ?? [];
}

function editSimilarity(left: string, right: string): number {
  if (left === right) return 1;
  if (!left || !right) return 0;
  if (Math.abs(left.length - right.length) / Math.max(left.length, right.length) > 0.45) {
    return 0;
  }

  let previous = Array.from({ length: right.length + 1 }, (_, index) => index);
  let current = new Array<number>(right.length + 1);

  for (let i = 1; i <= left.length; i += 1) {
    current[0] = i;
    for (let j = 1; j <= right.length; j += 1) {
      const cost = left[i - 1] === right[j - 1] ? 0 : 1;
      current[j] = Math.min(
        previous[j]! + 1,
        current[j - 1]! + 1,
        previous[j - 1]! + cost,
      );
    }
    [previous, current] = [current, previous];
  }

  return 1 - previous[right.length]! / Math.max(left.length, right.length);
}

function optionsSimilarity(a: string[], b: string[]): number {
  const left = a.map(normalizeQuestionPart).sort();
  const right = b.map(normalizeQuestionPart).sort();
  if (left.length !== right.length || !left.length) return 0;
  return left.reduce((total, value, index) => total + editSimilarity(value, right[index]!), 0) / left.length;
}

function areOverlapDuplicates(a: LocatedQuestion, b: LocatedQuestion): boolean {
  if (a.sourcePage !== b.sourcePage) return false;
  // Deduplicate only across neighboring strips. Two similar questions that
  // Gemini found inside the very same strip may be intentionally distinct.
  if (a.sourceSection === b.sourceSection) return false;
  if (Math.abs(a.sourceSection - b.sourceSection) > 1) return false;

  const left = normalizeQuestionPart(a.text);
  const right = normalizeQuestionPart(b.text);
  if (!left || !right) return false;

  const leftNumbers = questionNumbers(a.text);
  const rightNumbers = questionNumbers(b.text);
  // Different math values normally indicate different questions, even if
  // their wording is otherwise almost identical.
  if (
    leftNumbers.length &&
    rightNumbers.length &&
    leftNumbers.join("|") !== rightNumbers.join("|")
  ) {
    return false;
  }

  const stemScore = editSimilarity(left, right);
  const optionsScore = optionsSimilarity(a.options, b.options);
  const shorter = left.length <= right.length ? left : right;
  const longer = left.length > right.length ? left : right;
  const isTruncatedCopy = longer.includes(shorter) && shorter.length / longer.length >= 0.68;

  return (stemScore >= 0.88 && optionsScore >= 0.72) ||
    (isTruncatedCopy && optionsScore >= 0.84);
}

function questionCompletenessScore(question: LocatedQuestion): number {
  return question.text.trim().length +
    question.options.reduce((total, option) => total + option.trim().length, 0) +
    question.diagrams.length * 180;
}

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
  const [found, setFound] = useState<(ExtractedQuestion & { keep: boolean })[] | null>(null);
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
      const questions: LocatedQuestion[] = [];
      let page = 0;
      let sectionsProcessed = 0;
      let fallbacks = 0;
      for await (const image of questionPages(file)) {
        setPageNumber(++page);
        const sections = await questionSections(image);

        // Extract from overlapping page regions using the same model, prompt,
        // schema and preview format as the original workflow.
        for (let sectionIndex = 0; sectionIndex < sections.length; sectionIndex += 1) {
          const section = sections[sectionIndex]!;
          sectionsProcessed += 1;
          const result = await extractFn({
            data: {
              token,
              unit,
              level,
              fileName: `${file.name} — ${page} — ${sectionIndex + 1}/${sections.length}`,
              file: section,
            },
          });
          fallbacks += result.fullPageFallbacks;
          for (const q of result.questions) {
            const { diagram_regions, ...question } = q;
            const diagrams = await cropQuestionDiagrams(section, diagram_regions);
            questions.push({
              ...question,
              diagrams,
              keep: true,
              sourcePage: page,
              sourceSection: sectionIndex,
            });
          }
        }
      }

      // Adjacent strips overlap intentionally. Compare only questions that
      // came from the same page and same/neighboring strips; use the stem and
      // all four options so different questions with similar wording survive.
      const unique: LocatedQuestion[] = [];
      let duplicatesRemoved = 0;

      for (const question of questions) {
        const duplicateIndex = unique.findIndex((existing) =>
          areOverlapDuplicates(existing, question),
        );

        if (duplicateIndex === -1) {
          unique.push(question);
          continue;
        }

        duplicatesRemoved += 1;
        const existing = unique[duplicateIndex]!;
        if (questionCompletenessScore(question) > questionCompletenessScore(existing)) {
          unique[duplicateIndex] = question;
        }
      }
      const completeQuestions = unique.map(
        ({ sourcePage: _page, sourceSection: _section, ...question }) => question,
      );

      if (!completeQuestions.length) toast.error("لم يتم العثور على أسئلة في الملف.");
      else toast.success(`تم استخراج ${completeQuestions.length} سؤالًا بعد حذف ${duplicatesRemoved} تكرارات من ${sectionsProcessed} أجزاء.`);
      if (fallbacks) toast.warning("حُفظت الصفحة كاملة لبعض الأشكال؛ راجعها قبل إضافة الأسئلة.");
      setFound(completeQuestions);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "تعذّر قراءة الملف.");
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    const qs = (found ?? []).filter((q) => q.keep).map(({ keep: _k, ...q }) => q);
    if (!qs.length) return;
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
          {busy && !found ? <Loader2 className="h-4 w-4 animate-spin" /> : null} {busy && !found && pageNumber ? `استخراج الصفحة ${pageNumber}…` : "استخراج الأسئلة"}
        </button>
      </div>

      {found && found.length > 0 && (
        <div className="mt-5 space-y-3">
          <p className="text-sm text-muted-foreground">تم العثور على {found.length} سؤال — ألغِ تحديد أي سؤال لا تريد إضافته:</p>
          {found.map((q, i) => (
            <label key={i} dir="rtl" className="block text-start rounded-md border border-border p-3 text-sm">
              <div className="flex items-start gap-2">
                <input type="checkbox" checked={q.keep} className="mt-1"
                  onChange={(e) => setFound((f) => f?.map((x, j) => (j === i ? { ...x, keep: e.target.checked } : x)) ?? null)} />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">{q.lesson}</p>
                  <p className="mt-1 font-medium leading-8"><QuestionText text={q.text} /></p>
                  <QuestionDiagrams diagrams={q.diagrams} />
                  <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                    {q.options.map((o, k) => (
                      <li key={k} className={k === q.answer ? "font-semibold text-primary" : ""}>
                        {LETTERS[k]}) <QuestionText text={fmt(o)} /> {k === q.answer ? "✓" : ""}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </label>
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
