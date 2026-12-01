DROP POLICY IF EXISTS "Signed-in users read posted or own videos" ON storage.objects;
CREATE POLICY "Users read own video files" ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'videos' AND (storage.foldername(name))[1] = (SELECT auth.uid()::text));

DROP POLICY IF EXISTS "Community members read files" ON storage.objects;
CREATE POLICY "Users read own community files" ON storage.objects
FOR SELECT TO authenticated
USING (bucket_id = 'community-files' AND (storage.foldername(name))[1] = (SELECT auth.uid()::text));