import { FileText } from "lucide-react";

export function PdfInlineViewer({ url, title }: { url: string; title: string }) {
  // Let the browser's native PDF renderer handle Arabic shaping and embedded fonts.
  // Keep the document in an iframe so the student can read it without downloading it.
  const previewUrl = `${url}#toolbar=1&navpanes=0&view=FitH`;

  return (
    <section
      className="mt-6 overflow-hidden rounded-2xl border border-border bg-card"
      aria-label="معاينة ملف PDF داخل الموقع"
    >
      <div className="flex min-w-0 items-center gap-2 border-b border-border px-3 py-3 sm:px-4">
        <FileText className="h-5 w-5 shrink-0 text-primary" />
        <span className="min-w-0 truncate text-sm font-medium">{title}</span>
      </div>

      <iframe
        src={previewUrl}
        title={title}
        loading="lazy"
        className="block h-[78vh] min-h-[520px] w-full border-0 bg-white"
      />
    </section>
  );
}
