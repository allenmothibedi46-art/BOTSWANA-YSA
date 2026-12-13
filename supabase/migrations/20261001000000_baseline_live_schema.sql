-- BASELINE: the live schema as it stood before this repo managed migrations (read 2026-12-13,
-- see supabase/snapshots/). It lets `supabase start` / `db reset` build a local copy for testing.
-- It must NEVER run against the live project (everything here already exists there).
-- To keep the live migration history matching these files, mark it applied without running it:
--   pnpm exec supabase migration repair --status applied 20261001000000   (needs user approval)

-- Event-trigger helper that Supabase created on the live project (approximation for local use).
CREATE OR REPLACE FUNCTION public.rls_auto_enable() RETURNS event_trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog AS $$
DECLARE cmd record;
BEGIN
  FOR cmd IN SELECT * FROM pg_event_trigger_ddl_commands()
             WHERE command_tag = 'CREATE TABLE' AND schema_name = 'public' LOOP
    EXECUTE format('ALTER TABLE %s ENABLE ROW LEVEL SECURITY', cmd.object_identity);
  END LOOP;
END $$;
CREATE EVENT TRIGGER ensure_rls ON ddl_command_end EXECUTE FUNCTION public.rls_auto_enable();

CREATE TABLE public.registrations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  reg_number text,
  full_name text NOT NULL,
  preferred_name text,
  dob text,
  gender text,
  phone text,
  email text,
  town text,
  shirt_size text,
  ward text,
  stake text,
  calling text,
  ysa text,
  all_days text,
  dietary text,
  allergies text,
  emergency_name text,
  emergency_phone text,
  payment_ref text,
  photo_url text,
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  profile_photo_path text,
  bishop_endorsement text,
  payment_status text,
  endorsement_file_path text,
  proof_of_payment_path text,
  checked_in boolean DEFAULT false,
  checked_in_at timestamp with time zone,
  activities text[],
  allergy text,
  diet text,
  relationship text,
  payment_reference text,
  payment_proof_path text,
  shirt text,
  branch_ward text,
  bishop_endorsement_status text,
  bishop_endorsement_path text,
  registration_number text,
  CONSTRAINT registrations_pkey PRIMARY KEY (id),
  CONSTRAINT registrations_reg_number_key UNIQUE (reg_number)
);
ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY registrations_public_insert ON public.registrations
  AS PERMISSIVE FOR INSERT TO anon WITH CHECK (true);
CREATE POLICY "Enable read access for all users" ON public.registrations
  AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));

INSERT INTO storage.buckets (id, name, public) VALUES
  ('profile-photos', 'profile-photos', false),
  ('payment-proofs', 'payment-proofs', false),
  ('bishop-endorsements', 'bishop-endorsements', false)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Allow bishop endorsement uploads" ON storage.objects AS PERMISSIVE FOR INSERT TO anon WITH CHECK ((bucket_id = 'bishop-endorsements'::text));
CREATE POLICY "Allow payment proof uploads" ON storage.objects AS PERMISSIVE FOR INSERT TO anon WITH CHECK ((bucket_id = 'payment-proofs'::text));
CREATE POLICY "Allow payments-proofs upload w1pnpy_0" ON storage.objects AS PERMISSIVE FOR INSERT TO public WITH CHECK ((bucket_id = 'payment-proofs'::text));
CREATE POLICY "Allow profile photo uploads" ON storage.objects AS PERMISSIVE FOR INSERT TO anon WITH CHECK ((bucket_id = 'profile-photos'::text));
CREATE POLICY "Allow public profile photo uploads" ON storage.objects AS PERMISSIVE FOR INSERT TO anon WITH CHECK ((bucket_id = 'profile-photos'::text));
CREATE POLICY "Public payment proof uploads" ON storage.objects AS PERMISSIVE FOR INSERT TO anon WITH CHECK ((bucket_id = 'payment-proofs'::text));
CREATE POLICY "Public profile photo uploads" ON storage.objects AS PERMISSIVE FOR INSERT TO anon WITH CHECK ((bucket_id = 'profile-photos'::text));
CREATE POLICY "Allow organisers to view profile photos yndkpx_0" ON storage.objects AS PERMISSIVE FOR SELECT TO authenticated USING ((bucket_id = 'profile-photos'::text));
-- Present on the live project until migration 20261213155212 removed it.
CREATE POLICY "Allow profile photo reads" ON storage.objects AS PERMISSIVE FOR SELECT TO anon USING ((bucket_id = 'profile-photos'::text));
