import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState, useSyncExternalStore } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Loader2, ShieldCheck, Trash2, Upload } from "lucide-react";
import { AppHeader } from "@/components/AppHeader";
import { TeacherLogin } from "@/components/TeacherCodeForm";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";
import { signVideoFiles, teacherDeleteVideo, teacherDeleteAllVideos } from "@/lib/videos.functions";

export const Route = createFileRoute("/videos")({
  head: () => ({
    meta: [
      { title: "الفيديوهات | Math Empire" },
      { name: "description", content: "Math Empire students share and watch study videos." },
      { property: "og:title", content: "الفيديوهات | Math Empire" },
      {
        property: "og:description",
        content: "Upload and watch math study videos with Math Empire classmates.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VideosPage,
});

const MAX = 200 * 1024 * 1024;
const btn =
  "rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50";
const goldBtn =
  "rounded-md bg-[#C9A227] px-4 py-2 text-sm font-semibold text-[#1a1400] shadow-sm transition hover:bg-[#DDB93C] disabled:opacity-50";

type Video = {
  id: string;
  user_id: string;
  title: string;
  video_path: string;
  created_at: string;
  url: string | null;
};

// Upload lives at module scope so it survives navigating to another tab/page and back.
type UploadState = {
  fileName: string | null;
  fileSize: number;
  progress: number | null;
  path: string | null;
  done: Promise<void> | null;
};
let uploadState: UploadState = {
  fileName: null,
  fileSize: 0,
  progress: null,
  path: null,
  done: null,
};
let uploadFile: File | null = null;
let uploadXhr: XMLHttpRequest | null = null;
const uploadListeners = new Set<() => void>();

function emitUpload() {
  uploadListeners.forEach((l) => l());
}
function setUploadState(patch: Partial<UploadState>) {
  uploadState = { ...uploadState, ...patch };
  emitUpload();
}
function resetUpload() {
  uploadXhr?.abort();
  uploadXhr = null;
  uploadFile = null;
  uploadState = { fileName: null, fileSize: 0, progress: null, path: null, done: null };
  emitUpload();
}
function beginUpload(f: File, userId: string): string | null {
  if (!f.type.startsWith("video/")) return "الملف لازم يكون فيديو";
  if (f.size > MAX) return "أقصى حجم للفيديو 200 ميجا";
  uploadXhr?.abort();
  uploadFile = f;
  const ext = (f.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${userId}/${crypto.randomUUID()}.${ext}`;
  setUploadState({ fileName: f.name, fileSize: f.size, progress: 0, path, done: null });
  const done = (async () => {
    const { data: sess } = await supabase.auth.getSession();
    const token = sess.session?.access_token;
    if (!token) throw new Error("no session");
    const url = `${import.meta.env["VITE_SUPABASE_URL"]}/storage/v1/object/videos/${path}`;
    await new Promise<void>((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      uploadXhr = xhr;
      xhr.open("POST", url);
      xhr.setRequestHeader("authorization", `Bearer ${token}`);
      xhr.setRequestHeader("apikey", import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"]);
      xhr.setRequestHeader("content-type", f.type || "application/octet-stream");
      xhr.setRequestHeader("cache-control", "3600");
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable)
          setUploadState({ progress: Math.round((e.loaded / e.total) * 100) });
      };
      xhr.onload = () =>
        xhr.status >= 200 && xhr.status < 300
          ? resolve()
          : reject(new Error(`upload ${xhr.status}`));
      xhr.onerror = () => reject(new Error("upload failed"));
      xhr.send(f);
    });
  })();
  setUploadState({ done });
  done.catch(() => {
    resetUpload();
    toast.error("تعذّر رفع الفيديو، جرّب تاني");
  });
  return null;
}
function useUploadState() {
  return useSyncExternalStore(
    (cb) => {
      uploadListeners.add(cb);
      return () => uploadListeners.delete(cb);
    },
    () => uploadState,
  );
}

type CurriculumCategory = "الجبر" | "الهندسة" | "حساب المثلثات" | "الإحصاء";

type CurriculumVideo = {
  id: string;
  title: string;
  category: CurriculumCategory;
  unit: string;
  lesson: string;
  description: string;
};

const CURRICULUM_VIDEOS: CurriculumVideo[] = [
  {
    id: "6_CU-QecWtM",
    title: "قوى القوى",
    category: "الجبر",
    unit: "الوحدة الأولى",
    lesson: "الدرس الأول",
    description: "شرح قوى القوى وأفكار الدرس الأساسية للصف الثالث الإعدادي 2027.",
  },
  {
    id: "9DjsUJutmLA",
    title: "المعادلات الأسية",
    category: "الجبر",
    unit: "الوحدة الأولى",
    lesson: "الدرس الثاني",
    description: "شرح طرق حل المعادلات الأسية باستخدام خواص الأسس.",
  },
  {
    id: "7yRlJg0Jwu8",
    title: "الدالة التربيعية",
    category: "الجبر",
    unit: "الوحدة الثانية",
    lesson: "الدرس الأول",
    description: "شرح الدالة التربيعية ورسم منحناها ورأس الدالة.",
  },
  {
    id: "QHEDHEbjfVc",
    title: "مجموعة الأصفار الحقيقية لدوال كثيرات الحدود",
    category: "الجبر",
    unit: "الوحدة الثانية",
    lesson: "الدرس الثاني",
    description: "شرح مجموعة الأصفار الحقيقية لدوال كثيرات الحدود.",
  },
  {
    id: "Sw2GBq0ehXY",
    title: "دوال الكسور الجبرية النسبية",
    category: "الجبر",
    unit: "الوحدة الثانية",
    lesson: "الدرس الثالث",
    description: "شرح دوال الكسور الجبرية النسبية وأهم أفكارها.",
  },
  {
    id: "eSrhrgOgtQI",
    title: "المجال المشترك وتساوي دوال الكسور الجبرية النسبية",
    category: "الجبر",
    unit: "الوحدة الثانية",
    lesson: "الدرس الرابع",
    description: "شرح المجال المشترك وتساوي دوال الكسور الجبرية النسبية.",
  },
  {
    id: "tXNEviU8O6k",
    title: "العمليات على الكسور الجبرية النسبية: الجمع والطرح",
    category: "الجبر",
    unit: "الوحدة الثانية",
    lesson: "الدرس الخامس",
    description: "شرح جمع وطرح الكسور الجبرية النسبية.",
  },
  {
    id: "-TRvbv701sg",
    title: "العمليات على الكسور الجبرية النسبية: الضرب والقسمة",
    category: "الجبر",
    unit: "الوحدة الثانية",
    lesson: "الدرس السادس",
    description: "شرح ضرب وقسمة الكسور الجبرية النسبية.",
  },
  {
    id: "3p5pzPheGSw",
    title: "تشابه المضلعات",
    category: "الهندسة",
    unit: "الوحدة الثالثة",
    lesson: "الدرس الأول",
    description: "شروط تشابه المضلعات وتحديد الأضلاع والزوايا المتناظرة.",
  },
  {
    id: "P_2MwwGGi3M",
    title: "تشابه المثلثات: الحالة الأولى",
    category: "الهندسة",
    unit: "الوحدة الثالثة",
    lesson: "الدرس الثاني — الجزء الأول",
    description: "شرح الحالة الأولى من تشابه المثلثات.",
  },
  {
    id: "wYqZ4HGdmMU",
    title: "تشابه المثلثات: الحالة الثانية",
    category: "الهندسة",
    unit: "الوحدة الثالثة",
    lesson: "الدرس الثاني — الجزء الثاني",
    description: "استكمال شرح تشابه المثلثات والحالة الثانية.",
  },
  {
    id: "JoY2Qi9Owk0",
    title: "النسب المثلثية للزاوية الحادة",
    category: "حساب المثلثات",
    unit: "الوحدة الثالثة",
    lesson: "الدرس الرابع",
    description: "شرح النسب المثلثية الأساسية للزاوية الحادة.",
  },
  {
    id: "y1rFGe4RirA",
    title: "النسب المثلثية لبعض الزوايا الخاصة",
    category: "حساب المثلثات",
    unit: "الوحدة الثالثة",
    lesson: "الدرس الخامس",
    description: "شرح النسب المثلثية للزوايا الخاصة والتطبيق عليها.",
  },
  {
    id: "q_OT_EEACc8",
    title: "العلاقة بين ميلي المستقيمين المتوازيين والمتعامدين",
    category: "الهندسة",
    unit: "الوحدة الثالثة",
    lesson: "الدرس السادس",
    description: "العلاقة بين ميول المستقيمات المتوازية والمتعامدة مع أمثلة.",
  },
  {
    id: "SgNbOqVZdFA",
    title: "معادلة الخط المستقيم",
    category: "الهندسة",
    unit: "الوحدة الثالثة",
    lesson: "الدرس السابع",
    description: "صور معادلة المستقيم وكيفية إيجادها من الميل أو من نقطتين.",
  },
  {
    id: "rp0si6Q2Ba0",
    title: "شرح الوحدة الرابعة إحصاء بالكامل",
    category: "الإحصاء",
    unit: "الوحدة الرابعة",
    lesson: "شرح الوحدة كاملة",
    description: "شرح كامل لوحدة الإحصاء للصف الثالث الإعدادي الترم الأول 2027.",
  },
];

function CurriculumVideoLibrary() {
  const [category, setCategory] = useState<"الكل" | CurriculumCategory>("الكل");
  const [activeId, setActiveId] = useState(CURRICULUM_VIDEOS[0]!.id);
  const categories: ("الكل" | CurriculumCategory)[] = [
    "الكل",
    "الجبر",
    "الهندسة",
    "حساب المثلثات",
    "الإحصاء",
  ];
  const filtered =
    category === "الكل"
      ? CURRICULUM_VIDEOS
      : CURRICULUM_VIDEOS.filter((video) => video.category === category);
  const activeVideo = filtered.find((video) => video.id === activeId) ?? filtered[0]!;

  return (
    <section className="panel mt-5 overflow-hidden">
      <div className="space-y-3 border-b border-border p-4">
        <div>
          <h2 className="text-lg font-semibold">شرح منهج الرياضيات — مستر محمد إبراهيم</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            منهج الصف الثالث الإعدادي 2026/2027 · الترم الأول · من قناة مستر محمد إبراهيم الرسمية
          </p>
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1" aria-label="تصنيف فيديوهات المنهج">
          {categories.map((item) => (
            <button
              key={item}
              type="button"
              onClick={() => setCategory(item)}
              aria-pressed={category === item}
              className={`shrink-0 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors ${
                category === item
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border text-muted-foreground hover:text-foreground"
              }`}
            >
              {item}
            </button>
          ))}
        </div>
      </div>

      <div
        className="grid gap-4 p-3 sm:p-4 lg:grid-cols-[minmax(0,1.25fr)_minmax(260px,0.9fr)]"
        dir="rtl"
      >
        <div className="min-w-0 space-y-3">
          <div className="aspect-video overflow-hidden rounded-xl bg-black">
            <iframe
              key={activeVideo.id}
              src={`https://www.youtube-nocookie.com/embed/${activeVideo.id}?rel=0`}
              title={activeVideo.title}
              loading="lazy"
              className="h-full w-full border-0"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
              referrerPolicy="strict-origin-when-cross-origin"
              allowFullScreen
            />
          </div>
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="rounded-full bg-primary/10 px-2 py-1 text-primary">
                {activeVideo.category}
              </span>
              <span>
                {activeVideo.unit} · {activeVideo.lesson}
              </span>
            </div>
            <h3 className="font-semibold">{activeVideo.title}</h3>
            <p className="text-sm leading-relaxed text-muted-foreground">
              {activeVideo.description}
            </p>
            <a
              href={`https://www.youtube.com/watch?v=${activeVideo.id}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex pt-1 text-xs font-medium text-primary underline-offset-4 hover:underline"
            >
              فتح الفيديو على يوتيوب
            </a>
          </div>
        </div>

        <div className="max-h-[540px] space-y-2 overflow-y-auto overscroll-contain pe-0.5">
          {filtered.map((video, index) => (
            <button
              key={video.id}
              type="button"
              onClick={() => setActiveId(video.id)}
              aria-pressed={activeVideo.id === video.id}
              className={`flex w-full items-start gap-3 rounded-xl border p-3 text-start transition-colors ${
                activeVideo.id === video.id
                  ? "border-primary bg-primary/10"
                  : "border-border bg-background/50 hover:border-primary/50"
              }`}
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-secondary text-xs font-semibold tabular-nums">
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-medium leading-relaxed">{video.title}</span>
                <span className="mt-1 block text-xs text-muted-foreground">
                  {video.unit} · {video.lesson}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
      <p className="border-t border-border px-4 py-3 text-[11px] leading-relaxed text-muted-foreground">
        كل الشروحات في القائمة من قناة مستر محمد إبراهيم. لم أجد فيديو منشورًا مستقلًا للدرس الثالث
        من الوحدة الثالثة حتى تاريخ 3 ديسمبر 2026. تشغيل الفيديو يتم داخل الموقع، ويمكن فتحه على
        يوتيوب عند الحاجة.
      </p>
    </section>
  );
}

function VideosPage() {
  const { session, loading } = useSession();
  const [token, setToken] = useState<string | null>(null);
  const [showLogin, setShowLogin] = useState(false);
  return (
    <div className="hero-surface flex min-h-screen flex-col">
      <AppHeader />
      <main dir="rtl" className="mx-auto w-full max-w-3xl flex-1 px-3 py-4 text-start sm:px-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h1 className="font-display text-2xl font-semibold">الفيديوهات</h1>
          {token ? (
            <button
              onClick={() => setToken(null)}
              className="flex items-center gap-1 rounded-md border border-primary/40 px-3 py-1.5 text-xs text-primary"
            >
              <ShieldCheck className="h-4 w-4" /> خروج من وضع المدرس
            </button>
          ) : (
            <button
              onClick={() => setShowLogin((v) => !v)}
              className="flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground"
            >
              <ShieldCheck className="h-4 w-4" /> إشراف المدرس
            </button>
          )}
        </div>
        {!token && showLogin && (
          <TeacherLogin
            onOk={(t) => {
              setToken(t);
              setShowLogin(false);
            }}
          />
        )}
        <CurriculumVideoLibrary />
        <div className="mt-6">
          {loading ? (
            <div className="flex justify-center py-16">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : session ? (
            <section className="space-y-3">
              <h2 className="text-lg font-semibold">فيديوهات الطلاب المرفوعة</h2>
              <VideoList userId={session.user.id} token={token} onExpired={() => setToken(null)} />
            </section>
          ) : (
            <div className="panel p-6 text-center">
              <p className="text-muted-foreground">
                تقدر تشاهد دروس المنهج بدون تسجيل دخول. سجّل الدخول لرفع فيديوهاتك ومشاهدتها مع
                زملائك.
              </p>
              <Link to="/auth" className={`${btn} mt-4 inline-block`}>
                تسجيل الدخول لرفع فيديو
              </Link>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

function VideoList({
  userId,
  token,
  onExpired,
}: {
  userId: string;
  token: string | null;
  onExpired: () => void;
}) {
  const qc = useQueryClient();
  const signFiles = useServerFn(signVideoFiles);
  const delFn = useServerFn(teacherDeleteVideo);
  const delAllFn = useServerFn(teacherDeleteAllVideos);
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [deletingAll, setDeletingAll] = useState(false);
  const up = useUploadState();

  function startUpload(f: File) {
    const err = beginUpload(f, userId);
    if (err) toast.error(err);
  }

  const { data: videos = [], isLoading } = useQuery({
    queryKey: ["videos"],
    queryFn: async (): Promise<Video[]> => {
      const { data, error } = await supabase
        .from("videos")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      const rows = data ?? [];
      if (!rows.length) return [];
      const { urls } = await signFiles({ data: { paths: rows.map((row) => row.video_path) } });
      const m = new Map(urls.map((file) => [file.path, file.signedUrl]));
      return rows.map((r) => ({ ...r, url: m.get(r.video_path) ?? null }));
    },
  });

  async function upload(): Promise<void> {
    if (!up.path || !up.done || !title.trim()) {
      toast.error("اكتب عنوان واختار فيديو");
      return;
    }
    const path = up.path;
    const size = up.fileSize;
    setBusy(true);
    try {
      await up.done;
    } catch {
      setBusy(false);
      return; // toast already shown by beginUpload catch
    }
    const { error } = await supabase
      .from("videos")
      .insert({ title: title.trim(), video_path: path, video_size: size, user_id: userId });
    setBusy(false);
    if (error) {
      await supabase.storage.from("videos").remove([path]);
      {
        toast.error("تعذّر حفظ الفيديو");
        return;
      }
    }
    toast.success("اترفع الفيديو ✅");
    setTitle("");
    resetUpload();
    if (fileRef.current) fileRef.current.value = "";
    qc.invalidateQueries({ queryKey: ["videos"] });
  }

  async function remove(v: Video) {
    if (!confirm("حذف الفيديو ده؟")) return;
    try {
      if (token) await delFn({ data: { token, id: v.id } });
      else {
        const { error } = await supabase.from("videos").delete().eq("id", v.id);
        if (error) throw error;
        await supabase.storage.from("videos").remove([v.video_path]);
      }
      toast.success("اتحذف");
      qc.invalidateQueries({ queryKey: ["videos"] });
    } catch {
      if (token) onExpired();
      toast.error("تعذّر الحذف");
    }
  }

  async function deleteAll() {
    if (
      !token ||
      !window.confirm(
        "سيتم حذف كل الفيديوهات المرفوعة من جميع المستخدمين نهائيًا. هل تريد المتابعة؟",
      )
    )
      return;
    setDeletingAll(true);
    try {
      const result = await delAllFn({ data: { token } });
      await qc.invalidateQueries({ queryKey: ["videos"] });
      toast.success(
        result.count ? "تم حذف كل الفيديوهات (" + result.count + ")" : "لا توجد فيديوهات لحذفها",
      );
    } catch {
      onExpired();
      toast.error("تعذّر حذف محتوى الفيديوهات بالكامل");
    } finally {
      setDeletingAll(false);
    }
  }

  return (
    <div className="space-y-4">
      <div className="panel space-y-3 p-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          maxLength={200}
          placeholder="عنوان الفيديو"
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm"
        />
        <input
          ref={fileRef}
          type="file"
          accept="video/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) startUpload(f);
          }}
        />
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => fileRef.current?.click()} className={goldBtn}>
            اختيار ملف
          </button>
          {up.fileName && (
            <span className="max-w-[220px] truncate text-sm text-muted-foreground">
              {up.fileName}
            </span>
          )}
        </div>
        {up.progress !== null && (
          <div className="space-y-1">
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-[#C9A227] transition-all"
                style={{ width: `${up.progress}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground">
              {up.progress < 100
                ? `بيترفع... ${up.progress}%`
                : 'خلص الرفع، اضغط "رفع فيديو" للنشر ✅'}
            </p>
          </div>
        )}
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => void upload()}
            disabled={busy || deletingAll || !up.path}
            className={`${btn} flex items-center gap-2`}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}{" "}
            {busy ? "جارٍ النشر..." : "رفع فيديو"}
          </button>
          {token && (
            <button
              onClick={() => void deleteAll()}
              disabled={busy || deletingAll}
              className="inline-flex items-center gap-2 rounded-md border border-destructive/50 px-4 py-2 text-sm font-semibold text-destructive hover:bg-destructive/10 disabled:opacity-50"
            >
              {deletingAll ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Trash2 className="h-4 w-4" />
              )}{" "}
              حذف المحتوى بالكامل
            </button>
          )}
        </div>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-10">
          <Loader2 className="h-6 w-6 animate-spin text-primary" />
        </div>
      ) : videos.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">لسه مفيش فيديوهات.</p>
      ) : (
        videos.map((v) => (
          <div key={v.id} className="panel space-y-2 p-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-medium">{v.title}</h2>
              {(token || v.user_id === userId) && (
                <button
                  onClick={() => void remove(v)}
                  className="flex items-center gap-1 text-xs text-destructive"
                >
                  <Trash2 className="h-4 w-4" /> حذف
                </button>
              )}
            </div>
            {v.url && (
              <video src={v.url} controls preload="metadata" className="w-full rounded-md" />
            )}
            <p className="text-xs text-muted-foreground">
              {new Date(v.created_at).toLocaleString("ar-EG")}
            </p>
          </div>
        ))
      )}
    </div>
  );
}
