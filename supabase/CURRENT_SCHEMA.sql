-- DealFalcon CURRENT schema (2026-10-05): apply on a fresh backend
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

-- ===== supabase/migrations/20260929082101_841732a9-b3ac-42a5-a91e-0abdc1e2a4f2.sql =====
-- lovable-cron-fallback-reviewed: wake-on-enqueue from triggers, self-unschedules once the queue drains; 10-15s reply delay requires sub-minute cadence only while jobs are pending
CREATE EXTENSION IF NOT EXISTS pg_cron;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

CREATE TABLE public.consultations (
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
CREATE INDEX consultations_user_created_idx ON public.consultations (user_id, created_at DESC);

CREATE TABLE public.consultation_continuations (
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
CREATE INDEX consultation_continuations_consultation_id_idx ON public.consultation_continuations (consultation_id, created_at);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.consultation_continuations TO authenticated;
GRANT ALL ON public.consultation_continuations TO service_role;
ALTER TABLE public.consultation_continuations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Users view own continuations" ON public.consultation_continuations FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users insert own continuations" ON public.consultation_continuations FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users update own continuations" ON public.consultation_continuations FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users delete own continuations" ON public.consultation_continuations FOR DELETE TO authenticated USING (auth.uid() = user_id);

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
CREATE POLICY "Users manage their own mody conversations" ON public.mody_conversations FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users manage their own mody messages" ON public.mody_messages FOR ALL TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.update_updated_at_column()
RETURNS TRIGGER AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END; $$
LANGUAGE plpgsql SET search_path = public;
CREATE TRIGGER update_mody_conversations_updated_at BEFORE UPDATE ON public.mody_conversations FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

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
  is_ai BOOLEAN NOT NULL DEFAULT false,
  responds_to_reply_id uuid REFERENCES public.community_replies(id) ON DELETE SET NULL,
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
CREATE UNIQUE INDEX community_replies_one_initial_ai ON public.community_replies(post_id) WHERE is_ai AND responds_to_reply_id IS NULL;
CREATE UNIQUE INDEX community_replies_one_ai_per_reply ON public.community_replies(responds_to_reply_id) WHERE is_ai AND responds_to_reply_id IS NOT NULL;

GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_posts TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_replies TO authenticated;
GRANT SELECT, INSERT, DELETE ON public.community_helpful TO authenticated;
GRANT SELECT, INSERT ON public.community_reports TO authenticated;
GRANT ALL ON public.community_posts, public.community_replies, public.community_helpful, public.community_reports TO service_role;

ALTER TABLE public.community_posts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_helpful ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_reports ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Members read posts" ON public.community_posts FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "Members create own posts" ON public.community_posts FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Members edit own posts" ON public.community_posts FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Members delete own posts" ON public.community_posts FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Members read replies" ON public.community_replies FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "Members create own replies" ON public.community_replies FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Members edit own replies" ON public.community_replies FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Members delete own replies" ON public.community_replies FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Members cannot create AI replies" ON public.community_replies AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (is_ai = false);
CREATE POLICY "Members cannot mark replies as AI" ON public.community_replies AS RESTRICTIVE FOR UPDATE TO authenticated USING (is_ai = false) WITH CHECK (is_ai = false);
CREATE POLICY "Members cannot set AI reply link" ON public.community_replies AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (responds_to_reply_id IS NULL);
CREATE POLICY "Members read own helpful" ON public.community_helpful FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Members add own helpful" ON public.community_helpful FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Members remove own helpful" ON public.community_helpful FOR DELETE TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Members see own reports" ON public.community_reports FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Members file reports" ON public.community_reports FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);

CREATE TRIGGER update_community_posts_updated_at BEFORE UPDATE ON public.community_posts FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();
CREATE TRIGGER update_community_replies_updated_at BEFORE UPDATE ON public.community_replies FOR EACH ROW EXECUTE FUNCTION public.update_updated_at_column();

CREATE OR REPLACE FUNCTION public.community_helpful_counts()
RETURNS TABLE(post_id uuid, reply_id uuid, helpful_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT post_id, reply_id, count(*) AS helpful_count FROM public.community_helpful GROUP BY post_id, reply_id
$$;
REVOKE EXECUTE ON FUNCTION public.community_helpful_counts() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.community_helpful_counts() TO service_role;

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
CREATE POLICY "Users view own feedback" ON public.feedback FOR SELECT TO authenticated USING (auth.uid() = user_id);

CREATE TABLE public.community_ai_jobs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id uuid NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  reply_id uuid REFERENCES public.community_replies(id) ON DELETE CASCADE,
  run_after timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  attempts int NOT NULL DEFAULT 0,
  locked_until timestamptz,
  result text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE NULLS NOT DISTINCT (post_id, reply_id)
);
GRANT ALL ON public.community_ai_jobs TO service_role;
ALTER TABLE public.community_ai_jobs ENABLE ROW LEVEL SECURITY;
CREATE INDEX community_ai_jobs_due ON public.community_ai_jobs(run_after) WHERE status = 'pending';

CREATE TABLE public.community_ai_control (
  id int PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  paused_reason text,
  paused_at timestamptz,
  cron_token text NOT NULL DEFAULT encode(extensions.gen_random_bytes(32), 'hex'),
  endpoint_url text NOT NULL DEFAULT 'https://id-preview--8f88a087-8296-4b14-82ce-27493a5add54.lovable.app/api/public/community-assistant'
);
GRANT ALL ON public.community_ai_control TO service_role;
ALTER TABLE public.community_ai_control ENABLE ROW LEVEL SECURITY;
INSERT INTO public.community_ai_control (id) VALUES (1);

CREATE OR REPLACE FUNCTION public.claim_community_ai_jobs(_limit int) RETURNS SETOF public.community_ai_jobs
LANGUAGE sql SECURITY DEFINER SET search_path = public AS $$
  UPDATE public.community_ai_jobs j
  SET status = 'processing', attempts = j.attempts + 1, locked_until = now() + interval '2 minutes'
  WHERE j.id IN (
    SELECT id FROM public.community_ai_jobs
    WHERE (status = 'pending' AND run_after <= now())
       OR (status = 'processing' AND locked_until < now() AND attempts < 3)
    ORDER BY run_after
    LIMIT _limit
    FOR UPDATE SKIP LOCKED
  )
  RETURNING j.*;
$$;
REVOKE EXECUTE ON FUNCTION public.claim_community_ai_jobs(int) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_community_ai_jobs(int) TO service_role;

CREATE OR REPLACE FUNCTION public.community_ai_tick() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public, extensions AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.community_ai_jobs WHERE status = 'pending'
                 OR (status = 'processing' AND attempts < 3)) THEN
    PERFORM cron.unschedule('community-assistant-queue');
    RETURN;
  END IF;
  IF EXISTS (SELECT 1 FROM public.community_ai_jobs
             WHERE (status = 'pending' AND run_after <= now())
                OR (status = 'processing' AND locked_until < now() AND attempts < 3)) THEN
    PERFORM net.http_post(
      url := (SELECT endpoint_url FROM public.community_ai_control WHERE id = 1),
      headers := jsonb_build_object('Content-Type', 'application/json',
        'Authorization', 'Bearer ' || (SELECT cron_token FROM public.community_ai_control WHERE id = 1)),
      body := '{}'::jsonb,
      timeout_milliseconds := 60000
    );
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION public.community_ai_tick() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.community_ai_wake() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  PERFORM cron.schedule('community-assistant-queue', '10 seconds', 'SELECT public.community_ai_tick()');
END $$;
REVOKE EXECUTE ON FUNCTION public.community_ai_wake() FROM PUBLIC, anon, authenticated;

