import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Student self-deletion. Always removes the account and personal data;
// optionally also removes the student's Community and Group Chat content.
export const deleteMyAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((d) => z.object({ deleteContent: z.boolean(), confirm: z.literal("DELETE") }).parse(d))
  .handler(async ({ data, context }) => {
    const uid = context.userId;
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const del = async (t: string) => {
      const { error } = await supabaseAdmin
        .from(t as "feedback")
        .delete()
        .eq("user_id", uid);
      if (error) throw error;
    };
    const emptyFolder = async (bucket: string) => {
      const b = supabaseAdmin.storage.from(bucket);
      for (;;) {
        const { data: files } = await b.list(uid, { limit: 1000 });
        if (!files?.length) break;
        await b.remove(files.map((f) => `${uid}/${f.name}`));
        if (files.length < 1000) break;
      }
    };

    for (const t of [
      "group_chat_reactions",
      "community_poll_votes",
      "community_votes",
      "community_helpful",
      "community_reports",
      "feedback",
      "point_awards",
      "test_attempts",
      "user_points",
      "answered_questions",
      "test_results",
      "mody_messages",
      "mody_conversations",
      "consultation_continuations",
      "consultations",
      "profiles",
    ])
      await del(t);
    await emptyFolder("avatars");

    if (data.deleteContent) {
      for (const t of ["community_replies", "community_posts", "group_chat_messages"]) await del(t);
      await emptyFolder("community-files");
      await emptyFolder("group-chat-files");
    } else {
      const anon = "حساب محذوف";
      const r1 = await supabaseAdmin
        .from("community_posts")
        .update({ author_name: anon })
        .eq("user_id", uid);
      if (r1.error) throw r1.error;
      const r2 = await supabaseAdmin
        .from("community_replies")
        .update({ author_name: anon })
        .eq("user_id", uid)
        .eq("is_ai", false);
      if (r2.error) throw r2.error;
    }

    const { error } = await supabaseAdmin.auth.admin.deleteUser(uid);
    if (error) throw error;
    return { ok: true };
  });
