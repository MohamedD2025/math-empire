import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { CheckCircle2, Sparkles, Trash2 } from "lucide-react";
import {
  teacherGenerateTextQuestions,
  teacherSaveQuestions,
} from "@/lib/teacher-questions.functions";
import { UNIT_LESSONS } from "@/lib/unit-lessons";
import { splitManualQuestionText } from "@/lib/manual-question-text";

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
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary disabled:cursor-not-allowed disabled:opacity-60";
const btn =
  "rounded-md bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50";

type Draft = {
  lesson: string;
  text: string;
  options: string[];
  answer: number;
};

const GENERATION_BATCH_SIZE = 8;
const SAVE_BATCH_SIZE = 100;

export function ManualQuestions({ token }: { token: string }) {
  const qc = useQueryClient();
  const generateFn = useServerFn(teacherGenerateTextQuestions);
  const saveFn = useServerFn(teacherSaveQuestions);
  const [unit, setUnit] = useState(1);
  const [level, setLevel] = useState<Level>("easy");
  const [sourceText, setSourceText] = useState("");
  const [generatedQuestions, setGeneratedQuestions] = useState<Draft[]>([]);
  const [generating, setGenerating] = useState(false);
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generationError, setGenerationError] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveProgress, setSaveProgress] = useState(0);
  const [savedSoFar, setSavedSoFar] = useState(0);

  const lessons = (UNIT_LESSONS as Record<number, string[]>)[unit] ?? [];
  const sourceQuestions = useMemo(() => splitManualQuestionText(sourceText), [sourceText]);
  const inputTooLong = sourceQuestions.some((question) => question.length > 2000);

  function updateQuestion(index: number, patch: Partial<Draft>) {
    setGeneratedQuestions((current) =>
      current.map((question, position) =>
        position === index ? { ...question, ...patch } : question,
      ),
    );
  }

  function isValidQuestion(question: Draft) {
    return (
      question.text.trim().length > 0 &&
      Boolean(question.lesson) &&
      question.options.length === 4 &&
      question.options.every((option) => option.trim().length > 0) &&
      new Set(question.options.map((option) => option.trim().toLocaleLowerCase())).size === 4 &&
      Number.isInteger(question.answer) &&
      question.answer >= 0 &&
      question.answer <= 3
    );
  }

  async function generateChoices() {
    if (sourceQuestions.length === 0) {
      toast.error("اكتب الأسئلة وافصل بين كل سؤال والتاني بسطر ------.");
      return;
    }
    if (inputTooLong) {
      toast.error("في سؤال أطول من 2000 حرف. اختصره ثم حاول مرة أخرى.");
      return;
    }

    setGenerating(true);
    setGenerationError("");
    setGenerationProgress(0);
    setGeneratedQuestions([]);
    setSavedSoFar(0);
    setSaveProgress(0);

    try {
      for (let offset = 0; offset < sourceQuestions.length; offset += GENERATION_BATCH_SIZE) {
        const batch = sourceQuestions.slice(offset, offset + GENERATION_BATCH_SIZE);
        const result = await generateFn({
          data: { token, unit, level, questions: batch },
        });
        if (result.length !== batch.length) {
          throw new Error("عدد الأسئلة التي تم تجهيزها غير مطابق للمدخلات. أعد المحاولة.");
        }
        setGeneratedQuestions((current) => [...current, ...result]);
        setGenerationProgress(Math.min(offset + batch.length, sourceQuestions.length));
      }
      toast.success(
        `تم تجهيز ${sourceQuestions.length} سؤالًا بالاختيارات والإجابات الصحيحة. راجعها قبل الحفظ.`,
      );
    } catch (error) {
      const message =
        error instanceof Error ? error.message : "تعذّر توليد الاختيارات. حاول مرة أخرى.";
      setGenerationError(message);
      toast.error(message);
    } finally {
      setGenerating(false);
    }
  }

  async function save() {
    if (generatedQuestions.length === 0) return;
    const invalidIndex = generatedQuestions.findIndex((question) => !isValidQuestion(question));
    if (invalidIndex !== -1) {
      toast.error(
        `راجع السؤال رقم ${invalidIndex + 1}: تأكد من وجود 4 اختيارات مختلفة واختيار إجابة صحيحة.`,
      );
      return;
    }

    setSaving(true);
    setSaveProgress(0);
    let processed = 0;
    try {
      const pending = [...generatedQuestions];
      while (processed < pending.length) {
        const batch = pending.slice(processed, processed + SAVE_BATCH_SIZE);
        const result = await saveFn({
          data: {
            token,
            unit,
            level,
            questions: batch.map((question) => ({
              lesson: question.lesson,
              text: question.text.trim(),
              options: question.options.map((option) => option.trim()),
              answer: question.answer,
              diagrams: [],
            })),
          },
        });
        if (result.added !== batch.length) {
          throw new Error(
            "لم يتم تأكيد إضافة كل أسئلة الدفعة. راجع الأسئلة المتبقية وحاول مرة أخرى.",
          );
        }

        processed += batch.length;
        setGeneratedQuestions((current) => current.slice(batch.length));
        setSavedSoFar((current) => current + batch.length);
        setSaveProgress(processed);
        qc.invalidateQueries({ queryKey: ["teacher_questions"] });
        qc.invalidateQueries({ queryKey: ["teacher-test-question-counts"] });
      }

      toast.success(`تمت إضافة ${processed} سؤال إلى الاختبارات بنجاح.`);
      setSourceText("");
      setGeneratedQuestions([]);
      setSavedSoFar(0);
      setSaveProgress(0);
      setGenerationProgress(0);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذّر حفظ الأسئلة.");
    } finally {
      setSaving(false);
    }
  }

  function resetGenerated() {
    if (generating || saving) return;
    setGeneratedQuestions([]);
    setGenerationError("");
    setGenerationProgress(0);
    setSavedSoFar(0);
    setSaveProgress(0);
  }

  const allGeneratedValid =
    generatedQuestions.length > 0 && generatedQuestions.every(isValidQuestion);

  return (
    <div className="panel mt-8 p-5 sm:p-6">
      <div className="flex items-center gap-2">
        <Sparkles className="h-5 w-5 text-primary" />
        <h2 className="font-semibold text-primary">إضافة أسئلة نصية بالذكاء الاصطناعي</h2>
      </div>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        الصق أي عدد من الأسئلة النصية. افصل بين كل سؤال والتاني بسطر يحتوي على العلامة
        <bdi dir="ltr" className="mx-1 font-semibold text-foreground">
          ------
        </bdi>
        وسيتم إنشاء 4 اختيارات وتحديد الإجابة الصحيحة تلقائيًا لكل سؤال.
      </p>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">
          <span className="mb-1 block text-muted-foreground">الوحدة</span>
          <select
            value={unit}
            disabled={generating || saving || generatedQuestions.length > 0}
            onChange={(event) => setUnit(Number(event.target.value))}
            className={inp}
          >
            {UNITS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="text-sm">
          <span className="mb-1 block text-muted-foreground">المستوى</span>
          <select
            value={level}
            disabled={generating || saving || generatedQuestions.length > 0}
            onChange={(event) => setLevel(event.target.value as Level)}
            className={inp}
          >
            {LEVELS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
          <label htmlFor="bulk-questions" className="text-sm font-medium">
            نص الأسئلة
          </label>
          <span className="text-xs tabular-nums text-muted-foreground">
            {sourceQuestions.length} سؤال في النص
          </span>
        </div>
        <textarea
          id="bulk-questions"
          dir="auto"
          rows={10}
          value={sourceText}
          disabled={generating || saving || generatedQuestions.length > 0}
          onChange={(event) => setSourceText(event.target.value)}
          placeholder={
            "اكتب السؤال الأول هنا\n------\nاكتب السؤال الثاني هنا\n------\nاكتب السؤال الثالث هنا"
          }
          className={`${inp} resize-y leading-7`}
        />
        <p className="mt-2 text-xs leading-5 text-muted-foreground">
          كل جزء بين علامتي الفصل يُعتبر سؤالًا مستقلًا. الحد الأقصى لنص السؤال الواحد 2000 حرف.
        </p>
        {inputTooLong ? (
          <p className="mt-2 text-sm text-destructive">
            يوجد سؤال أطول من الحد المسموح (2000 حرف).
          </p>
        ) : null}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={generateChoices}
          disabled={
            generating ||
            saving ||
            sourceQuestions.length === 0 ||
            inputTooLong ||
            generatedQuestions.length > 0
          }
          className={btn}
        >
          <span className="inline-flex items-center gap-2">
            <Sparkles className="h-4 w-4" />
            {generating ? "جارٍ إنشاء الاختيارات..." : "توليد الاختيارات والإجابات"}
          </span>
        </button>
        {generatedQuestions.length > 0 && !saving ? (
          <button
            type="button"
            onClick={resetGenerated}
            className="rounded-md border border-border px-4 py-2.5 text-sm hover:border-primary"
          >
            مسح النتائج وإعادة الإدخال
          </button>
        ) : null}
      </div>

      {generating ? (
        <div className="mt-4 rounded-lg bg-secondary/60 p-3">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span>جارٍ تجهيز الأسئلة على دفعات</span>
            <span className="tabular-nums">
              {generationProgress}/{sourceQuestions.length}
            </span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-background">
            <div
              className="h-full rounded-full bg-primary transition-all"
              style={{
                width: `${(generationProgress / Math.max(sourceQuestions.length, 1)) * 100}%`,
              }}
            />
          </div>
        </div>
      ) : null}

      {generationError ? (
        <div
          role="alert"
          className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm text-destructive"
        >
          {generationError}
          {generatedQuestions.length > 0 ? (
            <span className="mt-1 block text-xs">
              الأسئلة التي تم تجهيزها بالفعل موجودة بالأسفل ويمكنك مراجعتها.
            </span>
          ) : null}
        </div>
      ) : null}

      {generatedQuestions.length > 0 ? (
        <section className="mt-6" aria-labelledby="generated-questions-title">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 id="generated-questions-title" className="font-semibold">
                مراجعة الأسئلة والاختيارات
              </h3>
              <p className="mt-1 text-xs leading-5 text-muted-foreground">
                راجع الإجابة الصحيحة التي حددها الذكاء الاصطناعي؛ يمكنك تغييرها أو تعديل الاختيارات
                قبل الحفظ.
              </p>
            </div>
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {generatedQuestions.length} سؤال جاهز
            </span>
          </div>

          <div className="mt-4 space-y-4">
            {generatedQuestions.map((question, index) => (
              <article key={index} className="rounded-xl border border-border p-3 sm:p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <span className="text-xs font-semibold text-primary">سؤال {index + 1}</span>
                    <p
                      dir="auto"
                      className="mt-2 whitespace-pre-wrap break-words text-sm leading-7"
                    >
                      {question.text}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    aria-label={`حذف السؤال ${index + 1}`}
                    onClick={() =>
                      setGeneratedQuestions((current) => current.filter((_, i) => i !== index))
                    }
                    className="shrink-0 rounded-md p-1.5 text-destructive hover:bg-destructive/10 disabled:opacity-50"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                <label className="mt-3 block text-xs text-muted-foreground">
                  الدرس
                  <select
                    value={question.lesson}
                    disabled={saving}
                    onChange={(event) => updateQuestion(index, { lesson: event.target.value })}
                    className={`${inp} mt-1`}
                  >
                    {lessons.map((lesson) => (
                      <option key={lesson} value={lesson}>
                        {lesson}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="mt-3 grid gap-2 sm:grid-cols-2">
                  {question.options.map((option, optionIndex) => {
                    const correct = question.answer === optionIndex;
                    return (
                      <div
                        key={optionIndex}
                        className={`flex items-center gap-2 rounded-lg border p-2.5 ${correct ? "border-emerald-500/50 bg-emerald-500/5" : "border-border"}`}
                      >
                        <input
                          type="radio"
                          name={`bulk-answer-${index}`}
                          checked={correct}
                          disabled={saving}
                          onChange={() => updateQuestion(index, { answer: optionIndex })}
                          aria-label={`تحديد الاختيار ${LETTERS[optionIndex]} كإجابة صحيحة للسؤال ${index + 1}`}
                        />
                        <span className="shrink-0 text-xs font-semibold">
                          {LETTERS[optionIndex]})
                        </span>
                        <input
                          value={option}
                          disabled={saving}
                          onChange={(event) =>
                            updateQuestion(index, {
                              options: question.options.map((item, position) =>
                                position === optionIndex ? event.target.value : item,
                              ),
                            })
                          }
                          className="min-w-0 flex-1 bg-transparent text-sm outline-none"
                          aria-label={`نص الاختيار ${LETTERS[optionIndex]} للسؤال ${index + 1}`}
                        />
                        {correct ? (
                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
                        ) : null}
                      </div>
                    );
                  })}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  اضغط الدائرة بجانب الاختيار الذي تراه صحيحًا.
                </p>
                {!isValidQuestion(question) ? (
                  <p className="mt-2 text-xs text-destructive">
                    راجع السؤال: يجب أن يحتوي على 4 اختيارات مختلفة وإجابة صحيحة محددة.
                  </p>
                ) : null}
              </article>
            ))}
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4">
            <div className="text-xs text-muted-foreground">
              {savedSoFar > 0
                ? `تم حفظ ${savedSoFar} سؤال بالفعل. المتبقي ${generatedQuestions.length}.`
                : "لم يتم حفظ الأسئلة بعد."}
              {saving ? (
                <span className="mt-1 block">تم حفظ {saveProgress} من الدفعة الحالية.</span>
              ) : null}
            </div>
            <button
              type="button"
              onClick={save}
              disabled={saving || generating || !allGeneratedValid}
              className={btn}
            >
              {saving
                ? "جارٍ حفظ الأسئلة..."
                : savedSoFar > 0
                  ? "استكمال حفظ الأسئلة المتبقية"
                  : `إضافة ${generatedQuestions.length} سؤال للاختبارات`}
            </button>
          </div>
        </section>
      ) : null}
    </div>
  );
}
