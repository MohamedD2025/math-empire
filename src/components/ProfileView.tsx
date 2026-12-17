import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Camera, Loader2, LogOut, Pencil, Trash2 } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";
import { Avatar } from "@/lib/profiles";
import { signAvatars } from "@/lib/identity";
import { useServerFn } from "@tanstack/react-start";
import { deleteMyAccount } from "@/lib/account.functions";
import { MyCertificates } from "@/components/MyCertificates";
import { hasManualCertificateGrant } from "@/lib/manual-certificate-account";

const inputCls =
  "w-full rounded-md border border-border bg-background/60 px-3 py-2 text-sm outline-none focus:border-primary";
const ALLOWED = ["image/png", "image/jpeg", "image/webp"];

export function ProfileView({ userId }: { userId?: string }) {
  const { session, loading } = useSession();
  const navigate = useNavigate();
  const qc = useQueryClient();
  useEffect(() => {
    if (!loading && !session) navigate({ to: "/auth", replace: true });
  }, [loading, session, navigate]);

  const me = session?.user.id;
  const target = userId ?? me;
  const isOwn = !!me && target === me;

  const { data: p, isLoading } = useQuery({
    queryKey: ["profile", target],
    enabled: !!session && !!target,
    queryFn: async () => {
      const { data, error } = await supabase.rpc("public_profile", { _user_id: target! });
      if (error) throw error;
      const row = data?.[0] ?? null;
      if (!row) return null;
      const urls = await signAvatars(row.avatar_path ? [row.avatar_path] : []);
      return { ...row, avatar_url: row.avatar_path ? (urls.get(row.avatar_path) ?? null) : null };
    },
  });

  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [bio, setBio] = useState("");
  const [busy, setBusy] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  function startEdit() {
    setName(p?.display_name ?? "");
    setBio(p?.bio ?? "");
    setEditing(true);
  }
  function refresh() {
    qc.invalidateQueries({ queryKey: ["profile", target] });
    qc.invalidateQueries({ queryKey: ["identities"] });
  }
  async function save(fields: {
    display_name?: string;
    bio?: string;
    avatar_path?: string | null;
  }) {
    const { error } = await supabase
      .from("profiles")
      .upsert({ user_id: me!, ...fields }, { onConflict: "user_id" });
    if (error) throw error;
  }

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await qc.cancelQueries();
      qc.clear();
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      navigate({ to: "/auth", replace: true });
    } catch {
      toast.error("تعذّر تسجيل الخروج. حاول مرة أخرى.");
      setSigningOut(false);
    }
  }

  async function onSave() {
    setBusy(true);
    try {
      await save({ display_name: name.trim().slice(0, 40), bio: bio.trim().slice(0, 300) });
      toast.success("تم حفظ الملف الشخصي");
      setEditing(false);
      refresh();
    } catch {
      toast.error("تعذر حفظ التغييرات");
    } finally {
      setBusy(false);
    }
  }

  async function onPick(file?: File) {
    if (!file || !me) return;
    if (!ALLOWED.includes(file.type)) {
      toast.error("الصيغ المسموحة: PNG أو JPG أو WEBP");
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      toast.error("الحد الأقصى لحجم الصورة 2 ميجابايت");
      return;
    }
    setBusy(true);
    try {
      const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
      const path = `${me}/avatar-${Date.now()}.${ext}`;
      const { error } = await supabase.storage
        .from("avatars")
        .upload(path, file, { contentType: file.type });
      if (error) throw error;
      const old = p?.avatar_path;
      await save({ avatar_path: path });
      if (old) await supabase.storage.from("avatars").remove([old]);
      toast.success("تم تحديث الصورة");
      refresh();
    } catch {
      toast.error("تعذر رفع الصورة");
    } finally {
      setBusy(false);
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  async function onRemovePhoto() {
    if (!p?.avatar_path) return;
    setBusy(true);
    try {
      await save({ avatar_path: null });
      await supabase.storage.from("avatars").remove([p.avatar_path]);
      toast.success("تمت إزالة الصورة");
      refresh();
    } catch {
      toast.error("تعذر إزالة الصورة");
    } finally {
      setBusy(false);
    }
  }

  if (loading || !session) return <main className="hero-surface min-h-screen" />;

  const shown = p?.display_name || p?.username || "";
  const easy = Number(p?.easy ?? 0),
    medium = Number(p?.medium ?? 0),
    hard = Number(p?.hard ?? 0);
  const stats: [string, number | string][] = p
    ? [
        ["إجمالي النقاط", p.points],
        ["الترتيب في لوحة المتصدرين", p.rank ? `#${p.rank}` : "—"],
        ["الإجابات الصحيحة (السهل)", easy],
        ["الإجابات الصحيحة (المتوسط)", medium],
        ["الإجابات الصحيحة (الصعب)", hard],
        ["إجمالي الإجابات الصحيحة", easy + medium + hard],
        ["الاختبارات المكتملة", Number(p.completed_tests ?? 0)],
      ]
    : [];

  return (
    <div className="hero-surface min-h-screen overflow-x-hidden">
      <AppHeader />
      <main dir="rtl" className="mx-auto max-w-3xl px-5 py-10 text-start">
        <h1 className="font-display text-3xl font-semibold">
          {isOwn ? "بروفايلي" : "الملف الشخصي"}
        </h1>
        {isLoading ? (
          <p className="mt-8 text-muted-foreground">جارٍ التحميل…</p>
        ) : !p ? (
          <p className="mt-8 text-muted-foreground">لم يتم العثور على هذا الملف الشخصي.</p>
        ) : (
          <>
            <section className="panel relative mt-8 overflow-hidden p-6">
              <div className="pointer-events-none absolute inset-x-0 top-0 h-24 bg-gradient-to-l from-primary/20 via-accent/15 to-transparent" />
              <div className="relative flex flex-col items-center gap-5 sm:flex-row sm:items-start">
                <div className="relative">
                  <div className="rounded-full bg-gradient-to-br from-primary to-accent p-[3px]">
                    <div className="rounded-full bg-background p-1">
                      <Avatar url={p.avatar_url} name={shown} size={112} userId={target} />
                    </div>
                  </div>
                  {isOwn && (
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      disabled={busy}
                      aria-label="تغيير الصورة"
                      className="absolute bottom-1 left-1 rounded-full bg-primary p-2 text-primary-foreground shadow-lg transition-opacity hover:opacity-90"
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Camera className="h-4 w-4" />
                      )}
                    </button>
                  )}
                  <input
                    ref={fileRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => onPick(e.target.files?.[0])}
                  />
                </div>
                <div className="min-w-0 flex-1 text-center sm:text-start">
                  {editing ? (
                    <div className="space-y-3">
                      <label className="block text-xs text-muted-foreground">
                        الاسم الظاهر
                        <input
                          dir="auto"
                          className={`${inputCls} mt-1`}
                          value={name}
                          maxLength={40}
                          onChange={(e) => setName(e.target.value)}
                          placeholder={p.username}
                        />
                      </label>
                      <label className="block text-xs text-muted-foreground">
                        نبذة عنك
                        <textarea
                          dir="auto"
                          className={`${inputCls} mt-1 min-h-24`}
                          value={bio}
                          maxLength={300}
                          onChange={(e) => setBio(e.target.value)}
                        />
                        <span className="mt-1 block text-[10px]">
                          <bdi dir="ltr">{bio.length}/300</bdi>
                        </span>
                      </label>
                      <div className="flex gap-2">
                        <button
                          onClick={onSave}
                          disabled={busy}
                          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90"
                        >
                          حفظ
                        </button>
                        <button
                          onClick={() => setEditing(false)}
                          className="rounded-md border border-border px-4 py-2 text-sm hover:bg-secondary"
                        >
                          إلغاء
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <h2 dir="auto" className="break-words font-display text-2xl font-semibold">
                        {shown}
                      </h2>
                      <p className="mt-1 text-sm text-primary">
                        <bdi dir="ltr">@{p.username}</bdi>
                      </p>
                      <p
                        dir="auto"
                        className="mt-3 whitespace-pre-wrap break-words text-sm text-muted-foreground"
                      >
                        {p.bio || (isOwn ? "أضف نبذة قصيرة عنك." : "لا توجد نبذة بعد.")}
                      </p>
                      {isOwn && (
                        <div className="mt-4 flex flex-wrap justify-center gap-2 sm:justify-start">
                          <button
                            onClick={startEdit}
                            className="inline-flex items-center gap-1.5 rounded-md border border-primary/50 px-3 py-1.5 text-sm text-primary hover:bg-primary/10"
                          >
                            <Pencil className="h-3.5 w-3.5" /> تعديل الملف
                          </button>
                          {p.avatar_path && (
                            <button
                              onClick={onRemovePhoto}
                              disabled={busy}
                              className="inline-flex items-center gap-1.5 rounded-md border border-border px-3 py-1.5 text-sm text-muted-foreground hover:bg-secondary"
                            >
                              <Trash2 className="h-3.5 w-3.5" /> إزالة الصورة
                            </button>
                          )}
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </section>
            <section className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              {stats.map(([label, val], i) => (
                <div key={label} className={`panel p-4 ${i < 2 ? "border-primary/40" : ""}`}>
                  <div className="text-xs text-muted-foreground">{label}</div>
                  <div className="mt-1 font-display text-2xl font-semibold text-primary">
                    <bdi dir="ltr">{val}</bdi>
                  </div>
                </div>
              ))}
            </section>
            {isOwn && <MyCertificates hasManualGrant={hasManualCertificateGrant(p)} />}
            {isOwn && (
              <section className="panel mt-6 flex flex-wrap items-center justify-between gap-4 p-5">
                <div>
                  <h2 className="font-semibold">تسجيل الخروج</h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    تسجيل الخروج من حسابك على هذا الجهاز.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void handleSignOut()}
                  disabled={signingOut}
                  className="inline-flex items-center gap-2 rounded-md border border-destructive/50 px-4 py-2 text-sm font-semibold text-destructive transition-colors hover:bg-destructive/10 disabled:opacity-50"
                >
                  {signingOut ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <LogOut className="h-4 w-4" />
                  )}
                  تسجيل الخروج
                </button>
              </section>
            )}
            {isOwn && <DeleteAccount />}
          </>
        )}
      </main>
    </div>
  );
}

function DeleteAccount() {
  const del = useServerFn(deleteMyAccount);
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [busy, setBusy] = useState(false);
  async function go(deleteContent: boolean) {
    setBusy(true);
    try {
      await del({ data: { deleteContent, confirm: "DELETE" } });
      await supabase.auth.signOut();
      window.location.href = "/auth";
    } catch {
      toast.error("تعذّر حذف الحساب. حاول مرة أخرى.");
      setBusy(false);
    }
  }
  const b = "rounded-md px-4 py-2 text-sm font-medium disabled:opacity-50";
  return (
    <section className="panel mt-6 border-destructive/40 p-5">
      {step === 0 && (
        <button
          onClick={() => setStep(1)}
          className={`${b} inline-flex items-center gap-1.5 border border-destructive/60 text-destructive hover:bg-destructive/10`}
        >
          <Trash2 className="h-4 w-4" /> حذف حسابي
        </button>
      )}
      {step === 1 && (
        <div className="space-y-3">
          <p className="text-sm">
            هل أنت متأكد أنك تريد حذف حسابك نهائيًا؟ لا يمكن التراجع عن هذا الإجراء.
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setStep(2)}
              className={`${b} bg-destructive text-destructive-foreground`}
            >
              نعم، احذف حسابي
            </button>
            <button
              onClick={() => setStep(0)}
              className={`${b} border border-border hover:bg-secondary`}
            >
              إلغاء
            </button>
          </div>
        </div>
      )}
      {step === 2 && (
        <div className="space-y-3">
          <p className="text-sm">
            هل تريد حذف كل ما قمت بإرساله في المجتمع والدردشة الجماعية أيضًا؟
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              disabled={busy}
              onClick={() => go(true)}
              className={`${b} bg-destructive text-destructive-foreground`}
            >
              نعم، احذف كل ما أرسلته
            </button>
            <button
              disabled={busy}
              onClick={() => go(false)}
              className={`${b} border border-primary/50 text-primary hover:bg-primary/10`}
            >
              لا، احتفظ بما أرسلته
            </button>
            <button
              disabled={busy}
              onClick={() => setStep(0)}
              className={`${b} border border-border hover:bg-secondary`}
            >
              إلغاء
            </button>
          </div>
          {busy && (
            <p className="flex items-center gap-2 text-xs text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" /> جارٍ حذف الحساب…
            </p>
          )}
        </div>
      )}
    </section>
  );
}
