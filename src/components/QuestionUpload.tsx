import { useRef, useState, type DragEvent } from "react";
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
import { QuestionText } from "@/components/QuestionText";
import { fmt } from "@/components/question-text.helpers";
import { QuestionDiagrams } from "@/components/QuestionDiagrams";
import { questionPages, cropQuestionDiagrams, splitQuestionPage } from "@/lib/question-pages";
import { TeacherCollapsibleSection } from "@/components/TeacherCollapsibleSection";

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
const sel =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
const btn =
  "rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50";

function normalizeQuestionForDuplicateCheck(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

function deduplicatePreviewQuestions<
  T extends { text: string; options: string[]; diagrams?: unknown[] },
>(items: T[]) {
  const positions = new Map<string, number>();
  const questions: T[] = [];
  for (const item of items) {
    const textKey = normalizeQuestionForDuplicateCheck(item.text);
    const optionsKey = item.options.map(normalizeQuestionForDuplicateCheck).sort().join("|");
    const key = textKey + "::" + optionsKey;
    if (!key) continue;
    const existingIndex = positions.get(key);
    if (existingIndex === undefined) {
      positions.set(key, questions.length);
      questions.push(item);
      continue;
    }

    // A cropped-page pass may recover a diagram missed by the full-page pass.
    // Keep the first copy's position but retain the recovered diagram.
    const previous = questions[existingIndex]!;
    if (!previous.diagrams?.length && item.diagrams?.length) {
      questions[existingIndex] = { ...previous, diagrams: item.diagrams };
    }
  }
  return { questions, duplicatesRemoved: items.length - questions.length };
}

export function QuestionUpload({ token }: { token: string }) {
  const qc = useQueryClient();
  const extractFn = useServerFn(teacherExtractQuestions);
  const saveFn = useServerFn(teacherSaveQuestions);
  const listFn = useServerFn(teacherListQuestions);
  const delFn = useServerFn(teacherDeleteQuestion);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);
  const [dragActive, setDragActive] = useState(false);
  const [unit, setUnit] = useState(1);
  const [level, setLevel] = useState<Level>("easy");
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [pageNumber, setPageNumber] = useState(0);
  const [found, setFound] = useState<(ExtractedQuestion & { keep: boolean })[] | null>(null);
  const [detectedQuestionCount, setDetectedQuestionCount] = useState(0);
  const [missingQuestionCount, setMissingQuestionCount] = useState(0);
  const [duplicatesRemoved, setDuplicatesRemoved] = useState(0);
  const { data: saved } = useQuery({
    queryKey: ["teacher_questions"],
    queryFn: () => listFn({ data: { token } }),
    retry: false,
  });

  // Both picker and drop target feed the same selected-file state and existing extraction flow.
  function selectFile(nextFile: File | null) {
    setFile(nextFile);
    setFound(null);
    setDetectedQuestionCount(0);
    setMissingQuestionCount(0);
    setDuplicatesRemoved(0);
  }

  function handleDragEnter(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (!event.dataTransfer.types.includes("Files")) return;
    dragDepthRef.current += 1;
    setDragActive(true);
  }

  function handleDragOver(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    if (event.dataTransfer.types.includes("Files")) event.dataTransfer.dropEffect = "copy";
  }

  function handleDragLeave(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setDragActive(false);
  }

  function handleDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    event.stopPropagation();
    dragDepthRef.current = 0;
    setDragActive(false);
    const droppedFile = event.dataTransfer.files?.[0];
    if (droppedFile) selectFile(droppedFile);
    else toast.error("اسحب صورة أو ملف PDF إلى هنا.");
  }

  async function extract() {
    if (!file) return;
    if (
      !/^(image\/(jpeg|png|webp)|application\/pdf)$/.test(file.type) ||
      file.size > 10 * 1024 * 1024
    ) {
      toast.error("ارفع صورة (JPG/PNG/WEBP) أو ملف PDF أقل من 10 ميجابايت.");
      return;
    }
    setBusy(true);
    setPageNumber(0);
    setFound(null);
    setDetectedQuestionCount(0);
    setMissingQuestionCount(0);
    setDuplicatesRemoved(0);
    try {
      const questions: (ExtractedQuestion & { keep: boolean })[] = [];
      let page = 0;
      let fallbacks = 0;
      let detectedAcrossPages = 0;
      let missingAcrossPages = 0;
      let modelDuplicates = 0;

      for await (const image of questionPages(file)) {
        setPageNumber(++page);
        const r = await extractFn({
          data: { token, unit, level, fileName: file.name + " — " + page, file: image },
        });

        fallbacks += r.fullPageFallbacks;
        detectedAcrossPages += r.detectedQuestionCount;
        modelDuplicates += r.duplicatesRemoved;

        const pageQuestions: (ExtractedQuestion & { keep: boolean })[] = [];
        for (const q of r.questions) {
          const { diagram_regions, ...question } = q;
          const diagrams = await cropQuestionDiagrams(image, diagram_regions);
          pageQuestions.push({ ...question, diagrams, keep: true });
        }

        // Recover missed questions by reading three overlapping horizontal bands.
        // This happens only when Gemini's count is higher than the extracted list.
        if (r.missingQuestionCount > 0) {
          try {
            const bands = await splitQuestionPage(image, 3, 0.12);
            for (let bandIndex = 0; bandIndex < bands.length; bandIndex += 1) {
              const bandImage = bands[bandIndex]!;
              try {
                const bandResult = await extractFn({
                  data: {
                    token,
                    unit,
                    level,
                    fileName: file.name + " — " + page + " — جزء " + (bandIndex + 1),
                    file: bandImage,
                  },
                });
                fallbacks += bandResult.fullPageFallbacks;
                modelDuplicates += bandResult.duplicatesRemoved;

                for (const q of bandResult.questions) {
                  const { diagram_regions, ...question } = q;
                  const diagrams = await cropQuestionDiagrams(bandImage, diagram_regions);
                  pageQuestions.push({ ...question, diagrams, keep: true });
                }
              } catch (bandError) {
                console.warn("Question extraction band failed", page, bandIndex + 1, bandError);
              }
            }
          } catch (splitError) {
            console.warn("Question page could not be segmented", page, splitError);
          }
        }

        const pageUnique = deduplicatePreviewQuestions(pageQuestions);
        modelDuplicates += pageUnique.duplicatesRemoved;
        missingAcrossPages += Math.max(0, r.detectedQuestionCount - pageUnique.questions.length);
        questions.push(...pageUnique.questions);
      }
      const deduplicated = deduplicatePreviewQuestions(questions);
      const uniqueQuestions = deduplicated.questions;
      const totalDetected = Math.max(0, detectedAcrossPages - deduplicated.duplicatesRemoved);
      const stillMissing = Math.max(missingAcrossPages, totalDetected - uniqueQuestions.length);
      const totalDuplicates = modelDuplicates + deduplicated.duplicatesRemoved;

      setFound(uniqueQuestions);
      setDetectedQuestionCount(totalDetected);
      setMissingQuestionCount(stillMissing);
      setDuplicatesRemoved(totalDuplicates);

      if (!uniqueQuestions.length && !stillMissing) {
        toast.error("لم يتم العثور على أسئلة في الملف.");
      }
      if (stillMissing > 0) {
        toast.warning(
          "تم التعرف على " +
            totalDetected +
            " سؤالًا، لكن أمكن استخراج " +
            uniqueQuestions.length +
            " فقط. راجع وضوح الصورة وأعد المحاولة قبل الحفظ.",
          { duration: 7000 },
        );
      }
      if (totalDuplicates > 0) {
        toast.info("تم استبعاد " + totalDuplicates + " سؤال مكرر تلقائيًا.");
      }
      if (fallbacks) {
        toast.warning("حُفظت الصفحة كاملة لبعض الأشكال؛ راجعها قبل إضافة الأسئلة.");
      }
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
      setDetectedQuestionCount(0);
      setMissingQuestionCount(0);
      setDuplicatesRemoved(0);
      qc.invalidateQueries({ queryKey: ["teacher_questions"] });
      qc.invalidateQueries({ queryKey: ["teacher-test-question-counts"] });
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
    <TeacherCollapsibleSection
      title="إضافة أسئلة من صورة أو ملف"
      description="ارفع صورة أو ملف PDF فيه الأسئلة، واختر الوحدة والمستوى، وراجع الأسئلة المستخرجة قبل إضافتها."
    >
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-muted-foreground">الوحدة</span>
          <select
            value={unit}
            onChange={(e) => {
              setUnit(Number(e.target.value));
              setFound(null);
            }}
            className={sel}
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
          <select value={level} onChange={(e) => setLevel(e.target.value as Level)} className={sel}>
            {LEVELS.map((l) => (
              <option key={l.id} value={l.id}>
                {l.label}
              </option>
            ))}
          </select>
        </label>
      </div>
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,application/pdf"
        className="hidden"
        onChange={(e) => {
          selectFile(e.target.files?.[0] ?? null);
          e.target.value = "";
        }}
      />
      <div
        onDragEnter={handleDragEnter}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`mt-3 rounded-xl border-2 border-dashed p-4 transition-colors ${dragActive ? "border-primary bg-primary/10" : "border-border bg-muted/20"}`}
        aria-label="منطقة سحب وإفلات ملفات الأسئلة"
      >
        <div className="flex flex-wrap items-center gap-2">
          <FileUp className="h-5 w-5 text-primary" />
          <span className="text-sm font-medium">
            {dragActive ? "أفلت الملف هنا" : "اسحب صورة الأسئلة أو ملف PDF وأفلته هنا"}
          </span>
          <span className="text-xs text-muted-foreground">
            JPG / PNG / WEBP / PDF — حتى 10 ميجابايت
          </span>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={busy}
            className="flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm hover:border-primary hover:text-primary disabled:opacity-50"
          >
            <FileUp className="h-4 w-4" /> اختيار صورة أو ملف
          </button>
          {file && (
            <span className="min-w-0 truncate text-sm text-muted-foreground">
              <bdi>{file.name}</bdi>
            </span>
          )}
          <button
            type="button"
            onClick={extract}
            disabled={!file || busy}
            className={`${btn} flex items-center gap-2`}
          >
            {busy && !found ? <Loader2 className="h-4 w-4 animate-spin" /> : null}{" "}
            {busy && !found && pageNumber ? `استخراج الصفحة ${pageNumber}…` : "استخراج الأسئلة"}
          </button>
        </div>
      </div>

      {found !== null && missingQuestionCount > 0 && (
        <p
          role="status"
          className="mt-4 rounded-md border border-amber-500/40 bg-amber-500/10 p-3 text-sm text-amber-200"
        >
          Gemini رصد {detectedQuestionCount} سؤالًا، لكن المستخرج حاليًا {found.length} فقط. ينقص{" "}
          {missingQuestionCount} سؤال. لن يتم تفعيل الحفظ حتى يكتمل الاستخراج.
        </p>
      )}
      {found !== null && duplicatesRemoved > 0 && (
        <p className="mt-3 text-xs text-muted-foreground">
          تم حذف {duplicatesRemoved} تكرارًا، وتُعرض الأسئلة الفريدة فقط.
        </p>
      )}
      {found && found.length > 0 && (
        <div className="mt-5 space-y-3">
          <p className="text-sm text-muted-foreground">
            تم استخراج {found.length} سؤالًا من أصل {detectedQuestionCount} — ألغِ تحديد أي سؤال لا
            تريد إضافته:
          </p>
          {found.map((q, i) => (
            <label
              key={i}
              dir="rtl"
              className="block text-start rounded-md border border-border p-3 text-sm"
            >
              <div className="flex items-start gap-2">
                <input
                  type="checkbox"
                  checked={q.keep}
                  className="mt-1"
                  onChange={(e) =>
                    setFound(
                      (f) =>
                        f?.map((x, j) => (j === i ? { ...x, keep: e.target.checked } : x)) ?? null,
                    )
                  }
                />
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">{q.lesson}</p>
                  <p className="mt-1 font-medium leading-8">
                    <QuestionText text={q.text} />
                  </p>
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
          <button
            type="button"
            onClick={save}
            disabled={busy || !found.some((q) => q.keep)}
            className={btn}
          >
            إضافة الأسئلة المحددة إلى {UNITS[unit - 1]?.label.split(":")[0]} —{" "}
            {LEVELS.find((l) => l.id === level)?.label}
          </button>
        </div>
      )}

      {saved && saved.length > 0 && (
        <details className="mt-6">
          <summary className="cursor-pointer text-sm font-semibold">
            الأسئلة المضافة من المدرس ({saved.length})
          </summary>
          <ul className="mt-3 space-y-2">
            {saved.map((q) => (
              <li
                key={q.id}
                className="flex items-start gap-2 rounded-md border border-border/60 p-2 text-sm"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-xs text-muted-foreground">
                    الوحدة {q.unit} · {LEVELS.find((l) => l.id === q.level)?.label} · {q.lesson}
                  </p>
                  <p className="mt-1">
                    <QuestionText text={q.text} />
                  </p>
                  <QuestionDiagrams diagrams={q.diagrams} />
                </div>
                <button
                  type="button"
                  onClick={() => del(q.id)}
                  aria-label="حذف السؤال"
                  className="text-destructive hover:opacity-80"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </TeacherCollapsibleSection>
  );
}
