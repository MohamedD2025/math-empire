import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { PdfInlineViewer } from "@/components/PdfInlineViewer";
import { useServerFn } from "@tanstack/react-start";
import { FileText, Loader2, ShieldCheck, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/AppHeader";
import { TeacherLogin } from "@/components/TeacherCodeForm";
import { supabase } from "@/integrations/supabase/client";
import {
  getGuidanceModel,
  prepareGuidanceModelUpload,
  teacherDeleteGuidanceModel,
  teacherDeleteAllGuidanceModels,
} from "@/lib/models.functions";

export const Route = createFileRoute("/models")({
  head: () => ({
    meta: [
      { title: "النماذج الاسترشادية | Math Empire" },
      { name: "description", content: "النماذج الاسترشادية لطلاب Math Empire." },
    ],
  }),
  component: ModelsPage,
});
const MAX_BYTES = 50 * 1024 * 1024;
const button =
  "inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground disabled:opacity-50";

function ModelsPage() {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loginOpen, setLoginOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const getModel = useServerFn(getGuidanceModel);
  const prepare = useServerFn(prepareGuidanceModelUpload);
  const remove = useServerFn(teacherDeleteGuidanceModel);
  const removeAll = useServerFn(teacherDeleteAllGuidanceModels);
  const {
    data: model,
    isLoading,
    isError,
  } = useQuery({
    queryKey: ["guidance-model"],
    queryFn: () => getModel(),
    staleTime: 30_000,
  });

  async function upload(file?: File) {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("من فضلك اختار ملف PDF فقط");
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error("أقصى حجم لملف PDF هو 50 ميجا");
      return;
    }
    if (!token) return;
    setBusy(true);
    try {
      const signed = await prepare({ data: { token, fileSize: file.size } });
      const { error } = await supabase.storage
        .from(signed.bucket)
        .uploadToSignedUrl(signed.path, signed.token, file, {
          contentType: "application/pdf",
          cacheControl: "60",
          upsert: true,
        });
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["guidance-model"] });
      await qc.refetchQueries({ queryKey: ["guidance-model"] });
      toast.success("تم نشر النموذج لكل زوار الصفحة بنجاح");
    } catch {
      toast.error("تعذّر رفع النموذج. حاول مرة أخرى.");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  async function deleteModel() {
    if (!token || !confirm("هل تريد حذف النموذج الحالي من الصفحة عند كل الطلاب؟")) return;
    try {
      await remove({ data: { token } });
      await qc.invalidateQueries({ queryKey: ["guidance-model"] });
      toast.success("تم حذف النموذج");
    } catch {
      setToken(null);
      toast.error("تعذّر حذف النموذج");
    }
  }

  async function deleteAllModels() {
    if (
      !token ||
      !window.confirm(
        "سيتم حذف كل الملفات المنشورة في صفحة النماذج الاسترشادية نهائيًا. هل تريد المتابعة؟",
      )
    )
      return;
    setBusy(true);
    try {
      const result = await removeAll({ data: { token } });
      await qc.invalidateQueries({ queryKey: ["guidance-model"] });
      await qc.refetchQueries({ queryKey: ["guidance-model"] });
      toast.success(
        result.count ? "تم حذف المحتوى بالكامل (" + result.count + " ملف)" : "لا يوجد محتوى لحذفه",
      );
    } catch {
      setToken(null);
      toast.error("تعذّر حذف محتوى النماذج");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="hero-surface min-h-screen">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-5xl px-4 py-8 text-start sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold sm:text-3xl">النماذج الاسترشادية</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              أي نموذج ينشره المدرس سيظهر تلقائيًا لكل من يفتح الصفحة، حتى من جهاز آخر.
            </p>
          </div>
          {token ? (
            <button
              onClick={() => setToken(null)}
              className="flex items-center gap-1 rounded-md border border-primary/40 px-3 py-2 text-xs text-primary"
            >
              <ShieldCheck className="h-4 w-4" /> خروج من وضع المدرس
            </button>
          ) : (
            <button
              onClick={() => setLoginOpen((v) => !v)}
              className="flex items-center gap-1 rounded-md border border-border px-3 py-2 text-xs text-muted-foreground"
            >
              <ShieldCheck className="h-4 w-4" /> إشراف المدرس
            </button>
          )}
        </div>
        {!token && loginOpen && (
          <div className="mt-4">
            <TeacherLogin
              onOk={(t) => {
                setToken(t);
                setLoginOpen(false);
              }}
            />
          </div>
        )}
        {token && (
          <section className="panel mt-5 flex flex-wrap items-center gap-3 p-4">
            <input
              ref={input}
              type="file"
              accept="application/pdf,.pdf"
              className="hidden"
              onChange={(e) => void upload(e.currentTarget.files?.[0])}
            />
            <button disabled={busy} onClick={() => input.current?.click()} className={button}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              {busy
                ? "جارٍ رفع ونشر النموذج..."
                : model
                  ? "استبدال ملف PDF المنشور"
                  : "رفع ملف PDF ونشره"}
            </button>
            {model && (
              <button
                disabled={busy}
                onClick={() => void deleteModel()}
                className="inline-flex items-center gap-2 rounded-lg border border-destructive/40 px-4 py-2.5 text-sm text-destructive"
              >
                <Trash2 className="h-4 w-4" /> حذف النموذج
              </button>
            )}
            <button
              disabled={busy}
              onClick={() => void deleteAllModels()}
              className="inline-flex items-center gap-2 rounded-lg border border-destructive/40 px-4 py-2.5 text-sm text-destructive disabled:opacity-50"
            >
              <Trash2 className="h-4 w-4" /> حذف المحتوى بالكامل
            </button>
            <p className="w-full text-xs text-muted-foreground">
              الرفع للمدرس فقط، والملف المنشور متاح للجميع. الحد الأقصى 50 ميجا.
            </p>
          </section>
        )}
        {isLoading ? (
          <div className="mt-8 flex justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-primary" />
          </div>
        ) : isError ? (
          <section className="panel mt-6 p-6 text-center text-sm text-muted-foreground">
            تعذّر تحميل النموذج حاليًا. حدّث الصفحة وحاول مرة أخرى.
          </section>
        ) : model ? (
          <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-card">
            <div className="flex items-center gap-2 border-b border-border px-4 py-3">
              <FileText className="h-5 w-5 shrink-0 text-primary" />
              <span className="truncate text-sm font-medium">النموذج الاسترشادي المنشور</span>
            </div>
            <PdfInlineViewer key={model.url} url={model.url} title={model.name} />
          </section>
        ) : (
          <section className="mt-6 flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 px-5 py-12 text-center">
            <FileText className="h-12 w-12 text-primary" />
            <h2 className="mt-4 text-lg font-semibold">لا يوجد نموذج منشور حتى الآن</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              سيظهر النموذج هنا تلقائيًا لكل الطلاب بمجرد أن يرفعه المدرس.
            </p>
          </section>
        )}
      </main>
    </div>
  );
}
