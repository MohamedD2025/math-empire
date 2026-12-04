import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { filterVisibleStoragePaths } from "./storage-visibility";

export const signVideoFiles = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) => z.object({ paths: z.array(z.string().min(1).max(500)).max(1000) }).parse(d))
  .handler(async ({ data, context }) => {
    const requestedPaths = [...new Set(data.paths)];
    if (!requestedPaths.length) return { urls: [] as { path: string; signedUrl: string }[] };

    const { data: videos, error } = await context.supabase
      .from("videos")
      .select("video_path")
      .in("video_path", requestedPaths);
    if (error) throw new Error("Unable to verify video access.");

    const paths = filterVisibleStoragePaths(
      requestedPaths,
      (videos ?? []).map((video) => video.video_path),
    );
    if (!paths.length) return { urls: [] as { path: string; signedUrl: string }[] };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: files, error: signingError } = await supabaseAdmin.storage
      .from("videos")
      .createSignedUrls(paths, 3600);
    if (signingError) throw new Error("Unable to prepare videos.");

    return {
      urls: (files ?? []).flatMap((file) =>
        file.path && file.signedUrl ? [{ path: file.path, signedUrl: file.signedUrl }] : [],
      ),
    };
  });

export const teacherDeleteVideo = createServerFn({ method: "POST" })
  .validator((d) =>
    z.object({ token: z.string().min(10).max(200), id: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: row } = await supabaseAdmin
      .from("videos")
      .select("video_path")
      .eq("id", data.id)
      .maybeSingle();
    const { error } = await supabaseAdmin.from("videos").delete().eq("id", data.id);
    if (error) throw error;
    if (row?.video_path) await supabaseAdmin.storage.from("videos").remove([row.video_path]);
    return { ok: true };
  });

export const teacherDeleteAllVideos = createServerFn({ method: "POST" })
  .validator((d) => z.object({ token: z.string().min(10).max(200) }).parse(d))
  .handler(async ({ data }) => {
    const { verifyToken } = await import("./teacher-auth.server");
    verifyToken(data.token, process.env["TEACHER_TOKEN_SECRET"]);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const paths = new Set<string>();
    let count = 0;
    for (let offset = 0; ; offset += 1000) {
      const { data: rows, error } = await supabaseAdmin
        .from("videos")
        .select("id, video_path")
        .order("id", { ascending: true })
        .range(offset, offset + 999);
      if (error) throw error;
      count += rows.length;
      rows.forEach((row) => {
        if (row.video_path) paths.add(row.video_path);
      });
      if (rows.length < 1000) break;
    }

    const { error: deleteError } = await supabaseAdmin
      .from("videos")
      .delete()
      .not("id", "is", null);
    if (deleteError) throw deleteError;

    const allPaths = [...paths];
    for (let i = 0; i < allPaths.length; i += 100) {
      const { error } = await supabaseAdmin.storage
        .from("videos")
        .remove(allPaths.slice(i, i + 100));
      if (error) throw new Error("تم حذف سجلات الفيديوهات، لكن تعذّر حذف بعض الملفات المرفقة.");
    }
    return { ok: true, count };
  });
