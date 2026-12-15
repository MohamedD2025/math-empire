import { Award, BookOpenCheck, Medal, Trophy } from "lucide-react";
import {
  computeAchievements,
  CERT_TEXT,
  type CertKind,
  type ResultRow,
} from "@/lib/achievements";
import { AchievementCertificateButton } from "@/components/CertificateButton";
import { useMyResults } from "@/components/useMyResults";

type CertificateItem = {
  kind: CertKind;
  count: number;
  current: number;
  target: number;
  progress: string;
};

const THEMES: Record<
  CertKind,
  { icon: typeof Award; card: string; iconWrap: string; title: string; bar: string }
> = {
  easy: {
    icon: BookOpenCheck,
    card: "border-sky-400/35 bg-gradient-to-br from-sky-500/10 via-card to-card",
    iconWrap: "bg-sky-500/15 text-sky-300",
    title: "text-sky-300",
    bar: "bg-sky-400",
  },
  medium: {
    icon: Medal,
    card: "border-amber-400/40 bg-gradient-to-br from-amber-400/15 via-card to-card",
    iconWrap: "bg-amber-400/15 text-amber-300",
    title: "text-amber-300",
    bar: "bg-amber-400",
  },
  hard: {
    icon: Trophy,
    card: "border-violet-400/45 bg-gradient-to-br from-[#21164a] via-[#11152b] to-[#080b1c] text-white shadow-lg shadow-violet-950/20",
    iconWrap: "bg-amber-300/15 text-amber-200",
    title: "text-amber-200",
    bar: "bg-gradient-to-l from-amber-200 to-violet-300",
  },
};

