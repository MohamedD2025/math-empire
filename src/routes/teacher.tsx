import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Eye, EyeOff } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { QuestionUpload } from "@/components/QuestionUpload";
import { QuestionZipImport } from "@/components/QuestionZipImport";
import { ManualQuestions } from "@/components/ManualQuestions";
import { LessonManager } from "@/components/LessonManager";
import {
  teacherLogin,
  teacherListStudents,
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
  if (error) {
    onExpired();
    return null;
  }
  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["teacher_students"] });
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
      <div className="panel mt-8 overflow-hidden">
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

      <QuestionZipImport token={token} />
      <QuestionUpload token={token} />
      <ManualQuestions token={token} />
      <LessonManager token={token} />

      <div className="panel mt-8 p-5">
        <h2 className="font-semibold text-destructive">حذف جميع المستخدمين</h2>
        <p className="mt-2 text-sm text-muted-foreground">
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
    </>
  );
}
