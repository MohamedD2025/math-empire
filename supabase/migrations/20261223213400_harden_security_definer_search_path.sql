-- Harden SECURITY DEFINER functions against search_path hijacking.
-- Every relation and extension routine referenced by these functions is
-- explicitly schema-qualified (public/auth/cron/net). Built-ins resolve from
-- pg_catalog, which remains implicitly available with an empty search_path.
-- Function bodies, execution grants, ownership, and behavior are unchanged.

ALTER FUNCTION public.award_points(uuid, uuid, integer, integer, text)
  SET search_path = '';
ALTER FUNCTION public.claim_community_ai_jobs(integer)
  SET search_path = '';
ALTER FUNCTION public.community_ai_tick()
  SET search_path = '';
ALTER FUNCTION public.community_ai_wake()
  SET search_path = '';
ALTER FUNCTION public.community_helpful_counts()
  SET search_path = '';
ALTER FUNCTION public.community_poll_counts()
  SET search_path = '';
ALTER FUNCTION public.community_vote_counts()
  SET search_path = '';
ALTER FUNCTION public.community_voters()
  SET search_path = '';
ALTER FUNCTION public.create_community_poll(uuid, text, text[])
  SET search_path = '';
ALTER FUNCTION public.enqueue_community_ai_for_post()
  SET search_path = '';
ALTER FUNCTION public.enqueue_community_ai_for_reply()
  SET search_path = '';
ALTER FUNCTION public.leaderboard()
  SET search_path = '';
ALTER FUNCTION public.leaderboard_stats()
  SET search_path = '';
ALTER FUNCTION public.public_identities(uuid[])
  SET search_path = '';
ALTER FUNCTION public.public_profile(uuid)
  SET search_path = '';
ALTER FUNCTION public.user_streaks()
  SET search_path = '';
