CREATE POLICY "No direct browser access to teacher questions" ON public.teacher_questions
FOR SELECT TO anon, authenticated
USING (false);