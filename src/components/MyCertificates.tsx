import {
  computeAchievements,
  CERT_TEXT,
  EASY_LABEL,
  MEDIUM_LABEL,
  HARD_LABEL,
  type CertKind,
  type ResultRow,
} from "@/lib/achievements";
import { AchievementCertificateButton } from "@/components/CertificateButton";
import { useMyResults } from "@/components/useMyResults";

export function MyCertificates({ isAdmin = false }: { isAdmin?: boolean }) {
  const { data } = useMyResults();
  const a = computeAchievements((data ?? []) as ResultRow[]);
  // Admin receives one manually granted certificate for every level.
  // Other accounts continue to use the existing achievement thresholds.
  const easyCerts = isAdmin ? Math.max(1, a.easyCerts) : a.easyCerts;
  const mediumCerts = isAdmin ? Math.max(1, a.mediumCerts) : a.mediumCerts;
  const hardCerts = isAdmin ? Math.max(1, a.legendaryCerts) : a.legendaryCerts;
  const totalCerts = easyCerts + mediumCerts + hardCerts;
  const adminProgress = "شهادة مضافة إلى هذا الحساب من إدارة Math Empire";
  const items: { kind: CertKind; count: number; progress: string }[] = [
    {
      kind: "easy",
      count: easyCerts,
      progress: isAdmin
        ? adminProgress
        : (a.easyStreak % 3) + " من 3 اختبارات سهلة كاملة متتالية للشهادة التالية",
    },
    {
      kind: "medium",
      count: mediumCerts,
      progress: isAdmin
        ? adminProgress
        : (a.mediumStreak % 2) + " من 2 اختبارين متوسطين كاملين متتاليين للشهادة التالية",
    },
    {
      kind: "hard",
      count: hardCerts,
      progress: isAdmin
        ? adminProgress
        : (a.hardStreak % 5) + " من 5 إجابات صعبة صحيحة متتالية للشهادة الأسطورية التالية",
    },
  ];
  return (
    <section dir="rtl" className="panel mt-6 p-6 text-start">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold">شهاداتي وإنجازاتي</h2>
        <p className="rounded-full border border-[#C9A227]/50 bg-[#C9A227]/10 px-4 py-2 text-sm">
          إجمالي الشهادات:{" "}
          <bdi dir="ltr" className="font-bold text-[#C9A227]">
            {totalCerts}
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
                  reason={
                    isAdmin
                      ? "شهادة أضيفت إلى حساب Admin من إدارة Math Empire"
                      : CERT_TEXT[it.kind].reason
                  }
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

/** Reveals certificates only when the newly saved result crosses a threshold. */
export function JustEarned({
  level,
  resultSaved,
}: {
  level: "easy" | "medium" | "hard";
  resultSaved: boolean;
}) {
  const { data, isFetching, isLoading } = useMyResults();
  if (!resultSaved || isLoading || isFetching || !data?.length) return null;

  const rows = data as ResultRow[];
  const expectedDifficulty =
    level === "easy" ? EASY_LABEL : level === "medium" ? MEDIUM_LABEL : HARD_LABEL;
  if (rows[0]?.difficulty !== expectedDifficulty) return null;

  const after = computeAchievements(rows);
  const before = computeAchievements(rows.slice(1));
  const earned: CertKind[] = [];

  for (let i = before.easyCerts; i < after.easyCerts; i++) earned.push("easy");
  for (let i = before.mediumCerts; i < after.mediumCerts; i++) earned.push("medium");
  for (let i = before.legendaryCerts; i < after.legendaryCerts; i++) earned.push("hard");

  if (!earned.length) return null;
  return (
    <section aria-live="polite" className="mt-6 space-y-3">
      <p className="text-lg font-bold text-[#C9A227]">مبروك! حققت إنجازًا جديدًا 🎉</p>
      <div className="grid gap-3 sm:grid-cols-2">
        {earned.map((kind, index) => (
          <div
            key={kind + "-" + index}
            className={`rounded-xl border p-4 ${kind === "hard" ? "border-[#C9A227] bg-gradient-to-br from-[#17113C] to-[#080B1C] text-white shadow-lg shadow-[#C9A227]/10" : "border-[#C9A227]/70 bg-[#C9A227]/10"}`}
          >
            <p
              className={
                kind === "hard" ? "font-semibold text-[#FFE08A]" : "font-semibold text-[#C9A227]"
              }
            >
              {CERT_TEXT[kind].heading}
            </p>
            <div className="mt-3">
              <AchievementCertificateButton kind={kind} {...CERT_TEXT[kind]} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
