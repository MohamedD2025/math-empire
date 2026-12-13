import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Archive, FileUp, Loader2 } from "lucide-react";
import { teacherImportZipQuestions } from "@/lib/teacher-questions.functions";
import { parseQuestionZip, type ImportedZipQuestion } from "@/lib/question-zip-import";
import { UNIT_LESSONS } from "@/lib/unit-lessons";

const UNITS = ["الوحدة الأولى", "الوحدة الثانية", "الوحدة الثالثة", "الوحدة الرابعة"];

const normalize = (s: string) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[أإآ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, "");
const keyOf = (q: ImportedZipQuestion) =>
  `${q.unit}|${q.level}|${normalize(q.text)}::${q.options.map(normalize).sort().join("|")}`;

export function QuestionZipImport({ token }: { token: string }) {
  const input = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  const importFn = useServerFn(teacherImportZipQuestions);
  const [fileName, setFileName] = useState("");
  const [questions, setQuestions] = useState<ImportedZipQuestion[]>([]);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState(0);

  async function chooseFile(file?: File) {
    if (!file) return;
    setBusy(true);
    setQuestions([]);
    setFileName(file.name);
    setProgress(0);
    try {
      const parsed = await parseQuestionZip(file);
      setQuestions(parsed);
      toast.success(`تمت قراءة ${parsed.length} سؤالًا مع الصور`);
    } catch (e) {
      setFileName("");
      toast.error(e instanceof Error ? e.message : "تعذّر قراءة ملف ZIP.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function importQuestions() {
    if (!questions.length) return;
    setBusy(true);
    setProgress(0);
    let added = 0;
    let updated = 0;
    let unchanged = 0;
    try {
      // Remove repeats inside this ZIP only. Existing site questions are merged
      // on the server so their diagrams and corrected answer are not discarded.
      const unique: ImportedZipQuestion[] = [];
      const positions = new Map<string, number>();
      for (const question of questions) {
        const key = keyOf(question);
        const existingIndex = positions.get(key);
        if (existingIndex === undefined) {
          positions.set(key, unique.length);
          unique.push(question);
        } else if (question.diagrams.length > (unique[existingIndex]?.diagrams.length ?? 0)) {
          unique[existingIndex] = question;
        }
      }

      const groups = new Map<string, ImportedZipQuestion[]>();
      for (const q of unique) {
        const key = `${q.unit}|${q.level}`;
        groups.set(key, [...(groups.get(key) ?? []), q]);
      }
      const total = [...groups.values()].reduce((n, list) => n + Math.ceil(list.length / 5), 0);
      let done = 0;
      for (const [key, list] of groups) {
        const [u, l] = key.split("|");
        const unit = Number(u);
        const level = l as "easy" | "medium" | "hard";
        const lessons = (UNIT_LESSONS as Record<number, string[]>)[unit] ?? [];
        for (let start = 0; start < list.length; start += 5) {
          const batch = list.slice(start, start + 5).map((q) => ({
            lesson: lessons.includes(q.lesson) ? q.lesson : (lessons[0] ?? q.lesson),
            text: q.text,
            options: q.options,
            answer: q.answer,
            diagrams: q.diagrams,
          }));
          const result = await importFn({ data: { token, unit, level, questions: batch } });
          added += result.added;
          updated += result.updated;
          unchanged += result.unchanged;
          done += 1;
          setProgress(Math.round((done / Math.max(1, total)) * 100));
        }
      }
      const skippedInZip = questions.length - unique.length;
      toast.success(
        `تمت إضافة ${added} سؤالًا، وتحديث ${updated} سؤالًا موجودًا بصوره وإجاباته` +
          (unchanged ? `، دون تغيير ${unchanged} سؤالًا مطابقًا بالفعل` : "") +
          (skippedInZip ? `، واستبعاد ${skippedInZip} تكرارًا داخل الملف` : ""),
        { duration: 7000 },
      );
      setQuestions([]);
      setFileName("");
      qc.invalidateQueries({ queryKey: ["teacher_questions"] });
      qc.invalidateQueries({ queryKey: ["teacher-test-question-counts"] });
    } catch (e) {
      toast.error(
        `تمت إضافة ${added} وتحديث ${updated} سؤالًا حتى الآن. أعد الاستيراد لاستكمال الباقي دون تكرار.`,
      );
      console.error("ZIP question import failed", e);
    } finally {
      setBusy(false);
    }
  }

  const unitCounts = [1, 2, 3, 4].map((unit) => questions.filter((q) => q.unit === unit).length);
  const levelCounts = ["easy", "medium", "hard"].map(
    (level) => questions.filter((q) => q.level === level).length,
  );
  const imageCount = questions.reduce((n, q) => n + q.diagrams.length, 0);

  return (
    <section className="panel mt-8 p-5">
      <h2 className="flex items-center gap-2 font-semibold text-primary">
        <Archive className="h-5 w-5" /> استيراد أسئلة مصنّفة من ZIP
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        ارفع ملف الأسئلة المصنّف؛ سيُضاف نص كل سؤال واختياراته وصوره إلى الاختبارات حسب الوحدة
        والمستوى والدرس.
      </p>
      <input
        ref={input}
        type="file"
        accept=".zip,application/zip,application/x-zip-compressed"
        className="hidden"
        onChange={(e) => void chooseFile(e.target.files?.[0])}
      />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <button
          type="button"
          disabled={busy}
          onClick={() => input.current?.click()}
          className="inline-flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm hover:border-primary disabled:opacity-50"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <FileUp className="h-4 w-4" />}
          اختيار ملف ZIP
        </button>
        {fileName && (
          <span className="max-w-full truncate text-xs text-muted-foreground">{fileName}</span>
        )}
      </div>
      {questions.length > 0 && (
        <div className="mt-4 rounded-lg border border-border bg-muted/20 p-4">
          <p className="font-semibold">
            تمت قراءة {questions.length} سؤالًا و{imageCount} صورة.
          </p>
          <div className="mt-3 grid gap-2 text-sm sm:grid-cols-2">
            <p>حسب الوحدة: {unitCounts.map((n, i) => UNITS[i] + ": " + n).join(" · ")}</p>
            <p>
              حسب المستوى: سهل {levelCounts[0]} · متوسط {levelCounts[1]} · صعب {levelCounts[2]}
            </p>
          </div>
          {busy && (
            <div className="mt-3 h-2 overflow-hidden rounded-full bg-secondary">
              <div className="h-full bg-primary transition-all" style={{ width: progress + "%" }} />
            </div>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => void importQuestions()}
            className="mt-4 rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground disabled:opacity-50"
          >
            {busy
              ? "جاري الاستيراد " + progress + "%"
              : "إضافة " + questions.length + " سؤالًا إلى الاختبارات"}
          </button>
        </div>
      )}
    </section>
  );
}
