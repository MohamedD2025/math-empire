import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

// Detect remote account removal without polling the auth service excessively.
export function DeletedAccountWatcher() {
  useEffect(() => {
    let stopped = false;
    let checking = false;

    async function check() {
      if (stopped || checking || document.visibilityState === "hidden") return;
      checking = true;
      try {
        const { data } = await supabase.auth.getSession();
        if (!data.session) return;
        const { data: userData, error } = await supabase.auth.getUser();
        const status = (error as { status?: number } | null)?.status;
        if (!userData.user && error && (status === 401 || status === 403 || status === 404)) {
          await supabase.auth.signOut({ scope: "local" });
          if (!window.location.pathname.startsWith("/auth")) window.location.href = "/auth";
        }
      } catch {
        // A transient network failure is retried on visibility return or the next interval.
      } finally {
        checking = false;
      }
    }

    void check();
    // This is a fallback for remote account deletion. Also check immediately
    // when the user returns to the tab.
    const id = window.setInterval(() => void check(), 120_000);
    const onVis = () => {
      if (document.visibilityState === "visible") void check();
    };
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  return null;
}
