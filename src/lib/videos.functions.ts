import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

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
