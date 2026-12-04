import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

// Who voted / found something helpful in Community. Signed-in members only; returns user ids only
// (names and pictures come from the existing public_identities lookup).
// Reads go through the community_voters() database lookup, which runs as the signed-in user
// and only returns rows when a member is signed in — no privileged client involved.
export const getCommunityVoters = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("community_voters");
    if (error) {
      console.error("community voters error", error);
      throw new Error("failed");
    }
    const postVotes: { post_id: string; user_id: string }[] = [];
    const helpful: { post_id: string | null; reply_id: string | null; user_id: string }[] = [];
    const pollVotes: { option_id: string; user_id: string }[] = [];
    for (const row of data ?? []) {
      if (row.kind === "post" && row.post_id)
        postVotes.push({ post_id: row.post_id, user_id: row.user_id });
      else if (row.kind === "helpful")
        helpful.push({ post_id: row.post_id, reply_id: row.reply_id, user_id: row.user_id });
      else if (row.kind === "poll" && row.option_id)
        pollVotes.push({ option_id: row.option_id, user_id: row.user_id });
    }
    return { postVotes, helpful, pollVotes };
  });
