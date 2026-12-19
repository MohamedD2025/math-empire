import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";

// Username-only login: the backend requires an email, so each username maps to a
// deterministic internal address that is never shown to students.
const USERNAME_RE = /^[a-z0-9_]{3,20}$/;
const usernameToEmail = (u: string) => `${u}@students.dealfalcon.local`;

function PasswordField(props: React.InputHTMLAttributes<HTMLInputElement>) {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        {...props}
        type={show ? "text" : "password"}
        className={`${props.className ?? ""} pl-10`}
      />
      <button
        type="button"
        onClick={() => setShow((v) => !v)}
        aria-label={show ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
        aria-pressed={show}
        className="absolute inset-y-0 left-0 flex w-10 items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
      >
        {show ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}

const inputCls =
  "w-full rounded-md border border-border bg-secondary px-3 py-2.5 text-sm outline-none focus:border-primary";

export function EmailAuthForm() {
  const [mode, setMode] = useState<"signin" | "signup">("signup");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const u = username.trim().toLowerCase();
    if (!u) return setError("من فضلك اكتب اسم المستخدم.");
    if (!password) return setError("من فضلك اكتب كلمة المرور.");
    if (mode === "signup") {
      if (!USERNAME_RE.test(u))
        return setError("اسم المستخدم من 3 إلى 20 حرفًا إنجليزيًا أو رقمًا أو _ فقط.");
      if (password.length < 8) return setError("كلمة المرور لازم تكون 8 حروف على الأقل.");
      if (password !== confirm) return setError("كلمتا المرور غير متطابقتين.");
    }
    setBusy(true);
    try {
      if (mode === "signin") {
        const { error } = await supabase.auth.signInWithPassword({
          email: usernameToEmail(u),
          password,
        });
        if (error) {
          const m = error.message.toLowerCase();
          setError(
            m.includes("rate")
              ? "محاولات كثيرة، استنى شوية وجرّب تاني."
              : "اسم المستخدم أو كلمة المرور غير صحيحة.",
          );
        }
      } else {
        const { error } = await supabase.auth.signUp({
          email: usernameToEmail(u),
          password,
          options: { data: { full_name: u, username: u } },
        });
        if (error) {
          const m = error.message.toLowerCase();
          if (m.includes("already")) setError("اسم المستخدم ده مستخدم بالفعل، اختار اسم تاني.");
          else if (m.includes("pwned") || m.includes("weak") || m.includes("known"))
            setError("كلمة المرور ضعيفة أو مكشوفة، اختار كلمة أقوى.");
          else if (m.includes("rate")) setError("محاولات كثيرة، استنى شوية وجرّب تاني.");
          else setError("حصلت مشكلة، حاول مرة تانية.");
        }
      }
    } catch {
      toast.error("حصلت مشكلة، حاول مرة تانية.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div dir="rtl">
      <h3 className="mb-4 text-center text-lg font-semibold">
        {mode === "signin" ? "تسجيل الدخول" : "إنشاء حساب"}
      </h3>
      {mode === "signup" && (
        <p className="mb-4 rounded-lg border border-primary/25 bg-primary/5 px-3 py-2.5 text-center text-xs leading-6 text-muted-foreground">
          التسجيل باسم مستخدم وكلمة مرور فقط. لا نطلب رقم هاتف أو بريدًا إلكترونيًا حقيقيًا، ولا
          تحتاج إلى رفع صورة شخصية.
          <a href="/privacy" className="ms-1 font-semibold text-primary hover:underline">
            اعرف المزيد عن الخصوصية
          </a>
        </p>
      )}
      <form onSubmit={submit} className="space-y-3" noValidate>
        <input
          type="text"
          autoComplete="username"
          placeholder="اسم المستخدم"
          aria-label="اسم المستخدم"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          className={inputCls}
        />
        {mode === "signup" && (
          <p className="-mt-1 px-1 text-xs leading-5 text-muted-foreground">
            اسم المستخدم: من 3 إلى 20 حرفًا إنجليزيًا أو رقمًا أو (_) فقط، بدون مسافات أو علامة @ أو
            بريد إلكتروني مثل Gmail.
          </p>
        )}
        <PasswordField
          autoComplete={mode === "signup" ? "new-password" : "current-password"}
          placeholder="كلمة المرور"
          aria-label="كلمة المرور"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          className={inputCls}
        />
        {mode === "signup" && (
          <p className="-mt-1 px-1 text-xs leading-5 text-muted-foreground">
            كلمة المرور: 8 أحرف على الأقل. اختار كلمة قوية ومختلفة عن اسم المستخدم، ومتشاركهاش مع أي
            حد.
          </p>
        )}
        {mode === "signup" && (
          <PasswordField
            autoComplete="new-password"
            placeholder="تأكيد كلمة المرور"
            aria-label="تأكيد كلمة المرور"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={inputCls}
          />
        )}
        {error && (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        )}
        <button
          type="submit"
          disabled={busy}
          className="w-full rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-60"
        >
          {busy ? "لحظة..." : mode === "signin" ? "تسجيل الدخول" : "إنشاء الحساب"}
        </button>
      </form>
      <p className="mt-5 text-center text-sm font-medium text-foreground">
        {mode === "signup" ? "عندك حساب بالفعل؟ سجّل الدخول" : "أول مرة تستخدم التطبيق؟ أنشئ حسابك"}
      </p>
      <div className="mt-3 flex justify-center">
        <button
          type="button"
          onClick={() => {
            setMode(mode === "signin" ? "signup" : "signin");
            setError(null);
          }}
          className={
            mode === "signup"
              ? "w-full rounded-xl border border-amber-300/70 bg-gradient-to-r from-amber-400 via-yellow-300 to-amber-500 px-5 py-3.5 text-base font-extrabold text-slate-950 shadow-[0_0_18px_rgba(250,204,21,0.45)] transition-all duration-300 hover:scale-[1.02] hover:shadow-[0_0_28px_rgba(250,204,21,0.75)] active:scale-[0.99]"
              : "text-sm font-medium text-primary hover:underline"
          }
        >
          {mode === "signup" ? "تسجيل الدخول" : "إنشاء حساب"}
        </button>
      </div>
    </div>
  );
}