CREATE OR REPLACE FUNCTION public.enqueue_community_ai_for_post() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.community_ai_jobs (post_id, reply_id, run_after)
  VALUES (NEW.id, NULL, now() + make_interval(secs => 10 + floor(random() * 6)))
  ON CONFLICT DO NOTHING;
  PERFORM public.community_ai_wake();
  RETURN NEW;
END $$;
CREATE OR REPLACE FUNCTION public.enqueue_community_ai_for_reply() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT NEW.is_ai AND EXISTS (
    SELECT 1 FROM public.community_replies r
    WHERE r.post_id = NEW.post_id AND r.is_ai AND r.created_at <= NEW.created_at
  ) THEN
    INSERT INTO public.community_ai_jobs (post_id, reply_id, run_after)
    VALUES (NEW.post_id, NEW.id, now() + make_interval(secs => 10 + floor(random() * 6)))
    ON CONFLICT DO NOTHING;
    PERFORM public.community_ai_wake();
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION public.enqueue_community_ai_for_post() FROM PUBLIC, anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.enqueue_community_ai_for_reply() FROM PUBLIC, anon, authenticated;

CREATE TRIGGER community_posts_enqueue_ai AFTER INSERT ON public.community_posts FOR EACH ROW EXECUTE FUNCTION public.enqueue_community_ai_for_post();
CREATE TRIGGER community_replies_enqueue_ai AFTER INSERT ON public.community_replies FOR EACH ROW EXECUTE FUNCTION public.enqueue_community_ai_for_reply();
-- ===== supabase/migrations/20260929082833_1caa8eb6-e93e-4400-b811-33558a4ba8bf.sql =====
UPDATE public.community_ai_control SET endpoint_url = 'https://project--8f88a087-8296-4b14-82ce-27493a5add54-dev.lovable.app/api/public/community-assistant' WHERE id = 1;
-- ===== supabase/migrations/20261001073343_a54f27df-da52-45ff-ba5c-5203cbb06f8d.sql =====
-- 1) Usage limits: stop browser-side deletes/edits that would reset consultation or MODY counters
DROP POLICY IF EXISTS "Users delete own consultations" ON public.consultations;
DROP POLICY IF EXISTS "Users update own consultations" ON public.consultations;
REVOKE UPDATE, DELETE ON public.consultations FROM authenticated;

