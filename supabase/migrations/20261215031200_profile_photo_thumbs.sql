-- Small copies of profile photos (D-031, Q-021; user 2026-12-15: "we can resize images but keeping the
-- original ones as backup"). The name tags page makes them in the organiser's browser and stores them as
-- thumbs/<original name>.jpg in the same private bucket. Originals are never changed.
-- Organisers may only ADD files, only under thumbs/: no update or delete policy, so nobody can overwrite
-- or remove an original (or a copy) from the browser. Reading stays as before: staff only
-- (staff_read_profile_photos covers the whole bucket, thumbs/ included).
CREATE POLICY organiser_add_photo_thumbs ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'profile-photos' AND name LIKE 'thumbs/%' AND (SELECT private.is_organiser()));
