import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Aggregate Helpful counts only (no voter identities). The DB function is service-role only.
export const getHelpfulCounts = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin.rpc("community_helpful_counts");
    if (error) {
      console.error("helpful counts error", error);
      return { data: null, error: "failed" };
    }
    return {
      data: (data ?? []).map((r) => ({
        post_id: r.post_id,
        reply_id: r.reply_id,
        helpful_count: Number(r.helpful_count),
      })),
      error: null,
    };
  });