DROP POLICY IF EXISTS "Users delete own continuations" ON public.consultation_continuations;
DROP POLICY IF EXISTS "Users update own continuations" ON public.consultation_continuations;
REVOKE UPDATE, DELETE ON public.consultation_continuations FROM authenticated;

DROP POLICY IF EXISTS "Users manage their own mody messages" ON public.mody_messages;
REVOKE UPDATE, DELETE ON public.mody_messages FROM authenticated;
CREATE POLICY "Users read own mody messages" ON public.mody_messages
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users add messages to own conversations" ON public.mody_messages
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.mody_conversations c WHERE c.id = conversation_id AND c.user_id = auth.uid())
  );

DROP POLICY IF EXISTS "Users manage their own mody conversations" ON public.mody_conversations;
REVOKE DELETE ON public.mody_conversations FROM authenticated;
CREATE POLICY "Users read own mody conversations" ON public.mody_conversations
  FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Users create own mody conversations" ON public.mody_conversations
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = user_id
    AND (consultation_id IS NULL OR EXISTS (SELECT 1 FROM public.consultations k WHERE k.id = consultation_id AND k.user_id = auth.uid()))
  );
CREATE POLICY "Users update own mody conversations" ON public.mody_conversations
  FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (
    auth.uid() = user_id
    AND (consultation_id IS NULL OR EXISTS (SELECT 1 FROM public.consultations k WHERE k.id = consultation_id AND k.user_id = auth.uid()))
  );

-- 2) Continuations may only be attached to the user's own consultation
DROP POLICY IF EXISTS "Users insert own continuations" ON public.consultation_continuations;
CREATE POLICY "Users insert own continuations" ON public.consultation_continuations
  FOR INSERT TO authenticated WITH CHECK (
    auth.uid() = user_id
    AND EXISTS (SELECT 1 FROM public.consultations k WHERE k.id = consultation_id AND k.user_id = auth.uid())
  );

