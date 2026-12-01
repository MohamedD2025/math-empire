DROP POLICY IF EXISTS "Group chat files readable by signed-in" ON storage.objects;
CREATE POLICY "Group chat files readable by owner"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (
    bucket_id = 'group-chat-files'
    AND (storage.foldername(name))[1] = (SELECT auth.uid()::text)
  );