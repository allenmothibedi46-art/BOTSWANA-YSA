-- Applied to the live project 2026-12-13 (approved by the user). Staff access, participant pass tokens and check-in (docs/plan/checkin-plan.md).
--
-- Who can do what after this migration:
--   anon (public)  : register (unchanged); read ONE pass by its secret token (get_pass).
--   volunteer      : search participants and check them in, through functions that return only
--                    check-in fields (no DOB, email, payment or endorsement data). No table access.
--   organiser      : everything a volunteer can, plus read the registrations table (admin page,
--                    tag printing), undo a check-in, manage staff roles, open uploaded documents.
--   any other signed-in account (not in public.staff): nothing. Replaces "any signed-in user can
--                    read every registration" (Q-002a).

-- ---------------------------------------------------------------------------------------------
-- Staff table and role helpers
-- ---------------------------------------------------------------------------------------------
CREATE TABLE public.staff (
  user_id    uuid PRIMARY KEY REFERENCES auth.users (id) ON DELETE CASCADE,
  role       text NOT NULL CHECK (role IN ('organiser', 'volunteer')),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by uuid REFERENCES auth.users (id) ON DELETE SET NULL
);
ALTER TABLE public.staff ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.staff FROM anon, authenticated;
GRANT SELECT ON public.staff TO authenticated;

-- Helpers live in a schema the Data API does not expose.
CREATE SCHEMA IF NOT EXISTS private;
GRANT USAGE ON SCHEMA private TO authenticated;

CREATE FUNCTION private.staff_role() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT s.role FROM public.staff s WHERE s.user_id = auth.uid()
$$;
CREATE FUNCTION private.is_staff() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT private.staff_role() IS NOT NULL
$$;
CREATE FUNCTION private.is_organiser() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT coalesce(private.staff_role() = 'organiser', false)
$$;
REVOKE EXECUTE ON FUNCTION private.staff_role(), private.is_staff(), private.is_organiser() FROM public;
GRANT EXECUTE ON FUNCTION private.staff_role(), private.is_staff(), private.is_organiser() TO authenticated;

-- Staff see their own row; organisers see all rows. Changes only through set_staff_role().
CREATE POLICY staff_read ON public.staff FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR (SELECT private.is_organiser()));

-- ---------------------------------------------------------------------------------------------
-- Registrations: new columns and read access
-- ---------------------------------------------------------------------------------------------
-- 128-bit random token per participant; the pass QR holds only this. Every existing row gets
-- its own value (the default is volatile, so it is evaluated per row).
ALTER TABLE public.registrations
  ADD COLUMN pass_token text NOT NULL DEFAULT encode(extensions.gen_random_bytes(16), 'hex'),
  ADD COLUMN checked_in_by uuid REFERENCES auth.users (id) ON DELETE SET NULL;
ALTER TABLE public.registrations ADD CONSTRAINT registrations_pass_token_key UNIQUE (pass_token);

DROP POLICY "Enable read access for all users" ON public.registrations;
CREATE POLICY registrations_organiser_read ON public.registrations FOR SELECT TO authenticated
  USING ((SELECT private.is_organiser()));
-- No UPDATE/DELETE policies: check-in goes through the functions below.

-- ---------------------------------------------------------------------------------------------
-- Check-in functions (staff only)
-- ---------------------------------------------------------------------------------------------
-- Fields a check-in volunteer needs (D-008): no DOB, email, payment or endorsement data.
CREATE TYPE public.checkin_card AS (
  id uuid,
  registration_number text,
  full_name text,
  preferred_name text,
  branch_ward text,
  stake text,
  phone text,
  profile_photo_path text,
  emergency_name text,
  emergency_phone text,
  relationship text,
  allergy text,
  diet text,
  checked_in boolean,
  checked_in_at timestamptz
);

CREATE FUNCTION private.card_of(r public.registrations) RETURNS public.checkin_card
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT ROW(r.id, r.registration_number, r.full_name, r.preferred_name, r.branch_ward, r.stake,
             r.phone, r.profile_photo_path, r.emergency_name, r.emergency_phone, r.relationship,
             r.allergy, r.diet, coalesce(r.checked_in, false), r.checked_in_at)::public.checkin_card
$$;

-- Find by pass token, registration number, name or phone. At most 20 results.
CREATE FUNCTION public.staff_find(q text) RETURNS SETOF public.checkin_card
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE term text := btrim(coalesce(q, ''));
BEGIN
  IF NOT private.is_staff() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF length(term) < 3 THEN
    RETURN;
  END IF;
  RETURN QUERY
    SELECT (private.card_of(r)).* FROM public.registrations r
    WHERE r.pass_token = lower(term)
       OR upper(r.registration_number) = upper(term)
       OR r.full_name ILIKE '%' || term || '%'
       OR r.preferred_name ILIKE '%' || term || '%'
       OR regexp_replace(coalesce(r.phone, ''), '\D', '', 'g')
          LIKE '%' || nullif(regexp_replace(term, '\D', '', 'g'), '') || '%'
    ORDER BY r.full_name
    LIMIT 20;
