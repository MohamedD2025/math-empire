import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { computeAchievements, CERT_TEXT, type CertKind } from "@/lib/achievements";
import { AchievementCertificateButton } from "@/components/CertificateButton";

export function useMyResults() {
  return useQuery({
    queryKey: ["test_results"],
    queryFn: async () => {
      const { data, error } = await supabase.from("test_results").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
}

export function MyCertificates() {
  const { data } = useMyResults();
  const a = computeAchievements((data ?? []) as never);
  const items: { kind: CertKind; count: number; progress: string }[] = [
    { kind: "easy", count: a.easyCerts, progress: `${a.easyPerfect % 3} من 3 اختبارات سهلة كاملة للشهادة التالية` },
    { kind: "medium", count: a.mediumCerts, progress: `${a.mediumPerfect % 2} من 2 اختبار متوسط كامل للشهادة التالية` },
    { kind: "hard", count: a.hardCerts, progress: "حل 5 أسئلة صعبة متتالية صح في اختبار واحد" },
  ];
  return (
    <section dir="rtl" className="panel mt-6 p-6 text-start">
      <h2 className="text-xl font-semibold">شهاداتي وإنجازاتي</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {items.map((it) => (
          <div key={it.kind} className="rounded-lg border border-border p-4">
            <p className="font-semibold text-primary">{CERT_TEXT[it.kind].heading}</p>
            <p className="mt-1 text-sm">عدد الشهادات: <bdi dir="ltr">{it.count}</bdi></p>
            <p className="mt-1 text-xs text-muted-foreground">{it.progress}</p>
            {it.count > 0 && (
              <div className="mt-3"><AchievementCertificateButton kind={it.kind} {...CERT_TEXT[it.kind]} label="تحميل الشهادة" /></div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Shown on the test result screen when the test just finished unlocked a certificate. */
export function JustEarned({ level, correct, streak }: { level: "easy" | "medium" | "hard"; correct: number; streak: number }) {
  const { data } = useMyResults();
  const a = computeAchievements((data ?? []) as never);
  let earned = false;
  if (level === "easy") earned = correct === 10 && a.easyPerfect > 0 && a.easyPerfect % 3 === 0;
  if (level === "medium") earned = correct === 10 && a.mediumPerfect > 0 && a.mediumPerfect % 2 === 0;
  if (level === "hard") earned = streak >= 5;
  if (!earned) return null;
  return (
    <div className="mt-6 rounded-lg border border-[#C9A227] bg-[#C9A227]/10 p-4">
      <p className="font-semibold text-[#C9A227]">🎉 مبروك! حصلت على {CERT_TEXT[level].heading}</p>
      <div className="mt-3"><AchievementCertificateButton kind={level} {...CERT_TEXT[level]} /></div>
    </div>
  );
}
