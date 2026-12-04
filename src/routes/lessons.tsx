import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { ChevronRight, Download, FileText } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { MarkdownText } from "@/components/MarkdownText";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";
import { UNIT_LESSONS } from "@/lib/unit-lessons";
import { isPreviewableImage } from "@/lib/community-files";
import { signLessonFiles } from "@/lib/lessons.functions";

export const Route = createFileRoute("/lessons")({
  head: () => ({
    meta: [
      { title: "الدرس في نقط | Math Empire" },
      {
        name: "description",
        content: "ملخصات دروس رياضيات الصف الثالث الإعدادي في نقاط من المدرس.",
      },
      { property: "og:title", content: "الدرس في نقط | Math Empire" },
      { property: "og:description", content: "ملخصات الدروس والملفات من المدرس." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LessonsPage,
});

type FileRef = { path: string; name: string; size: number };
type Row = { lesson: string; unit: number; title: string; body: string; files: FileRef[] };
const UNIT_NAMES = [
  "",
  "الوحدة الأولى: الأعداد والعمليات عليها",
  "الوحدة الثانية: الجبر",
  "الوحدة الثالثة: الهندسة",
  "الوحدة الرابعة: الإحصاء",
];

function LessonsPage() {
  const { session, loading } = useSession();
  const navigate = useNavigate();
  const [open, setOpen] = useState<string | null>(null);
  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [loading, session, navigate]);
  const { data: rows, isLoading } = useQuery({
    queryKey: ["lesson_contents"],
    enabled: Boolean(session),
    queryFn: async () => {
      const { data, error } = await supabase
        .from("lesson_contents")
        .select("lesson, unit, title, body, files");
      if (error) throw error;
      return (data ?? []) as unknown as Row[];
    },
  });
  const current = rows?.find((r) => r.lesson === open);

  return (
    <div className="hero-surface min-h-screen">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-4xl px-4 py-8 text-start sm:px-5">
        <h1 className="font-display text-3xl font-semibold">الدرس في نقط</h1>
        {current ? (
          <LessonView row={current} onBack={() => setOpen(null)} />
        ) : isLoading || !rows ? (
          <p className="mt-6 text-muted-foreground">جارٍ التحميل…</p>
        ) : !rows.length ? (
          <p className="mt-6 text-muted-foreground">لم يتم نشر أي دروس بعد.</p>
        ) : (
          <div className="mt-6 space-y-5">
            {Object.entries(UNIT_LESSONS).map(([u, ls]) => {
              const published = ls.filter((l) => rows.some((r) => r.lesson === l));
              if (!published.length) return null;
              return (
                <section key={u} className="panel p-4">
                  <h2 className="font-semibold text-primary">{UNIT_NAMES[Number(u)]}</h2>
                  <ul className="mt-3 space-y-2">
                    {published.map((l) => (
                      <li key={l}>
                        <button
                          onClick={() => setOpen(l)}
                          className="w-full rounded-md border border-border px-3 py-2.5 text-start text-sm transition-colors hover:border-primary hover:text-primary"
                        >
                          {l}
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

function LessonView({ row, onBack }: { row: Row; onBack: () => void }) {
  const signFiles = useServerFn(signLessonFiles);
  const {
    data: urls,
    isError: urlsError,
    isLoading: urlsLoading,
  } = useQuery({
    queryKey: ["lesson_urls", row.lesson, row.files.map((f) => f.path).join()],
    enabled: row.files.length > 0,
    queryFn: async () => {
      const result = await signFiles({
        data: { lesson: row.lesson, paths: row.files.map((file) => file.path) },
      });
      return Object.fromEntries(result.urls.map((file) => [file.path, file.signedUrl]));
    },
    staleTime: 50 * 60 * 1000,
  });
  return (
    <div className="mt-6">
      <button
        onClick={onBack}
        className="mb-4 flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
      >
        <ChevronRight className="h-4 w-4" /> كل الدروس
      </button>
      <article className="panel space-y-4 p-5">
        <div>
          <p className="text-xs text-muted-foreground">{row.lesson}</p>
          {row.title && <h2 className="mt-1 text-xl font-semibold">{row.title}</h2>}
        </div>
        {row.body.trim() && (
          <div className="text-base">
            <MarkdownText text={row.body} perLineDir />
          </div>
        )}
        {row.files
          .filter((f) => isPreviewableImage(f.name))
          .map((f) =>
            urls?.[f.path] ? (
              <img
                key={f.path}
                src={urls[f.path]}
                alt={f.name}
                className="mx-auto block h-auto max-h-[75vh] max-w-full rounded-md border border-border object-contain"
                loading="lazy"
                decoding="async"
              />
            ) : null,
          )}
        {urlsLoading && <p className="text-sm text-muted-foreground">جارٍ تحميل صور الدرس…</p>}
        {urlsError && (
          <p className="text-sm text-destructive">
            تعذّر تحميل صور الدرس. حدّث الصفحة وحاول مرة أخرى.
          </p>
        )}
        {row.files.filter((f) => !isPreviewableImage(f.name)).length > 0 && (
          <ul className="space-y-2">
            {row.files
              .filter((f) => !isPreviewableImage(f.name))
              .map((f) => (
                <li key={f.path}>
                  <a
                    href={urls?.[f.path]}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex items-center gap-2 rounded-md border border-border px-3 py-2 text-sm hover:border-primary hover:text-primary"
                  >
                    <FileText className="h-4 w-4 shrink-0" />
                    <bdi className="min-w-0 flex-1 truncate">{f.name}</bdi>
                    <Download className="h-4 w-4 shrink-0" />
                  </a>
                </li>
              ))}
          </ul>
        )}
      </article>
    </div>
  );
}
