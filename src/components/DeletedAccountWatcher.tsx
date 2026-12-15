import { useEffect } from "react";
import { useSession } from "@/hooks/useSession";
import { supabase } from "@/integrations/supabase/client";

const ACCOUNT_CHECK_INTERVAL_MS = 5 * 60_000;

// Checks periodically, and only while the signed-in app is visible.
export function DeletedAccountWatcher() {
  const { user } = useSession();
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;

    let stopped = false;
    let checking = false;
    let lastCheckedAt = 0;

    async function check() {
      const now = Date.now();
      if (
        stopped ||
        checking ||
        document.visibilityState === "hidden" ||
        now - lastCheckedAt < ACCOUNT_CHECK_INTERVAL_MS
      ) {
        return;
      }

      checking = true;
      lastCheckedAt = now;
      try {
        const { data: result, error } = await supabase.auth.getUser();
        const status = (error as { status?: number } | null)?.status;
        if (!result.user && error && (status === 401 || status === 403 || status === 404)) {
          await supabase.auth.signOut({ scope: "local" });
          if (!window.location.pathname.startsWith("/auth")) window.location.href = "/auth";
        }
      } catch {
        // A temporary network failure should not interrupt the app.
      } finally {
        checking = false;
      }
    }

    void check();
    const id = window.setInterval(() => void check(), ACCOUNT_CHECK_INTERVAL_MS);
    const onVis = () => void check();
    document.addEventListener("visibilitychange", onVis);

    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [userId]);

  return null;
}
