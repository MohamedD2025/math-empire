import {
  computeAchievements,
  CERT_TEXT,
  certificateNumber,
  type CertKind,
} from "@/lib/achievements";
import { AchievementCertificateButton } from "@/components/CertificateButton";
import { useMyResults } from "@/components/useMyResults";

export function MyCertificates() {
  const { data } = useMyResults();
  const a = computeAchievements((data ?? []) as never);
  const items: { kind: CertKind; count: number; progress: string }[] = [
    {
      kind: "easy",
      count: a.easyCerts,
      progress: `${a.easyPerfect % 3} من 3 اختبارات سهلة كاملة للشهادة التالية`,
    },
    {
      kind: "medium",
      count: a.mediumCerts,
      progress: `${a.mediumPerfect % 2} من 2 اختبار متوسط كامل للشهادة التالية`,
    },
    {
      kind: "hard",
      count: a.legendaryCerts,
      progress: `${a.correctAnswers % 5} من 5 إجابات صحيحة للشهادة الأسطورية التالية`,
    },
  ];
  return (
    <section dir="rtl" className="panel mt-6 p-6 text-start">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">شهاداتي وإنجازاتي</h2>
        <p className="rounded-full border border-[#C9A227]/50 bg-[#C9A227]/10 px-4 py-2 text-sm">
          إجمالي الشهادات:{" "}
          <bdi dir="ltr" className="font-bold text-[#C9A227]">
            {a.totalCerts}
          </bdi>
        </p>
      </div>
      <div className="mt-4 grid gap-4 sm:grid-cols-3">
        {items.map((it) => (
          <div
            key={it.kind}
            className={`rounded-xl border p-4 ${it.kind === "hard" ? "border-[#C9A227]/70 bg-gradient-to-br from-[#17113C] to-[#080B1C] text-white shadow-md shadow-[#C9A227]/10" : "border-border"}`}
          >
            <p
              className={`font-semibold ${it.kind === "hard" ? "text-[#FFE08A]" : "text-primary"}`}
            >
              {CERT_TEXT[it.kind].heading}
            </p>
            <p className="mt-1 text-sm">
              عدد الشهادات: <bdi dir="ltr">{it.count}</bdi>
            </p>
            <p
              className={`mt-1 text-xs ${it.kind === "hard" ? "text-white/70" : "text-muted-foreground"}`}
            >
              {it.progress}
            </p>
            {it.count > 0 && (
              <div className="mt-3">
                <AchievementCertificateButton
                  kind={it.kind}
                  {...CERT_TEXT[it.kind]}
                  certificateId={certificateNumber(it.kind, it.count)}
                  label="تحميل آخر شهادة"
                />
              </div>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}

/** Reveals new certificates after the completed result has been saved and reloaded. */
export function JustEarned({
  level,
  correct,
  resultSaved,
}: {
  level: "easy" | "medium" | "hard";
  correct: number;
  resultSaved: boolean;
}) {
  const { data, isFetching, isLoading } = useMyResults();
  if (!resultSaved || isLoading || isFetching || !data) return null;
  const a = computeAchievements(data as never);
  const earned: { kind: CertKind; serial: number }[] = [];
  if (level === "easy" && correct === 10 && a.easyPerfect > 0 && a.easyPerfect % 3 === 0)
    earned.push({ kind: "easy", serial: a.easyCerts });
  if (level === "medium" && correct === 10 && a.mediumPerfect > 0 && a.mediumPerfect % 2 === 0)
    earned.push({ kind: "medium", serial: a.mediumCerts });
  const before = Math.max(0, a.correctAnswers - correct);
  const added = Math.max(0, a.legendaryCerts - Math.floor(before / 5));
  for (let i = 0; i < added; i++)
    earned.push({ kind: "hard", serial: Math.floor(before / 5) + i + 1 });
  if (!earned.length) return null;
  return (
    <section aria-live="polite" className="mt-6 space-y-3">
      <p className="text-lg font-bold text-[#C9A227]">مبروك! حققت إنجازًا جديدًا 🎉</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {earned.map((item) => (
          <div
            key={`${item.kind}-${item.serial}`}
            className={`rounded-xl border p-4 ${item.kind === "hard" ? "border-[#C9A227] bg-gradient-to-br from-[#17113C] to-[#080B1C] text-white shadow-lg shadow-[#C9A227]/10" : "border-[#C9A227]/70 bg-[#C9A227]/10"}`}
          >
            <p
              className={`font-semibold ${item.kind === "hard" ? "text-[#FFE08A]" : "text-[#C9A227]"}`}
            >
              {CERT_TEXT[item.kind].heading}
            </p>
            <div className="mt-3">
              <AchievementCertificateButton
                kind={item.kind}
                {...CERT_TEXT[item.kind]}
                certificateId={certificateNumber(item.kind, item.serial)}
              />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
