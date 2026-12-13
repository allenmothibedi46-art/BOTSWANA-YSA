-- Applied to the live project 2026-12-13 (approved by the user).
-- Anyone with the publishable key could list and download every profile photo.
-- Organisers keep their own read policy ("Allow organisers to view profile photos yndkpx_0").
DROP POLICY IF EXISTS "Allow profile photo reads" ON storage.objects;
