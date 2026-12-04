import { useEffect, useState } from "react";
import { Download, Check } from "lucide-react";
import { toast } from "sonner";

type BIPEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };
const OFFICIAL_URL = "https://math-empire.lovable.app";

let captured: BIPEvent | null = null;
const listeners = new Set<() => void>();
if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    captured = e as BIPEvent;
    listeners.forEach((l) => l());
  });
  window.addEventListener("appinstalled", () => {
    captured = null;
    listeners.forEach((l) => l());
  });
}

export function InstallAppButton() {
  const [, force] = useState(0);
  const [installed, setInstalled] = useState(false);
  const [help, setHelp] = useState<null | "ios" | "inapp" | "other">(null);

  useEffect(() => {
    const l = () => force((n) => n + 1);
    listeners.add(l);
    setInstalled(
      window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as unknown as { standalone?: boolean }).standalone === true,
    );
    return () => void listeners.delete(l);
  }, []);

  if (installed) return null;

  const click = async () => {
    const ua = navigator.userAgent;
    if (/FBAN|FBAV|Instagram|WhatsApp|Line\/|Snapchat|TikTok|Messenger/i.test(ua))
      return setHelp("inapp");
    if (window.self !== window.top) {
      window.open(OFFICIAL_URL, "_blank");
      return;
    }
    if (captured) {
      await captured.prompt();
      const r = await captured.userChoice.catch(() => null);
      if (r?.outcome === "accepted") toast.success("تم تثبيت التطبيق 🎉");
      captured = null;
      return;
    }
    const ios = /iPhone|iPad|iPod/i.test(ua) || (ua.includes("Mac") && "ontouchend" in document);
    setHelp(ios ? "ios" : "other");
  };

  return (
    <div
      dir="rtl"
      className="mb-6 rounded-2xl border border-border bg-card p-4 text-card-foreground"
    >
      <div className="flex items-center gap-3">
        <img
          src="/icon-192-82.webp"
          alt=""
          loading="lazy"
          decoding="async"
          className="h-12 w-12 rounded-xl"
        />
        <div className="flex-1">
          <div className="font-bold">تطبيق Math Empire</div>
          <div className="text-xs text-muted-foreground">ثبّته على موبايلك وافتحه بضغطة</div>
        </div>
        <button
          onClick={click}
          className="flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground"
        >
          <Download className="h-4 w-4" /> تثبيت التطبيق
        </button>
      </div>
      {help && (
        <div className="mt-3 rounded-xl bg-muted p-3 text-sm leading-7">
          {help === "inapp" ? (
            <>
              أنت فاتح الموقع من داخل واتساب/فيسبوك. اضغط النقاط الثلاث ← «فتح في المتصفح» (Chrome
              أو Safari)، أو انسخ الرابط:
              <b dir="ltr" className="block">
                {OFFICIAL_URL}
              </b>
              <button
                className="mt-2 flex items-center gap-1 rounded-lg bg-primary px-3 py-1 text-primary-foreground"
                onClick={() =>
                  navigator.clipboard
                    ?.writeText(OFFICIAL_URL)
                    .then(() => toast.success("تم نسخ الرابط"))
                }
              >
                <Check className="h-4 w-4" /> نسخ الرابط
              </button>
            </>
          ) : help === "ios" ? (
            <>
              على الآيفون: افتح الموقع في Safari ← اضغط زر المشاركة ⬆️ ← «إضافة إلى الشاشة الرئيسية»
              ← «إضافة».
            </>
          ) : (
            <>
              افتح قائمة المتصفح (⋮) واختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية». الأفضل
              استخدام Chrome.
            </>
          )}
        </div>
      )}
    </div>
  );
}