-- 3) Size/shape limits on content written directly from the browser
ALTER TABLE public.community_posts
  ADD CONSTRAINT community_posts_title_len CHECK (char_length(title) BETWEEN 1 AND 200),
  ADD CONSTRAINT community_posts_body_len CHECK (char_length(body) BETWEEN 1 AND 10000),
  ADD CONSTRAINT community_posts_category_len CHECK (char_length(category) <= 60),
  ADD CONSTRAINT community_posts_author_len CHECK (char_length(author_name) <= 80),
  ADD CONSTRAINT community_posts_tags_len CHECK (cardinality(tags) <= 8);
ALTER TABLE public.community_replies
  ADD CONSTRAINT community_replies_body_len CHECK (char_length(body) BETWEEN 1 AND 10000),
  ADD CONSTRAINT community_replies_author_len CHECK (char_length(author_name) <= 80);
ALTER TABLE public.community_reports
  ADD CONSTRAINT community_reports_reason_len CHECK (char_length(reason) <= 1000),
  ADD CONSTRAINT community_reports_target CHECK (post_id IS NOT NULL OR reply_id IS NOT NULL);
ALTER TABLE public.community_helpful
  ADD CONSTRAINT community_helpful_target CHECK (post_id IS NOT NULL OR reply_id IS NOT NULL);
ALTER TABLE public.feedback
  ADD CONSTRAINT feedback_rating_range CHECK (rating BETWEEN 1 AND 5),
  ADD CONSTRAINT feedback_text_len CHECK (char_length(feedback_text) <= 5000),
  ADD CONSTRAINT feedback_category_len CHECK (char_length(category) <= 60);
