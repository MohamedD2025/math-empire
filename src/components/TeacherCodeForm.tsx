import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Eye, EyeOff } from "lucide-react";
import { teacherLogin } from "@/lib/teacher.functions";

const btn =
  "rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50";

export function TeacherLogin({ onOk }: { onOk: (t: string) => void }) {
  const login = useServerFn(teacherLogin);
  const [code, setCode] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(false);
    try {
      const r = await login({ data: { code } });
      if (r.ok) {
        onOk(r.token);
        setCode("");
      } else setError(true);
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  }
  return (
    <form onSubmit={submit} className="panel mb-3 p-4" dir="rtl">
      <label htmlFor="gc-tcode" className="block text-sm text-muted-foreground">
        أدخل كود المدرس
      </label>
      <div className="mt-2 flex gap-2">
        <div className="relative min-w-0 flex-1">
          <input
            id="gc-tcode"
            type={show ? "text" : "password"}
            dir="ltr"
            autoComplete="off"
            value={code}
            onChange={(e) => setCode(e.target.value)}
            className="w-full rounded-md border border-border bg-background px-3 py-2 pl-10 text-sm outline-none focus:border-primary"
          />
          <button
            type="button"
            onClick={() => setShow((v) => !v)}
            aria-label={show ? "إخفاء الكود" : "إظهار الكود"}
            className="absolute inset-y-0 end-2 my-auto flex h-7 w-7 items-center justify-center rounded-md text-muted-foreground hover:text-foreground"
          >
            {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
        <button type="submit" disabled={busy || !code} className={btn}>
          دخول
        </button>
      </div>
      {error && <p className="mt-2 text-sm text-destructive">كود المدرس غير صحيح.</p>}
    </form>
  );
}
