-- Performance-only database maintenance.
-- Keep every RLS rule semantically identical while allowing auth.uid() to be
-- evaluated once per statement rather than once per candidate row.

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
        position('auth.uid()' IN coalesce(qual, '')) > 0
        OR position('auth.uid()' IN coalesce(with_check, '')) > 0
      )
  LOOP
    policy_suffix := '';

    IF policy_row.qual IS NOT NULL THEN
      policy_suffix := policy_suffix
        || format(' USING (%s)', replace(policy_row.qual, 'auth.uid()', '(select auth.uid())'));
    END IF;

    IF policy_row.with_check IS NOT NULL THEN
      policy_suffix := policy_suffix
        || format(' WITH CHECK (%s)', replace(policy_row.with_check, 'auth.uid()', '(select auth.uid())'));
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

-- Index foreign-key columns that Postgres/Supabase identified as uncovered.
CREATE INDEX IF NOT EXISTS idx_community_ai_jobs_reply_id
  ON public.community_ai_jobs (reply_id);

CREATE INDEX IF NOT EXISTS idx_community_helpful_post_id
  ON public.community_helpful (post_id);

CREATE INDEX IF NOT EXISTS idx_community_poll_votes_option_id_poll_id
  ON public.community_poll_votes (option_id, poll_id);

CREATE INDEX IF NOT EXISTS idx_community_reports_post_id
  ON public.community_reports (post_id);

CREATE INDEX IF NOT EXISTS idx_community_reports_reply_id
  ON public.community_reports (reply_id);

CREATE INDEX IF NOT EXISTS idx_group_chat_messages_reply_to_id
  ON public.group_chat_messages (reply_to_id);

CREATE INDEX IF NOT EXISTS idx_mody_conversations_consultation_id
  ON public.mody_conversations (consultation_id);

-- Remove only exact duplicate indexes whose matching counterpart is already
-- used by the planner. None of the removed indexes backs a constraint.
DROP INDEX IF EXISTS public.answered_questions_user_idx;
DROP INDEX IF EXISTS public.community_replies_post_idx;
DROP INDEX IF EXISTS public.group_chat_messages_created_idx;
DROP INDEX IF EXISTS public.group_chat_reactions_msg_idx;
DROP INDEX IF EXISTS public.idx_mody_conversations_user;
DROP INDEX IF EXISTS public.idx_mody_messages_conversation;
