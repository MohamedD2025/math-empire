import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { createHmac, timingSafeEqual } from "crypto";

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
    const { data: row } = await supabaseAdmin.from("community_posts").select("attachment_path").eq("id", data.id).maybeSingle();
    const { error } = await supabaseAdmin.from("community_posts").delete().eq("id", data.id);
    if (error) throw error;
    if (row?.attachment_path) await supabaseAdmin.storage.from("community-files").remove([row.attachment_path]);
    return { ok: true };
  });
