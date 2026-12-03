import { useEffect, useRef, useState } from "react";
import { FileText, Loader2 } from "lucide-react";

type PdfDocument = import("pdfjs-dist").PDFDocumentProxy;

export function PdfInlineViewer({ url, title }: { url: string; title: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [document, setDocument] = useState<PdfDocument | null>(null);
  const [pageNumber, setPageNumber] = useState(1);
  const [pageCount, setPageCount] = useState(0);
  const [containerWidth, setContainerWidth] = useState(0);
  const [loading, setLoading] = useState(true);
  const [rendering, setRendering] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    let active = true;
    let loadingTask: import("pdfjs-dist").PDFDocumentLoadingTask | null = null;

    async function loadPdf() {
      setLoading(true);
      setError(false);
      setDocument(null);
      setPageNumber(1);
      try {
        const [pdfjs, worker] = await Promise.all([
          import("pdfjs-dist"),
          import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
        ]);
        if (!active) return;
        pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
        loadingTask = pdfjs.getDocument({
          url,
          withCredentials: false,
          useWorkerFetch: true,
          isEvalSupported: false,
        });
        const pdf = await loadingTask.promise;
        if (!active) {
          await pdf.destroy();
          return;
        }
        setPageCount(pdf.numPages);
        setDocument(pdf);
      } catch {
        if (active) setError(true);
      } finally {
        if (active) setLoading(false);
      }
    }

    void loadPdf();
    return () => {
      active = false;
      if (loadingTask) void loadingTask.destroy();
    };
  }, [url]);

  useEffect(() => {
    const element = containerRef.current;
    if (!element) return;
    const observer = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (width) setContainerWidth(width);
    });
    observer.observe(element);
    setContainerWidth(element.getBoundingClientRect().width);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!document || !canvasRef.current || containerWidth <= 0) return;
    let active = true;
    let renderTask: import("pdfjs-dist").RenderTask | null = null;

    async function renderPage() {
      setRendering(true);
      setError(false);
      try {
        const page = await document!.getPage(pageNumber);
        if (!active || !canvasRef.current) return;
        const baseViewport = page.getViewport({ scale: 1 });
        const availableWidth = Math.max(240, containerWidth - 16);
        const scale = Math.min(availableWidth / baseViewport.width, 2);
        const viewport = page.getViewport({ scale });
        const outputScale = Math.min(window.devicePixelRatio || 1, 2);
        const canvas = canvasRef.current;
        const context = canvas.getContext("2d", { alpha: false });
        if (!context) throw new Error("Canvas is not available");

        canvas.width = Math.floor(viewport.width * outputScale);
        canvas.height = Math.floor(viewport.height * outputScale);
        canvas.style.width = `${Math.floor(viewport.width)}px`;
        canvas.style.height = `${Math.floor(viewport.height)}px`;
        context.fillStyle = "#ffffff";
        context.fillRect(0, 0, canvas.width, canvas.height);

        renderTask = page.render({
          canvasContext: context,
          viewport,
          transform: outputScale === 1 ? undefined : [outputScale, 0, 0, outputScale, 0, 0],
          background: "#ffffff",
        });
        await renderTask.promise;
      } catch (cause) {
        const message = cause instanceof Error ? cause.message : "";
        if (active && !message.includes("Rendering cancelled")) setError(true);
      } finally {
        if (active) setRendering(false);
      }
    }

    void renderPage();
    return () => {
      active = false;
      renderTask?.cancel();
    };
  }, [document, pageNumber, containerWidth]);

  const previous = () => setPageNumber((page) => Math.max(1, page - 1));
  const next = () => setPageNumber((page) => Math.min(pageCount, page + 1));

  return (
    <section className="mt-6 overflow-hidden rounded-2xl border border-border bg-card" aria-label="معاينة ملف PDF داخل الموقع">
      <div className="flex min-w-0 items-center gap-2 border-b border-border px-3 py-3 sm:px-4">
        <FileText className="h-5 w-5 shrink-0 text-primary" />
        <span className="min-w-0 truncate text-sm font-medium">{title}</span>
        {pageCount > 0 && <span className="ms-auto shrink-0 text-xs text-muted-foreground">PDF · {pageCount} صفحة</span>}
      </div>

      <div className="flex items-center justify-between gap-2 border-b border-border bg-secondary/30 px-3 py-2" dir="rtl">
        <button
          type="button"
          onClick={previous}
          disabled={loading || rendering || pageNumber <= 1}
          className="rounded-md border border-border px-3 py-2 text-xs font-medium disabled:opacity-40"
        >
          الصفحة السابقة
        </button>
        <span className="text-xs font-medium tabular-nums text-muted-foreground">
          {pageCount ? `صفحة ${pageNumber} من ${pageCount}` : "جارٍ تجهيز المعاينة"}
        </span>
        <button
          type="button"
          onClick={next}
          disabled={loading || rendering || pageNumber >= pageCount}
          className="rounded-md border border-border px-3 py-2 text-xs font-medium disabled:opacity-40"
        >
          الصفحة التالية
        </button>
      </div>

      <div ref={containerRef} className="w-full min-w-0 overflow-x-auto bg-slate-200 p-2 sm:p-4">
        {(loading || rendering) && (
          <div className="flex min-h-40 items-center justify-center gap-2 text-sm text-slate-700">
            <Loader2 className="h-5 w-5 animate-spin" />
            {loading ? "جارٍ تحميل الملف للمعاينة..." : "جارٍ عرض الصفحة..."}
          </div>
        )}
        {error ? (
          <div className="flex min-h-40 flex-col items-center justify-center gap-2 px-4 text-center text-sm text-destructive">
            <FileText className="h-8 w-8" />
            تعذّر عرض الملف داخل الصفحة. حدّث الصفحة وحاول مرة أخرى.
          </div>
        ) : (
          <div className={loading ? "hidden" : "flex justify-center"}>
            <canvas
              ref={canvasRef}
              aria-label={`صفحة ${pageNumber} من ملف ${title}`}
              className="h-auto max-w-full bg-white shadow-md"
            />
          </div>
        )}
      </div>
    </section>
  );
}
