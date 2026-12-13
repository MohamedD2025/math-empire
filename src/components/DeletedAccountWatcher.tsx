import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";

// Signs out and sends the user to /auth when their account no longer exists
// (deleted by themselves in another tab or by the teacher).
export function DeletedAccountWatcher() {
  useEffect(() => {
    let stopped = false;
    async function check() {
      if (stopped || document.visibilityState === "hidden") return;
      const { data } = await supabase.auth.getSession();
      if (!data.session) return;
      const { data: u, error } = await supabase.auth.getUser();
      const status = (error as { status?: number } | null)?.status;
      if (!u.user && error && (status === 401 || status === 403 || status === 404)) {
        await supabase.auth.signOut({ scope: "local" });
        if (!window.location.pathname.startsWith("/auth")) window.location.href = "/auth";
      }
    }
    check();
    // Account deletion does not need a network round-trip every 20 seconds.
    const id = window.setInterval(check, 60_000);
    const onVis = () => check();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      stopped = true;
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  return null;
}
