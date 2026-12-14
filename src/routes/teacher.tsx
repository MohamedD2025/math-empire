import { createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense, useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ChevronDown, Eye, EyeOff, Star } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
const QuestionUpload = lazy(() =>
  import("@/components/QuestionUpload").then((module) => ({
    default: module.QuestionUpload,
  })),
);
const QuestionZipImport = lazy(() =>
  import("@/components/QuestionZipImport").then((module) => ({
    default: module.QuestionZipImport,
  })),
);
const ManualQuestions = lazy(() =>
  import("@/components/ManualQuestions").then((module) => ({
    default: module.ManualQuestions,
  })),
);
const LessonManager = lazy(() =>
  import("@/components/LessonManager").then((module) => ({
    default: module.LessonManager,
  })),
);
import { FEEDBACK_AREAS, getFeedbackCategoryLabel, parseAppReview } from "@/lib/feedback-review";
import {
  teacherLogin,
  teacherListStudents,
  teacherListFeedback,
  teacherDeleteStudent,
  teacherDeleteAll,
} from "@/lib/teacher.functions";

export const Route = createFileRoute("/teacher")({
  head: () => ({
    meta: [
      { title: "المدرس | Math Empire" },
      { name: "description", content: "لوحة المدرس لإدارة حسابات الطلاب في Math Empire." },
      { property: "og:title", content: "المدرس | Math Empire" },
      { property: "og:description", content: "دخول المدرس لإدارة الطلاب." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex, nofollow" },
    ],
  }),
  component: TeacherPage,
});

const btn =
  "rounded-md bg-primary px-5 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90 disabled:opacity-50";
const dangerBtn =
  "rounded-md border border-destructive px-3 py-1.5 text-xs text-destructive hover:bg-destructive/10 disabled:opacity-50";

function LazyTeacherSection({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const sectionRef = useRef<HTMLDivElement>(null);
  const [shouldLoad, setShouldLoad] = useState(false);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node) return;

    if (typeof IntersectionObserver === "undefined") {
      setShouldLoad(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShouldLoad(true);
          observer.disconnect();
        }
      },
      { rootMargin: "700px 0px" },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={sectionRef}>
      {shouldLoad ? (
        <Suspense
          fallback={
            <div className="panel mt-8 flex min-h-40 items-center justify-center gap-3 p-5 text-sm text-muted-foreground" role="status">
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-primary" />
              جاري تحميل {label}...
            </div>
          }
        >
          {children}
        </Suspense>
      ) : (
        <div className="panel mt-8 flex min-h-40 items-center justify-center gap-3 p-5 text-sm text-muted-foreground" role="status">
          <span className="h-4 w-4 animate-spin rounded-full border-2 border-border border-t-primary" />
          سيتم تحميل {label} عند الوصول إليه...
        </div>
      )}
    </div>
  );
}

