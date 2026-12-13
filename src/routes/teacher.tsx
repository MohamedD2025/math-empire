import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye, EyeOff, Star } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { TeacherCollapsibleSection } from "@/components/TeacherCollapsibleSection";
import { QuestionUpload } from "@/components/QuestionUpload";
import { QuestionZipImport } from "@/components/QuestionZipImport";
import { ManualQuestions } from "@/components/ManualQuestions";
import { LessonManager } from "@/components/LessonManager";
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

function TeacherPage() {
  const [token, setToken] = useState<string | null>(null);
  return (
    <div className="hero-surface min-h-screen">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-5xl px-5 py-10 text-start">
        {token ? (
          <Dashboard token={token} onLogout={() => setToken(null)} />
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
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await login({ data: { code } });
      if (r.ok) onOk(r.token);
      else setError("كود المدرس غير صحيح. تأكد من كتابته ثم حاول مرة أخرى.");
    } catch (cause) {
      console.error("Teacher login request failed", cause);
      setError("تعذّر الاتصال بخادم تسجيل الدخول. حاول مرة أخرى.");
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
      {error && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          {error}
        </p>
      )}
      <button type="submit" disabled={busy || !code} className={`${btn} mt-4`}>
        {busy ? "جارٍ التحقق من الكود…" : "دخول"}
      </button>
    </form>
  );
}

function Dashboard({ token, onLogout }: { token: string; onLogout: () => void }) {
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
    refetch: refetchStudents,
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
      {error && (
        <div
          role="alert"
          className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-destructive/40 bg-destructive/5 p-4"
        >
          <p className="text-sm leading-6 text-destructive">
            تعذّر تحميل بيانات الطلاب. لم يتم تسجيل خروجك؛ يمكنك إعادة المحاولة أو تسجيل الدخول
            من جديد.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => void refetchStudents()}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-secondary"
            >
              إعادة المحاولة
            </button>
            <button
              type="button"
              onClick={onLogout}
              className="rounded-md border border-border px-3 py-2 text-sm hover:bg-secondary"
            >
              تسجيل الدخول من جديد
            </button>
          </div>
        </div>
      )}
      <TeacherCollapsibleSection
        title="الطلاب المسجلون"
        description="عرض ترتيب الطلاب ونقاطهم وإدارة حساباتهم."
        badge={`${rows?.length ?? 0} طالب`}
        defaultOpen
      >
        <div className="overflow-hidden">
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
            ) : error ? (
              <tr>
                <td colSpan={4} className="px-4 py-6 text-center text-sm text-destructive">
                  تعذّر تحميل قائمة الطلاب. استخدم زر إعادة المحاولة بالأعلى.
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
      </TeacherCollapsibleSection>

      <TeacherCollapsibleSection
        title="ملاحظات عن التطبيق"
        description="كل التقييمات والملاحظات التي يرسلها الطلاب من صفحة الملاحظات."
        badge={`${feedbackQuery.data?.length ?? 0} ملاحظة`}
      >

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
      </TeacherCollapsibleSection>

      <QuestionZipImport token={token} />
      <QuestionUpload token={token} />
      <ManualQuestions token={token} />
      <LessonManager token={token} />

      <TeacherCollapsibleSection
        title="حذف جميع المستخدمين"
        description="اكتب «حذف الجميع» للتأكيد. سيتم حذف جميع حسابات الطلاب وبياناتهم نهائيًا."
        tone="danger"
      >
        <div className="flex flex-wrap gap-2">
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
      </TeacherCollapsibleSection>
    </>
  );
}
