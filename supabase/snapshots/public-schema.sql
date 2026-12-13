-- Live schema of project aqgwttwucetkpzceuitx (YSA CONFERENFERENCE), read 2026-12-13
-- with read-only catalog queries (pg_dump via the pooler failed: EAUTHQUERY).
-- Snapshot for review only: NOT a migration. Future changes go in supabase/migrations.
--
-- Column usage (2026-12-13, 223 rows): the registration page writes the "current" columns.
-- Columns marked [unused] are empty in every row (left over from earlier form versions).

CREATE TABLE public.registrations (
  id uuid NOT NULL DEFAULT gen_random_uuid(),
  reg_number text,                    -- [unused] (has the UNIQUE constraint!)
  full_name text NOT NULL,
  preferred_name text,
  dob text,
  gender text,
  phone text,
  email text,
  town text,
  shirt_size text,                    -- [unused] → shirt
  ward text,                          -- [unused] → branch_ward
  stake text,
  calling text,
  ysa text,
  all_days text,
  dietary text,
  allergies text,
  emergency_name text,
  emergency_phone text,
  payment_ref text,
  photo_url text,                     -- [unused] → profile_photo_path
  created_at timestamp with time zone NOT NULL DEFAULT timezone('utc'::text, now()),
  profile_photo_path text,
  bishop_endorsement text,
  payment_status text,
  endorsement_file_path text,         -- [unused] → bishop_endorsement_path
  proof_of_payment_path text,         -- [unused] → payment_proof_path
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
  registration_number text,           -- current; NOT unique-constrained
  CONSTRAINT registrations_pkey PRIMARY KEY (id),
  CONSTRAINT registrations_reg_number_key UNIQUE (reg_number)
);

ALTER TABLE public.registrations ENABLE ROW LEVEL SECURITY;

CREATE POLICY registrations_public_insert ON public.registrations
  AS PERMISSIVE FOR INSERT TO anon WITH CHECK (true);
-- Any signed-in user can read every row. Public sign-ups were ENABLED on 2026-12-13 (see Q-002).
CREATE POLICY "Enable read access for all users" ON public.registrations
  AS PERMISSIVE FOR SELECT TO authenticated USING ((auth.uid() IS NOT NULL));
-- No UPDATE or DELETE policies.

-- Event trigger "ensure_rls" (ddl_command_end) calls public.rls_auto_enable(), which enables RLS
-- on every new table created in schema public. (Supabase-provided helper.)