-- ===== supabase/migrations/20261001075110_6467e5d6-d5c9-481b-bb15-9b922883bd12.sql =====
CREATE INDEX IF NOT EXISTS idx_mody_messages_user_role ON public.mody_messages (user_id, role);
-- ===== drizzle/migrations/0017_community_votes_attachments.sql =====
CREATE TABLE public.community_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.community_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);
GRANT SELECT, INSERT, DELETE ON public.community_votes TO authenticated;
GRANT ALL ON public.community_votes TO service_role;
ALTER TABLE public.community_votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read own votes" ON public.community_votes FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Members add own votes" ON public.community_votes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Members remove own votes" ON public.community_votes FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.community_vote_counts()
RETURNS TABLE(post_id uuid, vote_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT post_id, count(*) FROM public.community_votes WHERE auth.uid() IS NOT NULL GROUP BY post_id
$$;
REVOKE EXECUTE ON FUNCTION public.community_vote_counts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_vote_counts() TO authenticated, service_role;

ALTER TABLE public.community_posts
  ADD COLUMN attachment_path TEXT,
  ADD COLUMN attachment_name TEXT,
  ADD COLUMN attachment_type TEXT,
  ADD COLUMN attachment_size BIGINT;

CREATE OR REPLACE FUNCTION public.validate_community_attachment()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.attachment_path IS NULL THEN
    NEW.attachment_name := NULL; NEW.attachment_type := NULL; NEW.attachment_size := NULL;
    RETURN NEW;
  END IF;
  IF split_part(NEW.attachment_path, '/', 1) <> NEW.user_id::text THEN
    RAISE EXCEPTION 'Attachment must belong to the post author';
  END IF;
  IF lower(substring(NEW.attachment_path from '\.([A-Za-z0-9]+)$')) NOT IN ('pdf','doc','docx','ppt','pptx','xls','xlsx','png','jpg','jpeg') THEN
    RAISE EXCEPTION 'Unsupported attachment type';
  END IF;
  IF NEW.attachment_size IS NOT NULL AND (NEW.attachment_size < 0 OR NEW.attachment_size > 10485760) THEN
    RAISE EXCEPTION 'Attachment too large';
  END IF;
  NEW.attachment_name := left(coalesce(NEW.attachment_name, 'file'), 255);
  NEW.attachment_type := lower(substring(NEW.attachment_path from '\.([A-Za-z0-9]+)$'));
  RETURN NEW;
END $$;
CREATE TRIGGER community_posts_validate_attachment BEFORE INSERT OR UPDATE ON public.community_posts
FOR EACH ROW EXECUTE FUNCTION public.validate_community_attachment();

CREATE POLICY "Community members upload own files" ON storage.objects FOR INSERT TO authenticated
WITH CHECK (
  bucket_id = 'community-files'
  AND (storage.foldername(name))[1] = auth.uid()::text
  AND lower(storage.extension(name)) IN ('pdf','doc','docx','ppt','pptx','xls','xlsx','png','jpg','jpeg')
);
CREATE POLICY "Community members read files" ON storage.objects FOR SELECT TO authenticated
USING (bucket_id = 'community-files');
CREATE POLICY "Community members delete own files" ON storage.objects FOR DELETE TO authenticated
USING (bucket_id = 'community-files' AND (storage.foldername(name))[1] = auth.uid()::text);
-- ===== drizzle/migrations/0018_community_polls.sql =====
CREATE TABLE public.community_polls (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL UNIQUE REFERENCES public.community_posts(id) ON DELETE CASCADE,
  question TEXT NOT NULL CHECK (char_length(question) BETWEEN 1 AND 500),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE TABLE public.community_poll_options (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id UUID NOT NULL REFERENCES public.community_polls(id) ON DELETE CASCADE,
  position SMALLINT NOT NULL,
  label TEXT NOT NULL CHECK (char_length(label) BETWEEN 1 AND 200),
  UNIQUE (poll_id, position),
  UNIQUE (id, poll_id)
);
CREATE TABLE public.community_poll_votes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  poll_id UUID NOT NULL REFERENCES public.community_polls(id) ON DELETE CASCADE,
  option_id UUID NOT NULL,
  user_id UUID NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (poll_id, user_id),
  FOREIGN KEY (option_id, poll_id) REFERENCES public.community_poll_options(id, poll_id) ON DELETE CASCADE
);
GRANT SELECT ON public.community_polls, public.community_poll_options TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.community_poll_votes TO authenticated;
GRANT ALL ON public.community_polls, public.community_poll_options, public.community_poll_votes TO service_role;
ALTER TABLE public.community_polls ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_poll_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.community_poll_votes ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Members read polls" ON public.community_polls FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "Members read poll options" ON public.community_poll_options FOR SELECT TO authenticated USING (auth.uid() IS NOT NULL);
CREATE POLICY "Members read own poll votes" ON public.community_poll_votes FOR SELECT TO authenticated USING (auth.uid() = user_id);
CREATE POLICY "Members cast own poll votes" ON public.community_poll_votes FOR INSERT TO authenticated WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Members change own poll votes" ON public.community_poll_votes FOR UPDATE TO authenticated USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Members remove own poll votes" ON public.community_poll_votes FOR DELETE TO authenticated USING (auth.uid() = user_id);

CREATE OR REPLACE FUNCTION public.create_community_poll(_post_id uuid, _question text, _options text[])
RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE _poll uuid; _i int; _n int;
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.community_posts WHERE id = _post_id AND user_id = auth.uid()) THEN
    RAISE EXCEPTION 'Not allowed';
  END IF;
  _n := coalesce(array_length(_options, 1), 0);
  IF _n < 2 OR _n > 6 THEN RAISE EXCEPTION 'A poll needs 2 to 6 choices'; END IF;
  INSERT INTO public.community_polls (post_id, question) VALUES (_post_id, btrim(_question)) RETURNING id INTO _poll;
  FOR _i IN 1.._n LOOP
    INSERT INTO public.community_poll_options (poll_id, position, label) VALUES (_poll, _i, btrim(_options[_i]));
  END LOOP;
  RETURN _poll;
END $$;
REVOKE EXECUTE ON FUNCTION public.create_community_poll(uuid, text, text[]) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.create_community_poll(uuid, text, text[]) TO authenticated;

CREATE OR REPLACE FUNCTION public.community_poll_counts()
RETURNS TABLE(option_id uuid, vote_count bigint)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT option_id, count(*) FROM public.community_poll_votes WHERE auth.uid() IS NOT NULL GROUP BY option_id
$$;
REVOKE EXECUTE ON FUNCTION public.community_poll_counts() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.community_poll_counts() TO authenticated, service_role;