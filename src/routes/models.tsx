import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { FileText, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { AppHeader } from "@/components/AppHeader";
import { useSession } from "@/hooks/useSession";

export const Route = createFileRoute("/models")({
  head: () => ({ meta: [
    { title: "النماذج الاسترشادية | Math Empire" },
    { name: "description", content: "ارفع وافتح ملفات PDF داخل Math Empire." },
  ] }),
  component: ModelsPage,
});

function ModelsPage() {
  const { session, loading } = useSession();
  const navigate = useNavigate();
  const inputRef = useRef<HTMLInputElement>(null);
  const objectUrlRef = useRef<string | null>(null);
  const [pdf, setPdf] = useState<{ name: string; url: string } | null>(null);

  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [loading, session, navigate]);

  useEffect(() => () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
  }, []);

  function handleFile(file?: File) {
    if (!file) return;
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      toast.error("من فضلك اختار ملف PDF فقط");
      return;
    }
    const url = URL.createObjectURL(file);
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = url;
    setPdf({ name: file.name, url });
  }

  if (loading || !session) return (
    <div className="hero-surface flex min-h-screen items-center justify-center">
      <span className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
    </div>
  );

  return (
    <div className="hero-surface min-h-screen">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-5xl px-4 py-8 text-start sm:px-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-semibold sm:text-3xl">النماذج الاسترشادية</h1>
            <p className="mt-2 text-sm text-muted-foreground">ارفع ملف PDF لعرضه وقراءته داخل الموقع.</p>
          </div>
          <input ref={inputRef} type="file" accept="application/pdf,.pdf" className="hidden"
            onChange={(event) => { handleFile(event.target.files?.[0]); event.currentTarget.value = ""; }} />
          <button type="button" onClick={() => inputRef.current?.click()}
            className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90">
            <Upload className="h-4 w-4" /> {pdf ? "اختيار ملف PDF آخر" : "رفع ملف PDF"}
          </button>
        </div>
        {pdf ? (
          <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-card">
            <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
              <div className="flex min-w-0 items-center gap-2">
                <FileText className="h-5 w-5 shrink-0 text-primary" />
                <span className="truncate text-sm font-medium">{pdf.name}</span>
              </div>
              <button type="button" aria-label="إغلاق ملف PDF"
                onClick={() => {
                  if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
                  objectUrlRef.current = null;
                  setPdf(null);
                }}
                className="rounded-md p-1.5 text-muted-foreground hover:bg-secondary hover:text-foreground">
                <X className="h-4 w-4" />
              </button>
            </div>
            <iframe key={pdf.url} src={pdf.url} title={pdf.name}
              className="h-[75vh] min-h-[520px] w-full bg-white" />
          </section>
        ) : (
          <section className="mt-6 flex min-h-[280px] flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/60 px-5 py-12 text-center">
            <FileText className="h-12 w-12 text-primary" />
            <h2 className="mt-4 text-lg font-semibold">افتح نموذجك الاسترشادي</h2>
            <p className="mt-2 text-sm text-muted-foreground">اضغط على زر رفع ملف PDF واختار النموذج من جهازك، وهيظهر هنا داخل الموقع.</p>
          </section>
        )}
      </main>
    </div>
  );
}
