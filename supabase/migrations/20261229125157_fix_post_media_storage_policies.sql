-- Ensure authenticated users can manage only their own profile and post media.
-- The folder layout used by the client is <auth.uid()>/<unique-file-name>.
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'dany_media_insert_own'
  ) THEN
    CREATE POLICY dany_media_insert_own
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (
        bucket_id IN ('posts-media', 'avatars')
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'dany_media_select_own'
  ) THEN
    CREATE POLICY dany_media_select_own
      ON storage.objects FOR SELECT TO authenticated
      USING (
        bucket_id IN ('posts-media', 'avatars')
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'dany_media_update_own'
  ) THEN
    CREATE POLICY dany_media_update_own
      ON storage.objects FOR UPDATE TO authenticated
      USING (
        bucket_id IN ('posts-media', 'avatars')
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
      )
      WITH CHECK (
        bucket_id IN ('posts-media', 'avatars')
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'dany_media_delete_own'
  ) THEN
    CREATE POLICY dany_media_delete_own
      ON storage.objects FOR DELETE TO authenticated
      USING (
        bucket_id IN ('posts-media', 'avatars')
        AND (storage.foldername(name))[1] = (SELECT auth.uid())::text
      );
  END IF;
END
$$;

-- The client supports WebM video uploads; keep the bucket allow-list in sync.
UPDATE storage.buckets
SET allowed_mime_types = ARRAY(
  SELECT DISTINCT mime
  FROM unnest(
    COALESCE(allowed_mime_types, ARRAY[]::text[]) || ARRAY['video/webm']::text[]
  ) AS mime
)
WHERE id = 'posts-media';
