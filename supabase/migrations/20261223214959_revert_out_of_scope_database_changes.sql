-- Revert only the database changes that were outside the requested app-performance scope.
-- Keep the original RLS expressions, indexes, and SECURITY DEFINER search_path settings.

DO $$
DECLARE
  policy_row record;
  policy_suffix text;
BEGIN
  FOR policy_row IN
    SELECT schemaname, tablename, policyname, qual, with_check
    FROM pg_policies
    WHERE schemaname = 'public'
      AND (
        position('( SELECT auth.uid() AS uid)' IN coalesce(qual, '')) > 0
        OR position('( SELECT auth.uid() AS uid)' IN coalesce(with_check, '')) > 0
      )
  LOOP
    policy_suffix := '';

    IF policy_row.qual IS NOT NULL THEN
      policy_suffix := policy_suffix
        || format(' USING (%s)', replace(policy_row.qual, '( SELECT auth.uid() AS uid)', 'auth.uid()'));
    END IF;

    IF policy_row.with_check IS NOT NULL THEN
      policy_suffix := policy_suffix
        || format(' WITH CHECK (%s)', replace(policy_row.with_check, '( SELECT auth.uid() AS uid)', 'auth.uid()'));
    END IF;

    EXECUTE format(
      'ALTER POLICY %I ON %I.%I%s',
      policy_row.policyname,
      policy_row.schemaname,
      policy_row.tablename,
      policy_suffix
    );
  END LOOP;
END;
$$;

-- Remove the seven new foreign-key indexes introduced by the out-of-scope migration.
DROP INDEX IF EXISTS public.idx_community_ai_jobs_reply_id;
DROP INDEX IF EXISTS public.idx_community_helpful_post_id;
DROP INDEX IF EXISTS public.idx_community_poll_votes_option_id_poll_id;
DROP INDEX IF EXISTS public.idx_community_reports_post_id;
DROP INDEX IF EXISTS public.idx_community_reports_reply_id;
DROP INDEX IF EXISTS public.idx_group_chat_messages_reply_to_id;
DROP INDEX IF EXISTS public.idx_mody_conversations_consultation_id;

-- Restore the six indexes that existed before the out-of-scope migration.
CREATE INDEX IF NOT EXISTS answered_questions_user_idx
  ON public.answered_questions USING btree (user_id);
CREATE INDEX IF NOT EXISTS community_replies_post_idx
  ON public.community_replies USING btree (post_id, created_at);
CREATE INDEX IF NOT EXISTS group_chat_messages_created_idx
  ON public.group_chat_messages USING btree (created_at DESC);
CREATE INDEX IF NOT EXISTS group_chat_reactions_msg_idx
  ON public.group_chat_reactions USING btree (message_id);
CREATE INDEX IF NOT EXISTS idx_mody_conversations_user
  ON public.mody_conversations USING btree (user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS idx_mody_messages_conversation
  ON public.mody_messages USING btree (conversation_id, created_at);

-- Restore the search_path values that were in place before the security-only migration.
ALTER FUNCTION public.award_points(uuid, uuid, integer, integer, text)
  SET search_path = public;
ALTER FUNCTION public.claim_community_ai_jobs(integer)
  SET search_path = public;
ALTER FUNCTION public.community_ai_tick()
  SET search_path = public, extensions;
ALTER FUNCTION public.community_ai_wake()
  SET search_path = public;
ALTER FUNCTION public.community_helpful_counts()
  SET search_path = public;
ALTER FUNCTION public.community_poll_counts()
  SET search_path = public;
ALTER FUNCTION public.community_vote_counts()
  SET search_path = public;
ALTER FUNCTION public.community_voters()
  SET search_path = public;
ALTER FUNCTION public.create_community_poll(uuid, text, text[])
  SET search_path = public;
ALTER FUNCTION public.enqueue_community_ai_for_post()
  SET search_path = public;
ALTER FUNCTION public.enqueue_community_ai_for_reply()
  SET search_path = public;
ALTER FUNCTION public.leaderboard()
  SET search_path = public;
ALTER FUNCTION public.leaderboard_stats()
  SET search_path = public;
ALTER FUNCTION public.public_identities(uuid[])
  SET search_path = public;
ALTER FUNCTION public.public_profile(uuid)
  SET search_path = public;
ALTER FUNCTION public.user_streaks()
  SET search_path = public;