END $$;

-- Check a participant in once. Returns the card; if they were already checked in, the original
-- time is kept and already_checked_in = true so the page can warn.
CREATE FUNCTION public.check_in(registration_id uuid)
RETURNS TABLE (card public.checkin_card, already_checked_in boolean)
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE r public.registrations; was boolean;
BEGIN
  IF NOT private.is_staff() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  SELECT * INTO r FROM public.registrations WHERE id = registration_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'registration not found' USING ERRCODE = 'P0002';
  END IF;
  was := coalesce(r.checked_in, false);
  IF NOT was THEN
    UPDATE public.registrations
       SET checked_in = true, checked_in_at = now(), checked_in_by = auth.uid()
     WHERE id = registration_id
    RETURNING * INTO r;
  END IF;
  RETURN QUERY SELECT private.card_of(r), was;
END $$;

-- Organisers can reverse a mistaken check-in.
CREATE FUNCTION public.undo_check_in(registration_id uuid) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT private.is_organiser() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  UPDATE public.registrations
     SET checked_in = false, checked_in_at = NULL, checked_in_by = NULL
   WHERE id = registration_id;
END $$;

-- Live counter for the scanner page.
CREATE FUNCTION public.checkin_counts(OUT checked_in bigint, OUT total bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT private.is_staff() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  SELECT count(*) FILTER (WHERE r.checked_in), count(*) INTO checked_in, total
    FROM public.registrations r;
END $$;

-- ---------------------------------------------------------------------------------------------
-- Staff management (organisers). Accounts are invited first (Auth → Users → Invite, or later an
-- Edge Function); this gives an existing account a role, or removes it (new_role = NULL).
-- ---------------------------------------------------------------------------------------------
CREATE FUNCTION public.set_staff_role(user_email text, new_role text) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE uid uuid;
BEGIN
  IF NOT private.is_organiser() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  SELECT u.id INTO uid FROM auth.users u WHERE lower(u.email) = lower(btrim(user_email));
  IF uid IS NULL THEN
    RAISE EXCEPTION 'no account with that email: invite them first' USING ERRCODE = 'P0002';
  END IF;
  IF uid = auth.uid() THEN
    RAISE EXCEPTION 'you cannot change your own role' USING ERRCODE = '42501';
  END IF;
  IF new_role IS NULL THEN
    DELETE FROM public.staff WHERE user_id = uid;
  ELSE
    INSERT INTO public.staff (user_id, role, created_by) VALUES (uid, new_role, auth.uid())
    ON CONFLICT (user_id) DO UPDATE SET role = excluded.role;
  END IF;
END $$;

-- ---------------------------------------------------------------------------------------------
-- Participant pass (public, by secret token only)
-- ---------------------------------------------------------------------------------------------
CREATE FUNCTION public.get_pass(token text)
RETURNS TABLE (full_name text, preferred_name text, registration_number text,
               branch_ward text, stake text, checked_in boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = '' AS $$
  SELECT r.full_name, r.preferred_name, r.registration_number, r.branch_ward, r.stake,
         coalesce(r.checked_in, false)
    FROM public.registrations r
   WHERE token ~ '^[0-9a-f]{32}$' AND r.pass_token = token
$$;

-- Function grants: nothing is callable by default; grant each one explicitly.
REVOKE EXECUTE ON FUNCTION private.card_of(public.registrations), public.staff_find(text),
  public.check_in(uuid), public.undo_check_in(uuid), public.checkin_counts(),
  public.set_staff_role(text, text), public.get_pass(text) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_find(text),
  public.check_in(uuid), public.undo_check_in(uuid), public.checkin_counts(),
  public.set_staff_role(text, text) TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_pass(text) TO anon, authenticated;

-- ---------------------------------------------------------------------------------------------
-- Storage: who can open uploaded files
-- ---------------------------------------------------------------------------------------------
-- Profile photos: staff only (volunteers see the photo on the check-in card).
DROP POLICY "Allow organisers to view profile photos yndkpx_0" ON storage.objects;
CREATE POLICY staff_read_profile_photos ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'profile-photos' AND (SELECT private.is_staff()));
-- Payment proofs and bishop endorsements: organisers only (admin page links; Q-002c).
CREATE POLICY organiser_read_documents ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id IN ('payment-proofs', 'bishop-endorsements') AND (SELECT private.is_organiser()));
