import { useRef, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileUp, Loader2, X } from "lucide-react";
import {
  teacherListLessons,
  teacherUploadLessonFile,
  teacherSaveLesson,
  teacherDeleteLesson,
} from "@/lib/lessons.functions";
import { UNIT_LESSONS } from "@/lib/unit-lessons";
import { MarkdownText } from "@/components/MarkdownText";
import { TeacherCollapsibleSection } from "@/components/TeacherCollapsibleSection";

type FileRef = { path: string; name: string; size: number };
const UNIT_NAMES = [
  "",
  "الوحدة الأولى: الأعداد والعمليات عليها",
  "الوحدة الثانية: الجبر",
  "الوحدة الثالثة: الهندسة",
  "الوحدة الرابعة: الإحصاء",
];
const field =
  "w-full rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary";
const btn =
  "rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50";

const readAsDataURL = (f: File) =>
  new Promise<string>((ok, bad) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result));
    r.onerror = bad;
    r.readAsDataURL(f);
  });

export function LessonManager({ token }: { token: string }) {
  const qc = useQueryClient();
  const listFn = useServerFn(teacherListLessons);
  const uploadFn = useServerFn(teacherUploadLessonFile);
  const saveFn = useServerFn(teacherSaveLesson);
  const delFn = useServerFn(teacherDeleteLesson);
  const fileRef = useRef<HTMLInputElement | null>(null);
  const { data: rows } = useQuery({
    queryKey: ["teacher_lessons"],
    queryFn: () => listFn({ data: { token } }),
    retry: false,
  });
  const [lesson, setLesson] = useState("");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [files, setFiles] = useState<FileRef[]>([]);
  const [busy, setBusy] = useState(false);
  const dragDepth = useRef(0);
  const [dragActive, setDragActive] = useState(false);
  const existing = rows?.find((r) => r.lesson === lesson);

  function pick(l: string) {
    setLesson(l);
    const r = rows?.find((x) => x.lesson === l);
    setTitle(r?.title ?? "");
    setBody(r?.body ?? "");
    setFiles((r?.files as FileRef[] | undefined) ?? []);
  }

  async function addFiles(list: FileList | null) {
    if (!list?.length) return;
    setBusy(true);
    try {
      for (const f of Array.from(list)) {
        if (f.size > 10 * 1024 * 1024) {
          toast.error(`${f.name}: أكبر من 10 ميجابايت`);
          continue;
        }
        try {
          const r = await uploadFn({ data: { token, name: f.name, data: await readAsDataURL(f) } });
          setFiles((p) => [...p, r]);
        } catch (e) {
          toast.error(`${f.name}: ${e instanceof Error ? e.message : "تعذّر الرفع"}`);
        }
      }
    } finally {
      setBusy(false);
    }
  }

  async function save() {
    if (!body.trim() && !files.length) {
      toast.error("أضف نصًا أو ملفًا أولًا.");
      return;
    }
    setBusy(true);
    try {
      await saveFn({ data: { token, lesson, title, body, files } });
      toast.success("تم حفظ الدرس");
      qc.invalidateQueries({ queryKey: ["teacher_lessons"] });
      qc.invalidateQueries({ queryKey: ["lesson_contents"] });
    } catch {
      toast.error("تعذّر حفظ الدرس.");
    } finally {
      setBusy(false);
    }
  }

  async function del() {
    if (!window.confirm("حذف محتوى هذا الدرس وكل ملفاته؟")) return;
    setBusy(true);
    try {
      await delFn({ data: { token, lesson } });
      toast.success("تم حذف المحتوى");
      pick(lesson);
      setTitle("");
      setBody("");
      setFiles([]);
      qc.invalidateQueries({ queryKey: ["teacher_lessons"] });
      qc.invalidateQueries({ queryKey: ["lesson_contents"] });
    } finally {
      setBusy(false);
    }
  }

  return (
    <TeacherCollapsibleSection title="الدرس في نقط — إدارة محتوى الدروس">
      <select value={lesson} onChange={(e) => pick(e.target.value)} className={`${field} mt-4`}>
        <option value="">اختر الدرس…</option>
        {Object.entries(UNIT_LESSONS).map(([u, ls]) => (
          <optgroup key={u} label={UNIT_NAMES[Number(u)]}>
            {ls.map((l) => (
              <option key={l} value={l}>
                {l}
                {rows?.some((r) => r.lesson === l) ? " ✓" : ""}
              </option>
            ))}
          </optgroup>
        ))}
      </select>

      {lesson && (
        <div className="mt-4 space-y-3">
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="عنوان الدرس (اختياري)"
            className={field}
          />
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={8}
            dir="auto"
            placeholder={"اكتب الشرح هنا…\n- لكل نقطة ابدأ السطر بـ -\n**نص عريض** بين نجمتين"}
            className={field}
          />
          {body.trim() && (
            <div className="rounded-md border border-border/60 p-3">
              <p className="mb-2 text-xs text-muted-foreground">معاينة</p>
              <MarkdownText text={body} perLineDir />
            </div>
          )}
          <input
            ref={fileRef}
            type="file"
            multiple
            accept=".pdf,.doc,.docx,.ppt,.pptx,.png,.jpg,.jpeg"
            className="hidden"
            onChange={(e) => {
              void addFiles(e.target.files);
              e.target.value = "";
            }}
          />
          <div
            onDragEnter={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!busy) {
                dragDepth.current += 1;
                setDragActive(true);
              }
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              e.dataTransfer.dropEffect = "copy";
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.stopPropagation();
              dragDepth.current = Math.max(0, dragDepth.current - 1);
              if (dragDepth.current === 0) setDragActive(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              dragDepth.current = 0;
              setDragActive(false);
              if (!busy) void addFiles(e.dataTransfer.files);
            }}
            className={`rounded-lg border-2 border-dashed p-4 transition-colors ${dragActive ? "border-primary bg-primary/5" : "border-border/70"}`}
          >
            <div className="flex flex-col items-center justify-between gap-3 text-center sm:flex-row sm:text-start">
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <FileUp className={`h-5 w-5 ${dragActive ? "text-primary" : ""}`} />
                <span>
                  {dragActive
                    ? "أفلت الملفات هنا لإضافتها إلى الدرس"
                    : "اسحب الصور أو الملفات وأفلتها هنا"}
                </span>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => fileRef.current?.click()}
                className="flex items-center gap-2 rounded-md border border-border px-4 py-2 text-sm hover:border-primary hover:text-primary disabled:opacity-50"
              >
                {busy ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <FileUp className="h-4 w-4" />
                )}{" "}
                اختيار صور أو ملفات
              </button>
            </div>
            <p className="mt-2 text-center text-xs text-muted-foreground">
              PDF وWord وPowerPoint وPNG وJPG — حتى 10 ميجابايت للملف
            </p>
          </div>
          {files.length > 0 && (
            <ul className="space-y-1 text-sm">
              {files.map((f) => (
                <li
                  key={f.path}
                  className="flex items-center gap-2 rounded-md border border-border/60 px-2 py-1"
                >
                  <bdi className="min-w-0 flex-1 truncate">{f.name}</bdi>
                  <button
                    type="button"
                    aria-label="إزالة الملف"
                    onClick={() => setFiles((p) => p.filter((x) => x.path !== f.path))}
                    className="text-destructive"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={save} className={btn}>
              {existing ? "حفظ التعديلات" : "نشر الدرس"}
            </button>
            {existing && (
              <button
                type="button"
                disabled={busy}
                onClick={del}
                className="rounded-md border border-destructive px-4 py-2 text-sm text-destructive hover:bg-destructive/10 disabled:opacity-50"
              >
                حذف المحتوى
              </button>
            )}
          </div>
        </div>
      )}
    </TeacherCollapsibleSection>
  );
}
