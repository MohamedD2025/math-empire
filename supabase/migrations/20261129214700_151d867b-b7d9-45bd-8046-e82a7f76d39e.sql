DROP POLICY IF EXISTS "Signed-in read teacher questions" ON public.teacher_questions;
REVOKE SELECT ON TABLE public.teacher_questions FROM anon, authenticated;

DROP POLICY IF EXISTS "Avatars readable by signed-in users" ON storage.objects;
CREATE POLICY "Users read own avatar files" ON storage.objects
FOR SELECT TO authenticated
USING (
  bucket_id = 'avatars'
  AND (
    (storage.foldername(name))[1] = (SELECT auth.uid()::text)
    OR EXISTS (
      SELECT 1
      FROM public.profiles AS p
      WHERE p.avatar_path = objects.name
        AND p.user_id = (SELECT auth.uid())
    )
  )
);