import { createFileRoute } from "@tanstack/react-router";
import { authenticateCronRequest } from "@/integrations/supabase/cron-auth";

export const Route = createFileRoute("/api/cron/daily-notification")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const unauthorized = await authenticateCronRequest(request);
        if (unauthorized) return unauthorized;

        const { sendDailyPushNotifications } = await import("@/lib/web-push.server");
        try {
          return Response.json(await sendDailyPushNotifications());
        } catch (error) {
          console.error("[Push] Daily notification job failed:", error);
          return Response.json({ error: "Daily notification job failed." }, { status: 500 });
        }
      },
    },
  },
});
