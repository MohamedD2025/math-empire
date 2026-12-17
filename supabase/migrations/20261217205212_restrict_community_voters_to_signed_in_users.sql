-- Restrict the SECURITY DEFINER community voter lookup to signed-in members.
-- The app's getCommunityVoters server function enforces Supabase authentication.
REVOKE EXECUTE ON FUNCTION public.community_voters() FROM anon, PUBLIC;
GRANT EXECUTE ON FUNCTION public.community_voters() TO authenticated;
