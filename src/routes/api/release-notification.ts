import { createFileRoute } from "@tanstack/react-router";
import { verifyGitHubReleaseToken } from "@/lib/github-release-oidc.server";

const NO_STORE = { "cache-control": "no-store, max-age=0" };

export const Route = createFileRoute("/api/release-notification")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        const requestedSha = new URL(request.url).searchParams.get("sha");
        if (!requestedSha || !/^[a-f0-9]{40}$/i.test(requestedSha)) {
          return Response.json({ ready: false }, { status: 400, headers: NO_STORE });
        }

        const isProduction = process.env["VERCEL_ENV"] === "production";
        const deployedSha = process.env["VERCEL_GIT_COMMIT_SHA"] ?? "";
        const ready = isProduction && deployedSha.toLowerCase() === requestedSha.toLowerCase();

        return Response.json(
          { ready },
          { status: ready ? 200 : 202, headers: NO_STORE },
        );
      },

      POST: async ({ request }) => {
        const authorization = request.headers.get("authorization") ?? "";
        const token = /^Bearer (.+)$/.exec(authorization)?.[1];
        if (!token) return new Response("Unauthorized", { status: 401, headers: NO_STORE });

        const claims = await verifyGitHubReleaseToken(token);
        if (!claims) return new Response("Unauthorized", { status: 401, headers: NO_STORE });

        let body: unknown;
        try {
          body = await request.json();
        } catch {
          return new Response("Invalid JSON", { status: 400, headers: NO_STORE });
        }
        if (
          !body ||
          typeof body !== "object" ||
          !("sha" in body) ||
          body.sha !== claims.sha
        ) {
          return new Response("Release identifier mismatch", { status: 400, headers: NO_STORE });
        }

        const isProduction = process.env["VERCEL_ENV"] === "production";
        const deployedSha = process.env["VERCEL_GIT_COMMIT_SHA"] ?? "";
        if (!isProduction || deployedSha.toLowerCase() !== claims.sha.toLowerCase()) {
          return new Response("This release is not live on production yet.", {
            status: 409,
            headers: NO_STORE,
          });
        }

        try {
          const { sendAppUpdatePushNotifications } = await import("@/lib/web-push.server");
          const result = await sendAppUpdatePushNotifications(claims.sha);
          return Response.json({ ok: true, ...result }, { headers: NO_STORE });
        } catch (error) {
          console.error(
            "[Release notification] Delivery failed:",
            error instanceof Error ? error.message : "Unknown error",
          );
          return Response.json(
            { ok: false, error: "تعذّر إرسال إشعار التحديث." },
            { status: 503, headers: NO_STORE },
          );
        }
      },
    },
  },
});
