import { useEffect, useState } from "react";
import { Bell, BellRing, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { useSession } from "@/hooks/useSession";
import { PUSH_SERVICE_WORKER_URL, VAPID_PUBLIC_KEY } from "@/lib/push-config";
import { removePushSubscription, savePushSubscription } from "@/lib/push-notifications.functions";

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

// AppHeader mounts on each route. Reuse one registration promise for this app session.
let pushRegistrationPromise: Promise<ServiceWorkerRegistration> | null = null;

function getPushServiceWorkerRegistration() {
  if (!pushRegistrationPromise) {
    pushRegistrationPromise = navigator.serviceWorker
      .register(PUSH_SERVICE_WORKER_URL, { scope: "/" })
      .catch((error: unknown) => {
        pushRegistrationPromise = null;
        throw error;
      });
  }
  return pushRegistrationPromise;
}

export function PushNotificationsButton() {
  const { session } = useSession();
  const userId = session?.user.id;
  const saveSubscription = useServerFn(savePushSubscription);
  const deleteSubscription = useServerFn(removePushSubscription);
  const [subscription, setSubscription] = useState<PushSubscription | null>(null);
  const [registration, setRegistration] = useState<ServiceWorkerRegistration | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!userId || !("serviceWorker" in navigator) || !("PushManager" in window)) return;
    let active = true;
    setRegistration(null);
    setSubscription(null);
    void getPushServiceWorkerRegistration()
      .then(async (nextRegistration) => {
        if (!active) return;
        setRegistration(nextRegistration);
        const current = await nextRegistration.pushManager.getSubscription();
        if (active) setSubscription(current);
      })
      .catch((error) => {
        console.warn("[Push] Service worker registration failed:", error);
      });
    return () => {
      active = false;
    };
  }, [userId]);

  async function toggleNotifications() {
    if (busy || !userId) return;
    setBusy(true);
    try {
      if (
        !("serviceWorker" in navigator) ||
        !("PushManager" in window) ||
        !("Notification" in window)
      ) {
        toast.error("المتصفح ده لا يدعم إشعارات التطبيقات. جرّب تثبيت Math Empire من متصفح حديث.");
        return;
      }

      if (subscription) {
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
        return;
      }

      if (isIOSDevice() && !isInstalledApp()) {
        toast.error(
          "على iPhone وiPad لازم تضيف Math Empire إلى الشاشة الرئيسية أولًا، ثم تفعّل الإشعارات من داخل التطبيق.",
        );
        return;
      }

      // Request permission directly from the user's tap, before awaiting registration or network work.
      const permission =
        Notification.permission === "granted" ? "granted" : await Notification.requestPermission();
      if (permission !== "granted") {
        toast.error(
          permission === "denied"
            ? "الإشعارات مرفوضة من إعدادات المتصفح. اسمح بها من إعدادات الموقع ثم حاول مرة أخرى."
            : "لم يتم تفعيل الإشعارات.",
        );
        return;
      }

      const activeRegistration =
        registration ??
        (await getPushServiceWorkerRegistration());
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

  if (!session) return null;

  const enabled = subscription !== null;
  return (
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
  );
}
