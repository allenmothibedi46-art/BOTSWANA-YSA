-- Storage buckets and policies on the live project (aqgwttwucetkpzceuitx), read 2026-12-13.
-- Snapshot for review only: not a migration.
-- Buckets (all private): profile-photos, payment-proofs, bishop-endorsements.

CREATE POLICY "Allow bishop endorsement uploads" ON storage.objects AS PERMISSIVE FOR INSERT TO anon WITH CHECK ((bucket_id = 'bishop-endorsements'::text));
CREATE POLICY "Allow payment proof uploads" ON storage.objects AS PERMISSIVE FOR INSERT TO anon WITH CHECK ((bucket_id = 'payment-proofs'::text));
CREATE POLICY "Allow payments-proofs upload w1pnpy_0" ON storage.objects AS PERMISSIVE FOR INSERT TO public WITH CHECK ((bucket_id = 'payment-proofs'::text));
CREATE POLICY "Allow profile photo uploads" ON storage.objects AS PERMISSIVE FOR INSERT TO anon WITH CHECK ((bucket_id = 'profile-photos'::text));
CREATE POLICY "Allow public profile photo uploads" ON storage.objects AS PERMISSIVE FOR INSERT TO anon WITH CHECK ((bucket_id = 'profile-photos'::text));
CREATE POLICY "Public payment proof uploads" ON storage.objects AS PERMISSIVE FOR INSERT TO anon WITH CHECK ((bucket_id = 'payment-proofs'::text));
CREATE POLICY "Public profile photo uploads" ON storage.objects AS PERMISSIVE FOR INSERT TO anon WITH CHECK ((bucket_id = 'profile-photos'::text));
CREATE POLICY "Allow organisers to view profile photos yndkpx_0" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated USING ((bucket_id = 'profile-photos'::text));
CREATE POLICY "Allow profile photo reads" ON storage.objects AS PERMISSIVE FOR SELECT TO anon USING ((bucket_id = 'profile-photos'::text));
