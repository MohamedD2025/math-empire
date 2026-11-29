-- Snapshot of live access rules (row-level security), exported 2026-10-02.
-- Reference only: supabase/migrations recreates these.

CREATE POLICY "Members add own helpful" ON public.community_helpful AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Members read own helpful" ON public.community_helpful AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Members remove own helpful" ON public.community_helpful AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Members create own posts" ON public.community_posts AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Members delete own posts" ON public.community_posts AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Members edit own posts" ON public.community_posts AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Members read posts" ON public.community_posts AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY "Members cannot create AI replies" ON public.community_replies AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((is_ai = false));
CREATE POLICY "Members cannot mark replies as AI" ON public.community_replies AS RESTRICTIVE FOR UPDATE TO authenticated USING ((is_ai = false)) WITH CHECK ((is_ai = false));
CREATE POLICY "Members cannot set AI reply link" ON public.community_replies AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK ((responds_to_reply_id IS NULL));
CREATE POLICY "Members create own replies" ON public.community_replies AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Members delete own replies" ON public.community_replies AS PERMISSIVE FOR DELETE TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Members edit own replies" ON public.community_replies AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Members read replies" ON public.community_replies AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));
CREATE POLICY "Members file reports" ON public.community_reports AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Members see own reports" ON public.community_reports AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Users insert own continuations" ON public.consultation_continuations AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((auth.uid() = user_id) AND (EXISTS ( SELECT 1
   FROM consultations k
  WHERE ((k.id = consultation_continuations.consultation_id) AND (k.user_id = auth.uid()))))));
CREATE POLICY "Users view own continuations" ON public.consultation_continuations AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Users insert own consultations" ON public.consultations AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Users view own consultations" ON public.consultations AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Users submit own feedback" ON public.feedback AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK ((auth.uid() = user_id));
CREATE POLICY "Users view own feedback" ON public.feedback AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Users create own mody conversations" ON public.mody_conversations AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((auth.uid() = user_id) AND ((consultation_id IS NULL) OR (EXISTS ( SELECT 1
   FROM consultations k
  WHERE ((k.id = mody_conversations.consultation_id) AND (k.user_id = auth.uid())))))));
CREATE POLICY "Users read own mody conversations" ON public.mody_conversations AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));
CREATE POLICY "Users update own mody conversations" ON public.mody_conversations AS PERMISSIVE FOR UPDATE TO authenticated USING ((auth.uid() = user_id)) WITH CHECK (((auth.uid() = user_id) AND ((consultation_id IS NULL) OR (EXISTS ( SELECT 1
   FROM consultations k
  WHERE ((k.id = mody_conversations.consultation_id) AND (k.user_id = auth.uid())))))));
CREATE POLICY "Users add messages to own conversations" ON public.mody_messages AS PERMISSIVE FOR INSERT TO authenticated WITH CHECK (((auth.uid() = user_id) AND (EXISTS ( SELECT 1
   FROM mody_conversations c
  WHERE ((c.id = mody_messages.conversation_id) AND (c.user_id = auth.uid()))))));
CREATE POLICY "Users read own mody messages" ON public.mody_messages AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() = user_id));
