import { createFileRoute } from "@tanstack/react-router";

// Woken by the database scheduler while assistant jobs are pending.
export const Route = createFileRoute("/api/public/community-assistant")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const token = /^Bearer ([a-f0-9]{64})$/.exec(
          request.headers.get("authorization") ?? "",
        )?.[1];
        if (!token) return new Response("Unauthorized", { status: 401 });
        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data, error } = await supabaseAdmin
          .from("community_ai_control")
          .select("cron_token")
          .eq("id", 1)
          .maybeSingle();
        if (error) console.error("community assistant token lookup failed", error.message);
        const { createHash, timingSafeEqual } = await import("node:crypto");
        const h = (v: string) => createHash("sha256").update(v).digest();
        if (!data?.cron_token || !timingSafeEqual(h(token), h(data.cron_token))) {
          return new Response("Unauthorized", { status: 401 });
        }
        const { runCommunityAssistantQueue } = await import("@/lib/community-assistant.server");
        return Response.json(await runCommunityAssistantQueue());
      },
    },
  },
});