export function MyCertificates({ hasManualGrant = false }: { hasManualGrant?: boolean }) {
  const { data } = useMyResults();
  const a = computeAchievements((data ?? []) as ResultRow[]);

  // MO DAWABA receives one manually granted certificate for every level.
  // Other accounts continue to use the achievement thresholds.
  const easyCerts = hasManualGrant ? Math.max(1, a.easyCerts) : a.easyCerts;
  const mediumCerts = hasManualGrant ? Math.max(1, a.mediumCerts) : a.mediumCerts;
  const hardCerts = hasManualGrant ? Math.max(1, a.legendaryCerts) : a.legendaryCerts;
  const totalCerts = easyCerts + mediumCerts + hardCerts;
  const adminProgress = "شهادة مضافة إلى هذا الحساب من إدارة Math Empire";

  const items: CertificateItem[] = [
    {
      kind: "easy",
      count: easyCerts,
      current: hasManualGrant ? 3 : a.easyStreak % 3,
      target: 3,
      progress: hasManualGrant
        ? adminProgress
        : "اختبارات سهلة كاملة متتالية نحو الشهادة التالية",
    },
    {
      kind: "medium",
      count: mediumCerts,
      current: hasManualGrant ? 2 : a.mediumStreak % 2,
      target: 2,
      progress: hasManualGrant
        ? adminProgress
        : "اختبارات متوسطة كاملة متتالية نحو الشهادة التالية",
    },
    {
      kind: "hard",
      count: hardCerts,
      current: hasManualGrant ? 5 : a.hardStreak % 5,
      target: 5,
      progress: hasManualGrant
        ? adminProgress
        : "إجابات صعبة صحيحة متتالية نحو الشهادة التالية",
    },
  ];

  return (
    <section dir="rtl" className="panel mt-6 overflow-hidden p-5 text-start sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold">
            <Award className="h-5 w-5 text-[#C9A227]" />
            شهاداتي وإنجازاتي
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            إنجازاتك محفوظة في سجل الاختبارات وتتحدث تلقائيًا بعد كل اختبار.
          </p>
        </div>
        <div className="inline-flex items-center gap-2 rounded-full border border-[#C9A227]/45 bg-[#C9A227]/10 px-4 py-2">
          <span className="text-xs text-muted-foreground">إجمالي الشهادات</span>
          <bdi dir="ltr" className="font-display text-lg font-bold text-[#C9A227]">
            {totalCerts}
          </bdi>
        </div>
      </div>

      <div className="mt-5 grid gap-4 sm:grid-cols-3">
        {items.map((item) => {
          const theme = THEMES[item.kind];
          const Icon = theme.icon;
          const percentage = Math.min(100, Math.max(0, (item.current / item.target) * 100));
          const eligible = item.count > 0;

          return (
            <article
              key={item.kind}
              className={`relative flex min-w-0 flex-col rounded-2xl border p-4 shadow-sm transition-shadow hover:shadow-md ${theme.card}`}
            >
              <div className="flex items-start gap-3">
                <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${theme.iconWrap}`}>
                  <Icon className="h-5 w-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className={`font-bold leading-6 ${theme.title}`}>
                    {CERT_TEXT[item.kind].heading}
                  </h3>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {item.kind === "easy"
                      ? "ثلاثة اختبارات كاملة"
                      : item.kind === "medium"
                        ? "اختباران كاملان"
                        : "خمس إجابات صحيحة متتالية"}
                  </p>
                </div>
              </div>

              <div className="mt-5 flex items-center justify-between gap-2 text-sm">
                <span className="text-muted-foreground">الشهادات المكتسبة</span>
                <bdi dir="ltr" className="font-display text-xl font-bold">
                  {item.count}
                </bdi>
              </div>

              <div className="mt-4">
                <div className="mb-2 flex items-center justify-between gap-2 text-[11px] text-muted-foreground">
                  <span>{item.progress}</span>
                  <bdi dir="ltr" className="shrink-0 font-semibold">
                    {item.current}/{item.target}
                  </bdi>
                </div>
                <div
                  role="progressbar"
                  aria-label={`التقدم نحو ${CERT_TEXT[item.kind].heading}`}
                  aria-valuemin={0}
                  aria-valuemax={item.target}
                  aria-valuenow={item.current}
                  className="h-2 overflow-hidden rounded-full bg-black/10 dark:bg-white/10"
                >
                  <div
                    className={`h-full rounded-full transition-[width] duration-500 ${theme.bar}`}
                    style={{ width: `${percentage}%` }}
                  />
                </div>
              </div>

              <div className="mt-auto pt-4">
                {eligible ? (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold text-emerald-500">
                      <span aria-hidden="true">✓ </span>مستحق للتحميل
                    </p>
                    <AchievementCertificateButton
                      kind={item.kind}
                      {...CERT_TEXT[item.kind]}
                      reason={
                        hasManualGrant
                          ? "شهادة مضافة إلى حساب MO DAWABA من إدارة Math Empire."
                          : CERT_TEXT[item.kind].reason
                      }
                      label="تحميل الشهادة"
                    />
                  </div>
                ) : (
                  <p className="rounded-lg border border-dashed border-border/80 px-3 py-2 text-center text-xs text-muted-foreground">
                    أكمل الشروط لتحصل على شهادتك
                  </p>
                )}
              </div>
            </article>
          );
        })}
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
    level === "easy" ? "المستوى السهل" : level === "medium" ? "المستوى المتوسط" : "المستوى الصعب";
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
      <div className="rounded-2xl border border-[#C9A227]/50 bg-gradient-to-l from-[#C9A227]/15 via-card to-card p-4">
        <p className="flex items-center gap-2 font-bold text-[#C9A227]">
          <Award className="h-5 w-5" />
          مبروك! حصلت على شهادة جديدة
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          اجتهادك ظهر في نتيجتك، وتقدر تحمل شهادتك الآن.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {earned.map((kind, index) => (
          <div
            key={kind + "-" + index}
            className="rounded-xl border border-[#C9A227]/50 bg-card p-4 shadow-sm"
          >
            <p className="font-semibold text-[#C9A227]">{CERT_TEXT[kind].heading}</p>
            <div className="mt-3">
              <AchievementCertificateButton kind={kind} {...CERT_TEXT[kind]} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
