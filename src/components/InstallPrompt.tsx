import { useEffect, useState } from "react";
import { Download, X } from "lucide-react";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<unknown> };

const DISMISS_KEY = "me-install-dismissed";
const OFFICIAL_URL = "https://math-empire.lovable.app";

export function InstallPrompt() {
  const [deferred, setDeferred] = useState<BIPEvent | null>(null);
  const [mode, setMode] = useState<"none" | "android" | "ios" | "inapp">("none");
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (window.self !== window.top) return;
    const standalone =
      window.matchMedia("(display-mode: standalone)").matches ||
      (navigator as unknown as { standalone?: boolean }).standalone === true;
    if (standalone || localStorage.getItem(DISMISS_KEY)) return;
    const ua = navigator.userAgent;
    const inApp = /FBAN|FBAV|Instagram|WhatsApp|Line\/|Snapchat|TikTok|Messenger/i.test(ua);
    const ios = /iPhone|iPad|iPod/i.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
    if (inApp) setMode("inapp");
    else if (ios) setMode("ios");
    const onPrompt = (e: Event) => {
      e.preventDefault();
      setDeferred(e as BIPEvent);
      setMode("android");
    };
    window.addEventListener("beforeinstallprompt", onPrompt);
    return () => window.removeEventListener("beforeinstallprompt", onPrompt);
  }, []);

  if (mode === "none") return null;

  const dismiss = () => {
    localStorage.setItem(DISMISS_KEY, "1");
    setMode("none");
  };

  const install = async () => {
    if (mode === "android" && deferred) {
      await deferred.prompt();
      setDeferred(null);
      setMode("none");
    } else setOpen(true);
  };

  return (
    <div
      dir="rtl"
      className="fixed inset-x-3 top-3 z-[60] mx-auto max-w-md rounded-2xl border border-border bg-card p-3 text-card-foreground shadow-lg"
    >
      <div className="flex items-center gap-3">
        <img
          src="/icon-192-82.webp"
          alt=""
          loading="lazy"
          decoding="async"
          className="h-10 w-10 rounded-xl"
        />
        <div className="flex-1 text-sm">
          <div className="font-semibold">ثبّت تطبيق Math Empire</div>
          <div className="text-muted-foreground text-xs">يفتح بسرعة من الشاشة الرئيسية</div>
        </div>
        <button
          onClick={install}
          className="flex items-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs font-semibold text-primary-foreground"
        >
          <Download className="h-4 w-4" /> تثبيت
        </button>
        <button onClick={dismiss} aria-label="إغلاق" className="p-1 text-muted-foreground">
          <X className="h-4 w-4" />
        </button>
      </div>
      {open && (
        <div className="mt-3 rounded-xl bg-muted p-3 text-xs leading-6">
          {mode === "inapp" ? (
            <>
              أنت فاتح الموقع من داخل تطبيق (واتساب/فيسبوك). اضغط على النقاط الثلاث واختار «فتح في
              المتصفح» (Chrome أو Safari)، أو انسخ الرابط: <b dir="ltr">{OFFICIAL_URL}</b>
              <button
                className="mt-2 block rounded-lg bg-primary px-3 py-1 text-primary-foreground"
                onClick={() => navigator.clipboard?.writeText(OFFICIAL_URL)}
              >
                نسخ الرابط
              </button>
            </>
          ) : mode === "ios" ? (
            <>افتح الموقع في Safari ← اضغط زر المشاركة ⬆️ ← «إضافة إلى الشاشة الرئيسية».</>
          ) : (
            <>من قائمة المتصفح (⋮) اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».</>
          )}
        </div>
      )}
    </div>
  );
}
