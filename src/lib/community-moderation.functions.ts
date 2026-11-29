import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createHmac, timingSafeEqual } from "crypto";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Same verification as the Teacher token issued by teacherLogin.
function verifyTeacherToken(token: string) {
  const [exp, sig] = token.split(".");
  if (!exp || !sig || !/^\d+$/.test(exp)) throw new Error("Unauthorized");
  const expected = createHmac("sha256", process.env["TEACHER_TOKEN_SECRET"]!).update(`teacher:${exp}`).digest("hex");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b) || Number(exp) < Date.now()) throw new Error("Unauthorized");
}

export const teacherDeleteCommunityItem = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z.object({ token: z.string().min(10).max(200), kind: z.enum(["post", "reply"]), id: z.string().uuid() }).parse(d),
  )
  .handler(async ({ data }) => {
    verifyTeacherToken(data.token);
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    if (data.kind === "reply") {
      const { error } = await supabaseAdmin.from("community_replies").delete().eq("id", data.id);
      if (error) throw error;
      return { ok: true };
    }
    const { data: row, error: lookupError } = await supabaseAdmin.from("community_posts").select("attachment_path").eq("id", data.id).maybeSingle();
    if (lookupError) throw new Error("Could not load post");
    if (row?.attachment_path) {
      const { error: fileError } = await supabaseAdmin.storage.from("community-files").remove([row.attachment_path]);
      if (fileError) throw new Error("Could not remove post attachment");
    }
    const { error } = await supabaseAdmin.from("community_posts").delete().eq("id", data.id);
    if (error) throw new Error("Could not delete post");
    return { ok: true };
  });

export const deleteOwnCommunityPost = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((d) => z.object({ id: z.string().uuid() }).parse(d))
  .handler(async ({ data, context }) => {
    const { data: post, error: lookupError } = await context.supabase
      .from("community_posts")
      .select("attachment_path")
      .eq("id", data.id)
      .eq("user_id", context.userId)
      .maybeSingle();
    if (lookupError) throw new Error("Could not load post");
    if (!post) return { ok: false as const };
    if (post.attachment_path) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error: fileError } = await supabaseAdmin.storage.from("community-files").remove([post.attachment_path]);
      if (fileError) throw new Error("Could not remove post attachment");
    }
    const { error } = await context.supabase
      .from("community_posts")
      .delete()
      .eq("id", data.id)
      .eq("user_id", context.userId);
    if (error) throw new Error("Could not delete post");
    return { ok: true as const };
  });
