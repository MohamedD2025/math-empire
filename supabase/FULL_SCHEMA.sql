-- DealFalcon full database schema (concatenated migrations)

-- ===== supabase/migrations/20260921195307_8c69b8a7-cd94-44cb-a33a-4a4872585efb.sql =====
CREATE TABLE IF NOT EXISTS public.consultations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  service_type TEXT NOT NULL,
  desired_price NUMERIC NOT NULL,
  offered_price NUMERIC NOT NULL,
  client_type TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  strategy TEXT NOT NULL DEFAULT '',
  script TEXT NOT NULL DEFAULT '',
  objection_handling TEXT NOT NULL DEFAULT '',
  diagnosis TEXT NOT NULL DEFAULT '',
  walk_away_signal TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'USD',
  service_duration TEXT NOT NULL DEFAULT '',
  project_scope TEXT NOT NULL DEFAULT '',
  deadline TEXT,
  client_issue TEXT,
  client_issue_other TEXT,
  negotiation_history TEXT NOT NULL DEFAULT ''::text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.consultations TO authenticated;
GRANT ALL ON public.consultations TO service_role;

ALTER TABLE public.consultations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own consultations" ON public.consultations FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own consultations" ON public.consultations FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own consultations" ON public.consultations FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own consultations" ON public.consultations FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS consultations_user_created_idx ON public.consultations (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.consultation_continuations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  consultation_id UUID NOT NULL REFERENCES public.consultations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  client_reply TEXT NOT NULL DEFAULT '',
  meaning TEXT NOT NULL DEFAULT '',
  next_move TEXT NOT NULL DEFAULT '',
  script TEXT NOT NULL DEFAULT '',
  objection_handling TEXT NOT NULL DEFAULT '',
  walk_away_signal TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS consultation_continuations_consultation_id_idx
  ON public.consultation_continuations (consultation_id, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.consultation_continuations TO authenticated;
GRANT ALL ON public.consultation_continuations TO service_role;

ALTER TABLE public.consultation_continuations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own continuations" ON public.consultation_continuations
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own continuations" ON public.consultation_continuations
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own continuations" ON public.consultation_continuations
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own continuations" ON public.consultation_continuations
  FOR DELETE TO authenticated USING (auth.uid() = user_id);
-- ===== supabase/migrations/20260921195905_c403ac77-a1e5-44a1-8200-33299a319296.sql =====
CREATE TABLE public.mody_conversations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  consultation_id UUID REFERENCES public.consultations(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT 'New chat',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.mody_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES public.mody_conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_mody_conversations_user ON public.mody_conversations(user_id, updated_at DESC);
CREATE INDEX idx_mody_messages_conversation ON public.mody_messages(conversation_id, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mody_conversations TO authenticated;
GRANT ALL ON public.mody_conversations TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mody_messages TO authenticated;
GRANT ALL ON public.mody_messages TO service_role;

ALTER TABLE public.mody_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mody_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own mody conversations"
  ON public.mody_conversations FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage their own mody messages"
  ON public.mody_messages FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$
LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_mody_conversations_updated_at
  BEFORE UPDATE ON public.mody_conversations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
-- ===== supabase/migrations/20260924084745_89e0893e-778e-4b87-b4d1-e48c6df1e76c.sql =====
CREATE TABLE IF NOT EXISTS public.consultations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  service_type TEXT NOT NULL,
  desired_price NUMERIC NOT NULL,
  offered_price NUMERIC NOT NULL,
  client_type TEXT NOT NULL,
  details TEXT NOT NULL DEFAULT '',
  strategy TEXT NOT NULL DEFAULT '',
  script TEXT NOT NULL DEFAULT '',
  objection_handling TEXT NOT NULL DEFAULT '',
  diagnosis TEXT NOT NULL DEFAULT '',
  walk_away_signal TEXT NOT NULL DEFAULT '',
  currency TEXT NOT NULL DEFAULT 'USD',
  service_duration TEXT NOT NULL DEFAULT '',
  project_scope TEXT NOT NULL DEFAULT '',
  deadline TEXT,
  client_issue TEXT,
  client_issue_other TEXT,
  negotiation_history TEXT NOT NULL DEFAULT ''::text,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.consultations TO authenticated;
GRANT ALL ON public.consultations TO service_role;

ALTER TABLE public.consultations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own consultations" ON public.consultations FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own consultations" ON public.consultations FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own consultations" ON public.consultations FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own consultations" ON public.consultations FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE INDEX IF NOT EXISTS consultations_user_created_idx ON public.consultations (user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.consultation_continuations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  consultation_id UUID NOT NULL REFERENCES public.consultations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  client_reply TEXT NOT NULL DEFAULT '',
  meaning TEXT NOT NULL DEFAULT '',
  next_move TEXT NOT NULL DEFAULT '',
  script TEXT NOT NULL DEFAULT '',
  objection_handling TEXT NOT NULL DEFAULT '',
  walk_away_signal TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS consultation_continuations_consultation_id_idx
  ON public.consultation_continuations (consultation_id, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.consultation_continuations TO authenticated;
GRANT ALL ON public.consultation_continuations TO service_role;

ALTER TABLE public.consultation_continuations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users view own continuations" ON public.consultation_continuations
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own continuations" ON public.consultation_continuations
  FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own continuations" ON public.consultation_continuations
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own continuations" ON public.consultation_continuations
  FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.mody_conversations (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  consultation_id UUID REFERENCES public.consultations(id) ON DELETE SET NULL,
  title TEXT NOT NULL DEFAULT 'New chat',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE public.mody_messages (
  id UUID NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  conversation_id UUID NOT NULL REFERENCES public.mody_conversations(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user','assistant')),
  content TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_mody_conversations_user ON public.mody_conversations(user_id, updated_at DESC);
CREATE INDEX idx_mody_messages_conversation ON public.mody_messages(conversation_id, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.mody_conversations TO authenticated;
GRANT ALL ON public.mody_conversations TO service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.mody_messages TO authenticated;
GRANT ALL ON public.mody_messages TO service_role;

ALTER TABLE public.mody_conversations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mody_messages ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Users manage their own mody conversations"
  ON public.mody_conversations FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE POLICY "Users manage their own mody messages"
  ON public.mody_messages FOR ALL TO authenticated
  USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$
LANGUAGE plpgsql SET search_path = public;

CREATE TRIGGER update_mody_conversations_updated_at
  BEFORE UPDATE ON public.mody_conversations
  FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
-- ===== supabase/migrations/20260926145357_34d7f5d7-9f77-41c4-8980-96c90325ce95.sql =====
CREATE TABLE public.community_posts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  author_name TEXT NOT NULL DEFAULT 'Member',
  title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 200),
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 10000),
  category TEXT NOT NULL,
  tags TEXT[] NOT NULL DEFAULT '{}',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE public.community_replies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  author_name TEXT NOT NULL DEFAULT 'Member',
  body TEXT NOT NULL CHECK (char_length(body) BETWEEN 1 AND 5000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE public.community_helpful (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  post_id UUID REFERENCES public.community_posts(id) ON DELETE CASCADE,
  reply_id UUID REFERENCES public.community_replies(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((post_id IS NULL) <> (reply_id IS NULL))
);
CREATE UNIQUE INDEX community_helpful_post_uq ON public.community_helpful(user_id, post_id) WHERE post_id IS NOT NULL;
CREATE UNIQUE INDEX community_helpful_reply_uq ON public.community_helpful(user_id, reply_id) WHERE reply_id IS NOT NULL;
CREATE TABLE public.community_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  post_id UUID REFERENCES public.community_posts(id) ON DELETE CASCADE,
  reply_id UUID REFERENCES public.community_replies(id) ON DELETE CASCADE,
  reason TEXT NOT NULL CHECK (char_length(reason) BETWEEN 1 AND 1000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((post_id IS NULL) <> (reply_id IS NULL))
);
CREATE INDEX community_posts_created_idx ON public.community_posts(created_at DESC);
CREATE INDEX community_replies_post_idx ON public.community_replies(post_id, created_at);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_posts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_replies TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.community_helpful TO authenticated;
GRANT SELECT, INSERT ON public.community_reports TO authenticated;
GRANT ALL ON public.community_posts, public.community_replies, public.community_helpful, public.community_reports TO service_role;

ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_helpful ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read posts" ON public.community_posts FOR SELECT TO authenticated USING (true);
CREATE POLICY "Members create own posts" ON public.community_posts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Members edit own posts" ON public.community_posts FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Members delete own posts" ON public.community_posts FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Members read replies" ON public.community_replies FOR SELECT TO authenticated USING (true);
CREATE POLICY "Members create own replies" ON public.community_replies FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Members edit own replies" ON public.community_replies FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Members delete own replies" ON public.community_replies FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Members read helpful" ON public.community_helpful FOR SELECT TO authenticated USING (true);
CREATE POLICY "Members add own helpful" ON public.community_helpful FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Members remove own helpful" ON public.community_helpful FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE POLICY "Members see own reports" ON public.community_reports FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Members file reports" ON public.community_reports FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER update_community_posts_updated_at BEFORE UPDATE ON public.community_posts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_community_replies_updated_at BEFORE UPDATE ON public.community_replies FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
-- ===== supabase/migrations/20260927075201_9f16018a-c644-4f08-978f-a047174bef67.sql =====
DROP POLICY "Members read posts" ON public.community_posts;
CREATE POLICY "Members read posts" ON public.community_posts FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

DROP POLICY "Members read replies" ON public.community_replies;
CREATE POLICY "Members read replies" ON public.community_replies FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);

DROP POLICY "Members read helpful" ON public.community_helpful;
CREATE POLICY "Members read own helpful" ON public.community_helpful FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.community_helpful_counts()
RETURNS TABLE(post_id uuid, reply_id uuid, helpful_count bigint)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT post_id, reply_id, count(*) AS helpful_count
  FROM public.community_helpful
  GROUP BY post_id, reply_id
$$;

GRANT EXECUTE ON FUNCTION public.community_helpful_counts() TO authenticated;
-- ===== supabase/migrations/20260927075213_e7c768a6-bb52-4a1c-a623-dd956d284bdf.sql =====
REVOKE EXECUTE ON FUNCTION public.community_helpful_counts() FROM PUBLIC;
REVOKE EXECUTE ON FUNCTION public.community_helpful_counts() FROM anon;
-- ===== supabase/migrations/20260927081809_a6f58938-6554-43db-a067-524c4d018a14.sql =====
CREATE TABLE public.feedback (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL,
  rating SMALLINT NOT NULL CHECK (rating BETWEEN 1 AND 5),
  feedback_text TEXT NOT NULL DEFAULT '' CHECK (char_length(feedback_text) <= 5000),
  category TEXT NOT NULL CHECK (category IN ('general','feature','bug','ai_mody','community','other')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.feedback TO authenticated;
GRANT ALL ON public.feedback TO service_role;
ALTER TABLE public.feedback ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users submit own feedback" ON public.feedback FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users view own feedback" ON public.feedback FOR SELECT TO authenticated USING (auth.uid() = user_id);-- Tests feature: saved test results (snapshot of the 10 questions + answers)
CREATE TABLE IF NOT EXISTS public.test_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE DEFAULT auth.uid(),
  difficulty text NOT NULL,
  unit text NOT NULL,
  score integer NOT NULL CHECK (score BETWEEN 0 AND 10),
  correct_count integer NOT NULL CHECK (correct_count BETWEEN 0 AND 10),
  incorrect_count integer NOT NULL CHECK (incorrect_count BETWEEN 0 AND 10),
  questions jsonb NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.test_results TO authenticated;
GRANT ALL ON public.test_results TO service_role;
ALTER TABLE public.test_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own test results" ON public.test_results FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own test results" ON public.test_results FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
