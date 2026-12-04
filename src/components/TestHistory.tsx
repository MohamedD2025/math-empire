import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { QuestionText } from "@/components/QuestionText";
import { fmt, type TestQuestion } from "@/components/question-text.helpers";
import { QuestionDiagrams } from "@/components/QuestionDiagrams";

export function TestHistory() {
  const [openId, setOpenId] = useState<string | null>(null);
  const query = useQuery({
    queryKey: ["test_results"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("test_results")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const rows = query.data ?? [];

  return (
    <section dir="rtl" className="mt-8 text-start">
      <h2 className="text-xl font-semibold">نتائج الاختبارات</h2>
      {query.isLoading && <p className="mt-4 text-sm text-muted-foreground">جارٍ التحميل…</p>}
      {!query.isLoading && rows.length === 0 && (
        <div className="panel mt-4 p-6 text-center text-sm text-muted-foreground">
          لا توجد اختبارات بعد. ابدأ اختبارًا من صفحة الاختبارات.
        </div>
      )}
      <div className="mt-4 space-y-3">
        {rows.map((r) => {
          const open = openId === r.id;
          const qs = (r.questions as unknown as TestQuestion[]) ?? [];
          return (
            <div key={r.id} className="panel overflow-hidden">
              <button
                onClick={() => setOpenId(open ? null : r.id)}
                className="flex w-full flex-wrap items-center justify-between gap-3 px-5 py-4 text-start hover:bg-secondary/40"
              >
                <div>
                  <p className="font-medium">
                    اختبار · {r.difficulty} · {r.unit}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    الدرجة <bdi dir="ltr">{r.score}/10</bdi> · صحيحة {r.correct_count} · خاطئة{" "}
                    {r.incorrect_count} ·{" "}
                    <bdi dir="ltr">{new Date(r.created_at).toLocaleString("ar-EG")}</bdi>
                  </p>
                </div>
                <span className="text-xs text-primary">{open ? "إخفاء" : "عرض"}</span>
              </button>
              {open && (
                <ol className="space-y-4 border-t border-border px-5 py-5">
                  {qs.map((q, i) => (
                    <li key={i} className="text-sm">
                      <p className="leading-loose">
                        <span className="text-muted-foreground">{i + 1}. </span>
                        <QuestionText text={q.text} />
                      </p>
                      <QuestionDiagrams diagrams={q.diagrams} />
                      <p className={q.selected === q.answer ? "text-primary" : "text-destructive"}>
                        إجابتك:{" "}
                        {q.selected != null ? (
                          <QuestionText text={fmt(q.options[q.selected]!)} />
                        ) : (
                          "—"
                        )}
                      </p>
                      <p className="text-muted-foreground">
                        الإجابة الصحيحة: <QuestionText text={fmt(q.options[q.answer]!)} />
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
