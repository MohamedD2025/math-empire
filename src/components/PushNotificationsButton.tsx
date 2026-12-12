import { useEffect, useState } from "react";
import { Bell, BellRing, Loader2, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { useSession } from "@/hooks/useSession";
import { PUSH_SERVICE_WORKER_URL, VAPID_PUBLIC_KEY } from "@/lib/push-config";
import {
  removePushSubscription,
  savePushSubscription,
} from "@/lib/push-notifications.functions";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

function applicationServerKey(value: string): ArrayBuffer {
  const padded = value + "=".repeat((4 - (value.length % 4)) % 4);
  const normalized = padded.replace(/-/g, "+").replace(/_/g, "/");
  const binary = atob(normalized);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes.buffer;
}

function isInstalledApp() {
  return (
    window.matchMedia("(display-mode: standalone)").matches ||
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

function isIOSDevice() {
  return (
    /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
    (navigator.userAgent.includes("Mac") && "ontouchend" in document)
  );
}

function promptStorageKey(userId: string) {
  return "math-empire:push-prompt:" + userId;
}

function wasPromptHandled(userId: string) {
  try {
    return localStorage.getItem(promptStorageKey(userId)) !== null;
  } catch {
    return false;
  }
}

function rememberPrompt(userId: string, status: "enabled" | "dismissed" | "denied") {
  try {
    localStorage.setItem(promptStorageKey(userId), status);
  } catch {
    // The in-memory UI still closes when storage is unavailable.
  }
}

export function PushNotificationsButton() {
  const { session } = useSession();
  const userId = session?.user.id;
  const saveSubscription = useServerFn(savePushSubscription);
  const deleteSubscription = useServerFn(removePushSubscription);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [busy, setBusy] = useState(false);
  const [promptOpen, setPromptOpen] = useState(false);

  useEffect(() => {
    if (!userId) {
      setRegistration(null);
      setSubscription(null);
      setPromptOpen(false);
      return;
    }
    if (
      !("serviceWorker" in navigator) ||
      !("PushManager" in window) ||
      !("Notification" in window)
    ) {
      return;
    }

    let active = true;
    setRegistration(null);
    setSubscription(null);

    void (async () => {
      try {
        const nextRegistration = await navigator.serviceWorker.register(
          PUSH_SERVICE_WORKER_URL,
          { scope: "/" },
        );
        if (!active) return;
        setRegistration(nextRegistration);

        const current = await nextRegistration.pushManager.getSubscription();
        if (!active) return;
        if (current) {
          setSubscription(current);
          rememberPrompt(userId, "enabled");
          return;
        }

        // Permission was granted previously: finish subscription setup quietly.
        // No permission prompt is shown unless the user taps the onboarding button.
        if (Notification.permission === "granted") {
          const restored = await nextRegistration.pushManager.subscribe({
            userVisibleOnly: true,
            applicationServerKey: applicationServerKey(VAPID_PUBLIC_KEY),
          });
          await saveSubscription({ data: { subscription: restored.toJSON() } });
          if (!active) {
            await restored.unsubscribe();
            return;
          }
          setSubscription(restored);
          rememberPrompt(userId, "enabled");
          return;
        }

        if (Notification.permission === "denied") {
          rememberPrompt(userId, "denied");
          return;
        }

        if (!wasPromptHandled(userId)) setPromptOpen(true);
      } catch (error) {
        console.warn("[Push] Notification setup failed:", error);
      }
    })();

    return () => {
      active = false;
    };
  }, [userId]);

  function closePrompt(status: "dismissed" | "denied" = "dismissed") {
    if (userId && !wasPromptHandled(userId)) rememberPrompt(userId, status);
    setPromptOpen(false);
  }

  async function enableNotifications() {
    if (busy || !userId) return;
    setBusy(true);
    try {
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        toast.error("المتصفح ده لا يدعم إشعارات التطبيقات. جرّب تثبيت Math Empire من متصفح حديث.");
        closePrompt("dismissed");
        return;
      }

      if (isIOSDevice() && !isInstalledApp()) {
        toast.error(
          "على iPhone وiPad لازم تضيف Math Empire إلى الشاشة الرئيسية أولًا، ثم تفعّل الإشعارات من داخل التطبيق.",
        );
        return;
      }

      // Browser permission must be requested directly inside this user gesture.
      const permission =
        Notification.permission === "granted"
          ? "granted"
          : await Notification.requestPermission();
      if (permission !== "granted") {
        closePrompt("denied");
        toast.error(
          permission === "denied"
            ? "الإشعارات مرفوضة من إعدادات المتصفح. تقدر تسمح بها من إعدادات الموقع."
            : "لم يتم تفعيل الإشعارات.",
        );
        return;
      }

      const activeRegistration =
        registration ??
        (await navigator.serviceWorker.register(PUSH_SERVICE_WORKER_URL, { scope: "/" }));
      setRegistration(activeRegistration);
      const current = await activeRegistration.pushManager.getSubscription();
      const nextSubscription =
        current ??
        (await activeRegistration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: applicationServerKey(VAPID_PUBLIC_KEY),
        }));
      await saveSubscription({
        data: { subscription: nextSubscription.toJSON() },
      });
      setSubscription(nextSubscription);
      rememberPrompt(userId, "enabled");
      setPromptOpen(false);
      toast.success("تم تفعيل إشعارات Math Empire على هذا الجهاز.");
    } catch (error) {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : "تعذّر تفعيل الإشعارات. حاول مرة أخرى.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function toggleNotifications() {
    if (busy || !userId) return;
    if (!subscription) {
      await enableNotifications();
      return;
    }

    setBusy(true);
    try {
      const activeRegistration =
        registration ?? (await navigator.serviceWorker.getRegistration("/"));
      if (!activeRegistration) {
        setSubscription(null);
        toast.error("تعذّر العثور على تسجيل الإشعارات لهذا الجهاز. حدّث الصفحة وحاول تاني.");
        return;
      }
      await deleteSubscription({ data: { endpoint: subscription.endpoint } });
      await subscription.unsubscribe();
      setSubscription(null);
      toast.success("تم إيقاف إشعارات Math Empire على هذا الجهاز.");
    } catch (error) {
      toast.error(
        error instanceof Error && error.message
          ? error.message
          : "تعذّر إيقاف الإشعارات. حاول مرة أخرى.",
      );
    } finally {
      setBusy(false);
    }
  }

  if (!session) return null;

  const enabled = subscription !== null;
  return (
    <>
      <button
        type="button"
        onClick={() => void toggleNotifications()}
        disabled={busy}
        aria-label={enabled ? "إيقاف إشعارات الجهاز" : "تفعيل إشعارات الجهاز"}
        title={enabled ? "إشعارات الجهاز مفعّلة" : "تفعيل إشعارات الجهاز"}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border px-2.5 py-2 text-xs font-medium text-muted-foreground transition-colors hover:border-primary/60 hover:text-primary disabled:opacity-50 sm:px-3"
      >
        {busy ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : enabled ? (
          <BellRing className="h-4 w-4 text-primary" />
        ) : (
          <Bell className="h-4 w-4" />
        )}
        <span className="hidden sm:inline">
          {busy ? "..." : enabled ? "الإشعارات مفعّلة" : "تفعيل الإشعارات"}
        </span>
      </button>

      <Dialog
        open={promptOpen}
        onOpenChange={(open) => {
          if (!open) closePrompt("dismissed");
          else setPromptOpen(true);
        }}
      >
        <DialogContent dir="rtl" className="max-w-sm overflow-hidden border-primary/20 bg-card">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-primary/20 bg-primary/10 text-primary">
            <BellRing className="h-7 w-7" />
          </div>
          <DialogHeader className="text-center">
            <DialogTitle className="text-xl">فعّل إشعارات Math Empire</DialogTitle>
            <DialogDescription className="text-sm leading-7">
              خليك على اطلاع برسائل الدردشة والتنبيهات المهمة حتى لو التطبيق مش مفتوح.
            </DialogDescription>
          </DialogHeader>
          <div className="mt-2 rounded-xl bg-muted/60 p-3 text-xs leading-6 text-muted-foreground">
            <ShieldCheck className="me-1 inline h-4 w-4 text-primary" />
            هتظهر الرسالة دي مرة واحدة بس على الجهاز ده.
          </div>
          <button
            type="button"
            onClick={() => void enableNotifications()}
            disabled={busy}
            className="mt-2 flex w-full items-center justify-center gap-2 rounded-xl bg-primary px-4 py-3 text-sm font-bold text-primary-foreground shadow-md transition-opacity disabled:opacity-60"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Bell className="h-4 w-4" />}
            {busy ? "جارٍ التفعيل..." : "تفعيل الإشعارات"}
          </button>
          <button
            type="button"
            onClick={() => closePrompt("dismissed")}
            disabled={busy}
            className="w-full rounded-xl px-4 py-2 text-sm text-muted-foreground transition-colors hover:bg-muted disabled:opacity-60"
          >
            ليس الآن
          </button>
        </DialogContent>
      </Dialog>
    </>
  );
}
