import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { AppHeader } from "@/components/AppHeader";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";
import { AuthorChip } from "@/lib/profiles";
import { useIdentities } from "@/lib/identity";

export const Route = createFileRoute("/leaderboard")({
  head: () => ({
    meta: [
      { title: "لوحة المتصدرين | Math Empire" },
      {
        name: "description",
        content: "ترتيب طلاب Math Empire حسب النقاط المكتسبة من الإجابات الصحيحة.",
      },
      { property: "og:title", content: "لوحة المتصدرين | Math Empire" },
      {
        property: "og:description",
        content: "ترتيب الطلاب حسب مجموع النقاط في اختبارات الرياضيات.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: LeaderboardPage,
});

function LeaderboardPage() {
  const { session, loading } = useSession();
  const navigate = useNavigate();
  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [loading, session, navigate]);

  const { data: rows, isLoading } = useQuery({
    queryKey: ["leaderboard"],
    enabled: !!session,
    queryFn: async () => {
      const [{ data, error }, { data: stats }] = await Promise.all([
        supabase.rpc("leaderboard"),
        supabase.rpc("leaderboard_stats"),
      ]);
      if (error) throw error;
      const { data: st } = await supabase.rpc("user_streaks");
      const sm = new Map((st ?? []).map((s) => [s.user_id, s.streak]));
      const m = new Map((stats ?? []).map((s) => [s.user_id, s]));
      return (data ?? []).map((r) => ({
        ...r,
        stats: m.get(r.user_id),
        streak: sm.get(r.user_id) ?? 0,
      }));
    },
  });

  const { data: identities } = useIdentities((rows ?? []).map((r) => r.user_id));
  if (loading || !session) return <main className="hero-surface min-h-screen" />;
  const me = session.user.id;

  return (
    <div className="hero-surface min-h-screen">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-5xl px-5 py-10 text-start">
        <h1 className="font-display text-3xl font-semibold">لوحة المتصدرين</h1>
        <p className="mt-2 text-sm text-muted-foreground">ترتيب الطلاب حسب مجموع النقاط.</p>
        {(() => {
          const top = (rows ?? [])
            .filter((r) => r.streak > 0)
            .sort((a, b) => b.streak - a.streak)
            .slice(0, 5);
          const myStreak = rows?.find((r) => r.user_id === me)?.streak ?? 0;
          return (
            <div className="panel mt-6 p-4">
              <h2 className="font-display text-xl font-semibold">🔥 أصحاب أطول ستريك</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                حل اختبار واحد على الأقل كل يوم عشان الستريك ميتصفرش. الستريك بتاعك: 🔥{" "}
                <bdi dir="ltr">{myStreak}</bdi> يوم
              </p>
              {top.length === 0 ? (
                <p className="mt-3 text-sm text-muted-foreground">
                  لسه محدش بدأ ستريك — ابدأ النهاردة!
                </p>
              ) : (
                <ol className="mt-3 space-y-2 text-sm">
                  {top.map((r, i) => (
                    <li key={r.user_id} className="flex items-center justify-between gap-2">
                      <span className="truncate">
                        <bdi dir="ltr">{i + 1}.</bdi>{" "}
                        <AuthorChip
                          userId={r.user_id}
                          fallback={r.username}
                          identity={identities?.get(r.user_id)}
                        />
                      </span>
                      <span className="font-bold text-primary">
                        🔥 <bdi dir="ltr">{r.streak}</bdi> يوم
                      </span>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          );
        })()}
        <div className="panel mt-8 overflow-hidden">
          <table className="w-full text-sm">
            <thead className="border-b border-border text-muted-foreground">
              <tr>
                <th className="w-20 px-4 py-3 text-start font-medium">المركز</th>
                <th className="px-4 py-3 text-start font-medium">اسم المستخدم</th>
                <th className="w-24 px-4 py-3 text-start font-medium">النقاط</th>
              </tr>
            </thead>
            <tbody>
              {isLoading ? (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-muted-foreground">
                    جارٍ التحميل…
                  </td>
                </tr>
              ) : !rows?.length ? (
                <tr>
                  <td colSpan={3} className="px-4 py-6 text-center text-muted-foreground">
                    لا توجد نقاط بعد.
                  </td>
                </tr>
              ) : (
                rows.map((r) => {
                  const mine = r.user_id === me;
                  return (
                    <tr
                      key={r.user_id}
                      className={`border-b border-border/60 last:border-0 ${mine ? "bg-primary/10" : ""}`}
                    >
                      <td className="px-4 py-3 font-semibold text-primary">
                        <bdi dir="ltr">{r.rank}</bdi>
                      </td>
                      <td className="max-w-0 truncate px-4 py-3">
                        <AuthorChip
                          userId={r.user_id}
                          fallback={r.username}
                          identity={identities?.get(r.user_id)}
                        />
                        {r.streak > 0 && (
                          <span className="ms-2 text-xs font-bold text-primary">
                            🔥 <bdi dir="ltr">{r.streak}</bdi>
                          </span>
                        )}
                        {mine && <span className="ms-2 text-xs text-primary">(أنت)</span>}
                        <div className="mt-1 whitespace-normal text-xs text-muted-foreground">
                          <span className="text-primary/80">معلومات إضافية</span>
                          <div className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5">
                            <span>
                              السهل: <bdi dir="ltr">{Number(r.stats?.easy ?? 0)}</bdi> سؤال
                            </span>
                            <span>
                              المتوسط: <bdi dir="ltr">{Number(r.stats?.medium ?? 0)}</bdi> سؤال
                            </span>
                            <span>
                              الصعب: <bdi dir="ltr">{Number(r.stats?.hard ?? 0)}</bdi> سؤال
                            </span>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold">
                        <bdi dir="ltr">{r.points}</bdi>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
