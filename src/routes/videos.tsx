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
import { teacherDeleteVideo } from "@/lib/videos.functions";

export const Route = createFileRoute("/videos")({
  head: () => ({
    meta: [
      { title: "الفيديوهات | Math Empire" },
      { name: "description", content: "Math Empire students share and watch study videos." },
      { property: "og:title", content: "الفيديوهات | Math Empire" },
      { property: "og:description", content: "Upload and watch math study videos with Math Empire classmates." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VideosPage,
});

const MAX = 200 * 1024 * 1024;
const btn = "rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90 disabled:opacity-50";
const goldBtn = "rounded-md bg-[#C9A227] px-4 py-2 text-sm font-semibold text-[#1a1400] shadow-sm transition hover:bg-[#DDB93C] disabled:opacity-50";

type Video = { id: string; user_id: string; title: string; video_path: string; created_at: string; url: string | null };

// Upload state is module-scoped so the transfer survives navigation between tabs.
type UploadState = {
  fileName: string | null;
  fileSize: number;
  progress: number | null;
  path: string | null;
  done: Promise<void> | null;
  error: string | null;
};
let uploadState: UploadState = {
  fileName: null,
  fileSize: 0,
  progress: null,
  path: null,
  done: null,
  error: null,
};
let uploadXhr: XMLHttpRequest | null = null;
let uploadGeneration = 0;
const uploadListeners = new Set<() => void>();
const TUS_CHUNK_SIZE = 6 * 1024 * 1024;
const TUS_RETRY_DELAYS = [1000, 3000, 7000, 15000, 20000];

function emitUpload() {
  uploadListeners.forEach((listener) => listener());
}
function setUploadState(patch: Partial<UploadState>) {
  uploadState = { ...uploadState, ...patch };
  emitUpload();
}
function resetUpload() {
  uploadGeneration += 1;
  uploadXhr?.abort();
  uploadXhr = null;
  uploadState = {
    fileName: null,
    fileSize: 0,
    progress: null,
    path: null,
    done: null,
    error: null,
  };
  emitUpload();
}
function encodeTusMetadata(value: string) {
  const bytes = new TextEncoder().encode(value);
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}
function getUploadError(xhr: XMLHttpRequest, fallback: string) {
  const raw = xhr.responseText?.trim();
  if (raw) {
    try {
      const parsed = JSON.parse(raw) as { message?: string; error?: string; statusCode?: number };
      if (parsed.message) return parsed.message;
      if (parsed.error) return parsed.error;
    } catch {
      return raw.slice(0, 240);
    }
  }
  if (xhr.status === 401 || xhr.status === 403) {
    return "انتهت صلاحية تسجيل الدخول أو ليس لديك إذن لرفع الفيديو. سجّل الدخول مجددًا.";
  }
  if (xhr.status === 413) return "حجم الفيديو أكبر من الحد المسموح به في التخزين.";
  if (xhr.status === 415) return "صيغة الفيديو غير مسموح بها في مساحة التخزين.";
  if (xhr.status === 404) return "مساحة تخزين الفيديوهات غير موجودة أو أن رابط الرفع غير صحيح.";
  if (xhr.status === 409) return "حدث تعارض أثناء الرفع. أعد اختيار الفيديو وحاول مرة أخرى.";
  if (xhr.status === 0) return "تعذّر الاتصال بخدمة التخزين. تحقق من الإنترنت وحاول مرة أخرى.";
  return fallback;
}
function sendTusRequest(
  method: string,
  url: string,
  headers: Record<string, string>,
  body: Blob | null,
  generation: number,
  onProgress?: (loaded: number) => void,
) {
  return new Promise<XMLHttpRequest>((resolve, reject) => {
    if (generation !== uploadGeneration) {
      reject(new Error("تم إلغاء الرفع."));
      return;
    }
    const xhr = new XMLHttpRequest();
    uploadXhr = xhr;
    xhr.open(method, url, true);
    xhr.timeout = 120_000;
    for (const [name, value] of Object.entries(headers)) xhr.setRequestHeader(name, value);
    if (onProgress) xhr.upload.onprogress = (event) => {
      if (event.lengthComputable) onProgress(event.loaded);
    };
    xhr.onload = () => {
      if (uploadXhr === xhr) uploadXhr = null;
      resolve(xhr);
    };
    xhr.onerror = () => {
      if (uploadXhr === xhr) uploadXhr = null;
      reject(new Error("انقطع الاتصال أثناء نقل الفيديو."));
    };
    xhr.ontimeout = () => {
      if (uploadXhr === xhr) uploadXhr = null;
      reject(new Error("استغرق نقل الفيديو وقتًا طويلًا بسبب الاتصال. سيحاول الاستكمال تلقائيًا."));
    };
    xhr.onabort = () => {
      if (uploadXhr === xhr) uploadXhr = null;
      reject(new Error("تم إلغاء الرفع."));
    };
    xhr.send(body);
  });
}
async function getCurrentAccessToken() {
  const { data, error } = await supabase.auth.getSession();
  if (error) throw new Error("تعذّر التحقق من تسجيل الدخول. سجّل الدخول مجددًا.");
  const token = data.session?.access_token;
  if (!token) throw new Error("سجّل الدخول قبل رفع الفيديو.");
  return token;
}
async function uploadWithTus(
  file: File,
  path: string,
  generation: number,
  onProgress: (percent: number) => void,
) {
  const projectUrl = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
  const apiKey = import.meta.env["VITE_SUPABASE_PUBLISHABLE_KEY"] as string | undefined;
  if (!projectUrl || !apiKey) {
    throw new Error("إعدادات اتصال التخزين غير مكتملة في بيئة النشر.");
  }

  const parsedUrl = new URL(projectUrl);
  const host = parsedUrl.hostname.endsWith(".supabase.co")
    ? `https://${parsedUrl.hostname.split(".")[0]}.storage.supabase.co`
    : parsedUrl.origin;
  const endpoint = `${host}/storage/v1/upload/resumable`;
  const token = await getCurrentAccessToken();
  const commonHeaders = {
    apikey: apiKey,
    Authorization: `Bearer ${token}`,
    "Tus-Resumable": "1.0.0",
  };
  const metadata = [
    `bucketName ${encodeTusMetadata("videos")}`,
    `objectName ${encodeTusMetadata(path)}`,
    `contentType ${encodeTusMetadata(file.type || "application/octet-stream")}`,
    `cacheControl ${encodeTusMetadata("3600")}`,
  ].join(",");

  const created = await sendTusRequest(
    "POST",
    endpoint,
    {
      ...commonHeaders,
      "Upload-Length": String(file.size),
      "Upload-Metadata": metadata,
    },
    null,
    generation,
  );
  if (created.status !== 201) {
    throw new Error(getUploadError(created, `فشل بدء رفع الفيديو (HTTP ${created.status}).`));
  }
  const location = created.getResponseHeader("Location");
  if (!location) throw new Error("خدمة التخزين لم تُرجع رابط استكمال الرفع.");
  const uploadUrl = new URL(location, endpoint).toString();

  async function readOffset() {
    const freshToken = await getCurrentAccessToken();
    const response = await sendTusRequest(
      "HEAD",
      uploadUrl,
      { apikey: apiKey, Authorization: `Bearer ${freshToken}`, "Tus-Resumable": "1.0.0" },
      null,
      generation,
    );
    if (response.status !== 200 && response.status !== 204) {
      throw new Error(getUploadError(response, `تعذّر استكمال الرفع (HTTP ${response.status}).`));
    }
    const offset = Number(response.getResponseHeader("Upload-Offset"));
    if (!Number.isSafeInteger(offset) || offset < 0 || offset > file.size) {
      throw new Error("أعاد خادم التخزين موضع استكمال غير صالح.");
    }
    return offset;
  }

  let offset = 0;
  while (offset < file.size) {
    if (generation !== uploadGeneration) throw new Error("تم إلغاء الرفع.");
    const end = Math.min(offset + TUS_CHUNK_SIZE, file.size);
    const chunk = file.slice(offset, end);
    let recovered = false;
    let lastError: unknown;

    for (let attempt = 0; attempt <= TUS_RETRY_DELAYS.length; attempt += 1) {
      try {
        const freshToken = await getCurrentAccessToken();
        const response = await sendTusRequest(
          "PATCH",
          uploadUrl,
          {
            apikey: apiKey,
            Authorization: `Bearer ${freshToken}`,
            "Tus-Resumable": "1.0.0",
            "Upload-Offset": String(offset),
            "Content-Type": "application/offset+octet-stream",
          },
          chunk,
          generation,
          (loaded) => onProgress(Math.min(99, Math.floor(((offset + loaded) / file.size) * 100))),
        );

        if (response.status === 204) {
          const nextOffset = Number(response.getResponseHeader("Upload-Offset"));
          if (!Number.isSafeInteger(nextOffset) || nextOffset <= offset || nextOffset > file.size) {
            throw new Error("لم يؤكد خادم التخزين استلام جزء الفيديو بشكل صحيح.");
          }
          offset = nextOffset;
          onProgress(Math.min(99, Math.floor((offset / file.size) * 100)));
          recovered = true;
          break;
        }

        if (response.status === 409 || [408, 429, 500, 502, 503, 504].includes(response.status)) {
          lastError = new Error(getUploadError(response, `تعذّر نقل جزء من الفيديو (HTTP ${response.status}).`));
        } else {
          throw new Error(getUploadError(response, `فشل رفع جزء من الفيديو (HTTP ${response.status}).`));
        }
      } catch (error) {
        if (generation !== uploadGeneration) throw error;
        lastError = error;
      }

      if (attempt === TUS_RETRY_DELAYS.length) break;
      await new Promise((resolve) => window.setTimeout(resolve, TUS_RETRY_DELAYS[attempt]));
      try {
        offset = await readOffset();
        onProgress(Math.min(99, Math.floor((offset / file.size) * 100)));
        if (offset >= end) {
          recovered = true;
          break;
        }
      } catch (headError) {
        lastError = headError;
      }
    }

    if (!recovered) {
      throw lastError instanceof Error
        ? lastError
        : new Error("تعذّر استكمال رفع الفيديو بعد عدة محاولات.");
    }
  }

  onProgress(100);
}
function beginUpload(file: File, userId: string): string | null {
  if (!file.type.startsWith("video/")) return "الملف لازم يكون فيديو.";
  if (file.size > MAX) return "أقصى حجم للفيديو 200 ميجابايت.";
  if (file.size === 0) return "ملف الفيديو فارغ.";

  uploadGeneration += 1;
  const generation = uploadGeneration;
  uploadXhr?.abort();
  uploadXhr = null;

  const extension = (file.name.split(".").pop() || "mp4").toLowerCase().replace(/[^a-z0-9]/g, "");
  const path = `${userId}/${crypto.randomUUID()}.${extension || "mp4"}`;
  setUploadState({
    fileName: file.name,
    fileSize: file.size,
    progress: 0,
    path,
    done: null,
    error: null,
  });

  const done = uploadWithTus(file, path, generation, (progress) => {
    if (generation === uploadGeneration) setUploadState({ progress });
  });
  setUploadState({ done });
  done.catch((error: unknown) => {
    if (generation !== uploadGeneration) return;
    const message = error instanceof Error ? error.message : "تعذّر رفع الفيديو.";
    setUploadState({ error: message });
    toast.error(message);
  });
  return null;
}
function useUploadState() {
  return useSyncExternalStore(
    (listener) => {
      uploadListeners.add(listener);
      return () => uploadListeners.delete(listener);
    },
    () => uploadState,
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
            <button onClick={() => setToken(null)} className="flex items-center gap-1 rounded-md border border-primary/40 px-3 py-1.5 text-xs text-primary">
              <ShieldCheck className="h-4 w-4" /> خروج من وضع المدرس
            </button>
          ) : (
            <button onClick={() => setShowLogin((v) => !v)} className="flex items-center gap-1 rounded-md border border-border px-3 py-1.5 text-xs text-muted-foreground hover:text-foreground">
              <ShieldCheck className="h-4 w-4" /> إشراف المدرس
            </button>
          )}
        </div>
        {!token && showLogin && <TeacherLogin onOk={(t) => { setToken(t); setShowLogin(false); }} />}
        {loading ? (
          <div className="flex justify-center py-16"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
        ) : session ? (
          <VideoList userId={session.user.id} token={token} onExpired={() => setToken(null)} />
        ) : (
          <div className="panel p-6 text-center">
            <p className="text-muted-foreground">سجّل الدخول لمشاهدة ورفع الفيديوهات.</p>
            <Link to="/auth" className={`${btn} mt-4 inline-block`}>تسجيل الدخول</Link>
          </div>
        )}
      </main>
    </div>
  );
}

function VideoList({ userId, token, onExpired }: { userId: string; token: string | null; onExpired: () => void }) {
  const qc = useQueryClient();
  const delFn = useServerFn(teacherDeleteVideo);
  const fileRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const up = useUploadState();

  function startUpload(f: File) {
    const err = beginUpload(f, userId);
    if (err) toast.error(err);
  }

  const { data: videos = [], isLoading } = useQuery({
    queryKey: ["videos"],
    queryFn: async (): Promise<Video[]> => {
      const { data, error } = await supabase.from("videos").select("*").order("created_at", { ascending: false });
      if (error) throw error;
      const rows = data ?? [];
      if (!rows.length) return [];
      const { data: signed } = await supabase.storage.from("videos").createSignedUrls(rows.map((r) => r.video_path), 3600);
      const m = new Map((signed ?? []).map((s) => [s.path, s.signedUrl]));
      return rows.map((r) => ({ ...r, url: m.get(r.video_path) ?? null }));
    },
  });

  async function upload(): Promise<void> {
    if (!up.path || !up.done || !title.trim()) { toast.error("اكتب عنوان واختار فيديو"); return; }
    const path = up.path;
    const size = up.fileSize;
    setBusy(true);
    try {
      await up.done;
    } catch {
      setBusy(false);
      return; // toast already shown by beginUpload catch
    }
    const { error } = await supabase.from("videos").insert({ title: title.trim(), video_path: path, video_size: size, user_id: userId });
    setBusy(false);
    if (error) { await supabase.storage.from("videos").remove([path]); { toast.error("تعذّر حفظ الفيديو"); return; } }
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

  return (
    <div className="space-y-4">
      <div className="panel space-y-3 p-4">
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} placeholder="عنوان الفيديو"
          className="w-full rounded-md border border-border bg-background px-3 py-2 text-sm" />
        <input ref={fileRef} type="file" accept="video/*" className="hidden"
          onChange={(e) => { const f = e.target.files?.[0]; if (f) startUpload(f); }} />
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={() => fileRef.current?.click()} className={goldBtn}>
            اختيار ملف
          </button>
          {up.fileName && <span className="max-w-[220px] truncate text-sm text-muted-foreground">{up.fileName}</span>}
        </div>
        {up.progress !== null && (
          <div className="space-y-1">
            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
              <div className="h-full rounded-full bg-[#C9A227] transition-all" style={{ width: `${up.progress}%` }} />
            </div>
            <p className="text-xs text-muted-foreground">{up.progress < 100 ? `بيترفع... ${up.progress}%` : "خلص الرفع، اضغط \"رفع فيديو\" للنشر ✅"}</p>
          </div>
        )}
        <button onClick={() => void upload()} disabled={busy || !up.path} className={`${btn} flex items-center gap-2`}>
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />} {busy ? "جارٍ النشر..." : "رفع فيديو"}
        </button>
      </div>
      {isLoading ? (
        <div className="flex justify-center py-10"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
      ) : videos.length === 0 ? (
        <p className="py-10 text-center text-muted-foreground">لسه مفيش فيديوهات.</p>
      ) : (
        videos.map((v) => (
          <div key={v.id} className="panel space-y-2 p-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-medium">{v.title}</h2>
              {(token || v.user_id === userId) && (
                <button onClick={() => void remove(v)} className="flex items-center gap-1 text-xs text-destructive">
                  <Trash2 className="h-4 w-4" /> حذف
                </button>
              )}
            </div>
            {v.url && <video src={v.url} controls preload="metadata" className="w-full rounded-md" />}
            <p className="text-xs text-muted-foreground">{new Date(v.created_at).toLocaleString("ar-EG")}</p>
          </div>
        ))
      )}
    </div>
  );
}