function CollapsibleSection({
  title,
  description,
  badge,
  children,
  defaultOpen = true,
}: {
  title: string;
  description?: string;
  badge?: ReactNode;
  children: ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  const [hasOpened, setHasOpened] = useState(defaultOpen);
  const contentId = useId();

  return (
    <section className="mt-8">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={contentId}
        onClick={() => {
          const nextOpen = !open;
          setOpen(nextOpen);
          if (nextOpen) setHasOpened(true);
        }}
        className="panel flex w-full items-center justify-between gap-4 p-4 text-start transition-colors hover:border-primary/40"
      >
        <span className="min-w-0">
          <span className="block font-display text-lg font-semibold">{title}</span>
          {description && (
            <span className="mt-1 block text-sm text-muted-foreground">{description}</span>
          )}
        </span>
        <span className="flex shrink-0 items-center gap-3">
          {badge && (
            <span className="rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
              {badge}
            </span>
          )}
          <ChevronDown
            aria-hidden="true"
            className={`h-5 w-5 text-muted-foreground transition-transform duration-200 ${open ? "rotate-180" : ""}`}
          />
        </span>
      </button>
      <div id={contentId} className={open ? "mt-3" : "hidden"}>
        {hasOpened ? children : null}
      </div>
    </section>
  );
}

function TeacherPage() {
  const [token, setToken] = useState<string | null>(null);
  return (
    <div className="hero-surface min-h-screen">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-5xl px-5 py-10 text-start">
        {token ? (
          <Dashboard token={token} onExpired={() => setToken(null)} />
        ) : (
          <Login onOk={setToken} />
        )}
      </main>
    </div>
  );
}

function Login({ onOk }: { onOk: (t: string) => void }) {
  const login = useServerFn(teacherLogin);
  const [code, setCode] = useState("");
  const [showCode, setShowCode] = useState(false);
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(false);
    try {
      const r = await login({ data: { code } });
      if (r.ok) onOk(r.token);
      else setError(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="panel mx-auto max-w-md p-6">
      <h1 className="font-display text-2xl font-semibold">المدرس</h1>
      <label htmlFor="tcode" className="mt-4 block text-sm text-muted-foreground">
        أدخل كود المدرس
      </label>
      <div className="relative mt-2">
        <input
          id="tcode"
          type={showCode ? "text" : "password"}
          dir="ltr"
          autoComplete="off"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          className="w-full rounded-md border border-border bg-background px-3 py-2 pl-10 text-sm outline-none focus:border-primary"
        />
        <button
          type="button"
          onClick={() => setShowCode((v) => !v)}
          aria-label={showCode ? "إخفاء الكود" : "إظهار الكود"}
          className="absolute inset-y-0 end-2 my-auto flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
        >
          {showCode ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-destructive">كود المدرس غير صحيح.</p>}
      <button type="submit" disabled={busy || !code} className={`${btn} mt-4`}>
        دخول
      </button>
    </form>
  );
}

function Dashboard({ token, onExpired }: { token: string; onExpired: () => void }) {
  const qc = useQueryClient();
  const listFn = useServerFn(teacherListStudents);
  const listFeedbackFn = useServerFn(teacherListFeedback);
  const delFn = useServerFn(teacherDeleteStudent);
  const delAllFn = useServerFn(teacherDeleteAll);
  const [busy, setBusy] = useState(false);
  const [confirmText, setConfirmText] = useState("");
  const {
    data: rows,
    isLoading,
    error,
  } = useQuery({
    queryKey: ["teacher_students"],
    queryFn: () => listFn({ data: { token } }),
    retry: false,
  });
  const feedbackQuery = useQuery({
    queryKey: ["teacher_feedback"],
    queryFn: () => listFeedbackFn({ data: { token } }),
    retry: false,
  });
  if (error) {
    onExpired();
    return null;
  }

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["teacher_students"] });
    qc.invalidateQueries({ queryKey: ["teacher_feedback"] });
    qc.invalidateQueries({ queryKey: ["leaderboard"] });
  };

  async function del(id: string) {
    if (!window.confirm("هل أنت متأكد من حذف هذا المستخدم؟ سيتم حذف حسابه وبياناته نهائيًا."))
      return;
    setBusy(true);
    try {
      await delFn({ data: { token, userId: id } });
      toast.success("تم حذف المستخدم");
      refresh();
    } catch {
      toast.error("تعذّر حذف المستخدم");
    } finally {
      setBusy(false);
    }
  }

  async function delAll() {
    if (confirmText !== "حذف الجميع") return;
    setBusy(true);
    try {
      await delAllFn({ data: { token, confirm: "حذف الجميع" } });
      toast.success("تم حذف جميع المستخدمين");
      setConfirmText("");
      refresh();
    } catch {
      toast.error("تعذّر حذف المستخدمين");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <h1 className="font-display text-3xl font-semibold">لوحة المدرس</h1>
      <CollapsibleSection
        title="إدارة الطلاب"
        description="عرض حسابات الطلاب وترتيبهم ونقاطهم."
        badge={`${rows?.length ?? 0} طالب`}
      >
        <div className="panel overflow-hidden">
          <table className="w-full table-fixed text-sm">
          <thead className="border-b border-border text-muted-foreground">
            <tr>
              <th className="w-16 px-3 py-3 text-start font-medium">المركز</th>
              <th className="px-3 py-3 text-start font-medium">اسم المستخدم</th>
              <th className="w-16 px-3 py-3 text-start font-medium">النقاط</th>
              <th className="w-28 px-3 py-3 text-start font-medium">
                <span className="sr-only">حذف</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {isLoading ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">
                  جارٍ التحميل…
                </td>
              </tr>
            ) : !rows?.length ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-muted-foreground">
                  لا يوجد طلاب مسجلون.
                </td>
              </tr>
            ) : (
              rows.map((r) => (
                <tr key={r.user_id} className="border-b border-border/60 last:border-0">
                  <td className="px-3 py-3 font-semibold text-primary">
                    <bdi dir="ltr">{r.rank}</bdi>
                  </td>
                  <td className="truncate px-3 py-3">
                    <bdi>{r.username}</bdi>
                  </td>
                  <td className="px-3 py-3 font-semibold">
                    <bdi dir="ltr">{r.points}</bdi>
                  </td>
                  <td className="px-3 py-3">
                    <button disabled={busy} onClick={() => del(r.user_id)} className={dangerBtn}>
                      حذف المستخدم
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
          </table>
        </div>
      </CollapsibleSection>

      <CollapsibleSection
        title="ملاحظات عن التطبيق"
        description="كل التقييمات والملاحظات التي يرسلها الطلاب من صفحة الملاحظات."
        badge={`${feedbackQuery.data?.length ?? 0} ملاحظة`}
      >
        <section className="panel p-5 sm:p-6" aria-label="قائمة ملاحظات الطلاب">
        {feedbackQuery.isLoading ? (
          <p className="py-8 text-center text-sm text-muted-foreground">جارٍ تحميل الملاحظات…</p>
        ) : feedbackQuery.isError ? (
          <div className="py-8 text-center">
            <p className="text-sm text-destructive">تعذّر تحميل ملاحظات التطبيق.</p>
            <button
              type="button"
              onClick={() => feedbackQuery.refetch()}
              className="mt-3 rounded-md border border-border px-4 py-2 text-sm hover:bg-secondary"
            >
              إعادة المحاولة
            </button>
          </div>
        ) : !feedbackQuery.data?.length ? (
          <p className="py-8 text-center text-sm text-muted-foreground">
            لا توجد ملاحظات حتى الآن.
          </p>
        ) : (
          <div className="mt-5 space-y-3">
            {feedbackQuery.data.map((item) => {
              const review = parseAppReview(item.feedback_text);
              return (
                <article
                  key={item.id}
                  className="rounded-xl border border-border/70 bg-background/50 p-4"
                >
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                    <span className="rounded-full bg-secondary px-2.5 py-1 text-xs font-medium">
                      {getFeedbackCategoryLabel(item.category)}
                    </span>
                    <span className="text-sm font-semibold">{item.username}</span>
                    <time dateTime={item.created_at} className="text-xs text-muted-foreground">
                      {new Date(item.created_at).toLocaleString("ar-EG", {
                        dateStyle: "medium",
                        timeStyle: "short",
                      })}
                    </time>
                    <span
                      className="ms-auto inline-flex items-center gap-0.5 text-amber-500"
                      aria-label={`التقييم العام ${item.rating} من 5`}
                    >
                      {Array.from({ length: item.rating }, (_, index) => (
                        <Star key={index} className="h-3.5 w-3.5 fill-current" />
                      ))}
                      <span className="ms-1 text-xs font-semibold text-foreground">
                        {item.rating}/5
                      </span>
                    </span>
                  </div>

                  {review ? (
                    <>
                      <div className="mt-4 grid gap-2 sm:grid-cols-2">
                        {FEEDBACK_AREAS.map((area) => {
                          const score = review.ratings[area.id];
                          return (
                            <div
                              key={area.id}
                              className="flex items-center justify-between gap-3 rounded-lg bg-secondary/50 px-3 py-2"
                            >
                              <span className="text-xs font-medium">{area.label}</span>
                              <span className="shrink-0 text-xs font-semibold">
                                {score === null ? (
                                  <span className="text-muted-foreground">لم يستخدمه</span>
                                ) : (
                                  <span className="inline-flex items-center gap-1 text-amber-600">
                                    <Star className="h-3 w-3 fill-current" />
                                    {score}/5
                                  </span>
                                )}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                      <p
                        dir="auto"
                        className="mt-4 whitespace-pre-wrap break-words text-sm leading-7"
                      >
                        {review.comment.trim() || "لا يوجد تعليق إضافي."}
                      </p>
                    </>
                  ) : (
                    <p
                      dir="auto"
                      className="mt-3 whitespace-pre-wrap break-words text-sm leading-7"
                    >
                      {item.feedback_text.trim() || "أرسل الطالب التقييم من غير كتابة تعليق."}
                    </p>
                  )}
                </article>
              );
            })}
          </div>
        )}
        </section>
      </CollapsibleSection>

      <CollapsibleSection
        title="استيراد الأسئلة من ZIP"
        description="استيراد دفعات الأسئلة من ملفات ZIP."
      >
        <LazyTeacherSection label="استيراد الأسئلة من ZIP">
          <QuestionZipImport token={token} />
        </LazyTeacherSection>
      </CollapsibleSection>
      <CollapsibleSection title="رفع الأسئلة" description="إضافة الأسئلة ورفع ملفاتها.">
        <LazyTeacherSection label="رفع الأسئلة">
          <QuestionUpload token={token} />
        </LazyTeacherSection>
      </CollapsibleSection>
      <CollapsibleSection
        title="إضافة الأسئلة يدويًا"
        description="كتابة الأسئلة وإضافتها يدويًا إلى بنك الأسئلة."
      >
        <LazyTeacherSection label="إضافة الأسئلة يدويًا">
          <ManualQuestions token={token} />
        </LazyTeacherSection>
      </CollapsibleSection>
      <CollapsibleSection title="إدارة الدروس" description="إضافة الدروس وتعديلها وإدارتها.">
        <LazyTeacherSection label="إدارة الدروس">
          <LessonManager token={token} />
        </LazyTeacherSection>
      </CollapsibleSection>

      <CollapsibleSection
        title="حذف جميع المستخدمين"
        description="إدارة حذف حسابات الطلاب وبياناتهم."
      >
        <div className="panel p-5">
        <p className="text-sm text-muted-foreground">
          اكتب «حذف الجميع» للتأكيد. سيتم حذف جميع حسابات الطلاب وبياناتهم نهائيًا.
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <input
            value={confirmText}
            onChange={(e) => setConfirmText(e.target.value)}
            placeholder="حذف الجميع"
            className="min-w-0 flex-1 rounded-md border border-border bg-background px-3 py-2 text-sm outline-none focus:border-destructive"
          />
          <button
            disabled={busy || confirmText !== "حذف الجميع"}
            onClick={delAll}
            className="rounded-md bg-destructive px-4 py-2 text-sm font-semibold text-destructive-foreground hover:opacity-90 disabled:opacity-50"
          >
            حذف جميع المستخدمين
          </button>
        </div>
        </div>
      </CollapsibleSection>
    </>
  );
}
