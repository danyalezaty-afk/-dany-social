-- Remove redundant media policies while retaining the existing owner-folder
-- upload/update/delete policies and the authenticated owner read policy.
DROP POLICY IF EXISTS dany_media_insert_own ON storage.objects;
DROP POLICY IF EXISTS dany_media_update_own ON storage.objects;
DROP POLICY IF EXISTS dany_media_delete_own ON storage.objects;
