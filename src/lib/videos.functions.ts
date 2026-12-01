import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { filterVisibleStoragePaths } from "./storage-visibility";

export const signVideoFiles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ paths: z.array(z.string().min(1).max(500)).max(1000) }).parse(d))
  .handler(async ({ data, context }) => {
    const requestedPaths = [...new Set(data.paths)];
    if (!requestedPaths.length) return { urls: [] as { path: string; signedUrl: string }[] };

    const { data: videos, error } = await context.supabase
      .from("videos")
      .select("video_path")
      .in("video_path", requestedPaths);
    if (error) throw new Error("Unable to verify video access.");

    const paths = filterVisibleStoragePaths(requestedPaths, (videos ?? []).map((video) => video.video_path));
    if (!paths.length) return { urls: [] as { path: string; signedUrl: string }[] };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: files, error: signingError } = await supabaseAdmin.storage.from("videos").createSignedUrls(paths, 3600);
    if (signingError) throw new Error("Unable to prepare videos.");

    return {
      urls: (files ?? []).flatMap((file) =>
        file.path && file.signedUrl ? [{ path: file.path, signedUrl: file.signedUrl }] : [],
      ),
    };
  });

export const teacherDeleteVideo = createServerFn({ method: "POST" })
  .inputValidator((d) => z.object({ token: z.string().min(10).max(200), id: z.string().uuid() }).parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin.from("videos").select("video_path").eq("id", data.id).maybeSingle();
    const { error } = await supabaseAdmin.from("videos").delete().eq("id", data.id);
    if (error) throw error;
    if (row?.video_path) await supabaseAdmin.storage.from("videos").remove([row.video_path]);
    return { ok: true };
  });
