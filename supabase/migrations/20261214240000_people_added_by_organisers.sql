-- DRAFT, not applied to live yet: needs the user's approval (CLAUDE.md §4).
-- People added by organisers (D-028): verified attendees who never registered (registration is closed), plus
-- corrections to anyone's details. Their details are captured when they arrive. Gender can be marked
-- "not confirmed": the room pairs page points those people out (user, 2026-12-14).
ALTER TABLE public.registrations
  ADD COLUMN gender_confirmed boolean NOT NULL DEFAULT true,
  ADD COLUMN source text NOT NULL DEFAULT 'form' CHECK (source IN ('form', 'organiser')),
  ADD COLUMN added_by uuid REFERENCES auth.users (id) ON DELETE SET NULL;

-- Applies the allowed fields present in `changes` (a key with null clears it). Raises on bad values.
CREATE FUNCTION private.apply_person_changes(person uuid, changes jsonb) RETURNS void
LANGUAGE plpgsql VOLATILE SET search_path = '' AS $$
DECLARE
  allowed text[] := ARRAY['full_name','preferred_name','gender','gender_confirmed','stake','branch_ward','phone',
                          'email','emergency_name','emergency_phone','relationship','allergy','diet'];
  k text; old_gender text; new_gender text;
BEGIN
  IF jsonb_typeof(changes) <> 'object' THEN
    RAISE EXCEPTION 'changes must be an object' USING ERRCODE = '22023';
  END IF;
  FOR k IN SELECT jsonb_object_keys(changes) LOOP
    IF NOT k = ANY (allowed) THEN
      RAISE EXCEPTION 'field % cannot be changed here', k USING ERRCODE = '22023';
    END IF;
    IF k <> 'gender_confirmed' AND jsonb_typeof(changes -> k) NOT IN ('string', 'null') THEN
      RAISE EXCEPTION 'field % must be text', k USING ERRCODE = '22023';
    END IF;
  END LOOP;
  IF changes ? 'full_name' AND btrim(coalesce(changes ->> 'full_name', '')) = '' THEN
    RAISE EXCEPTION 'a name is required' USING ERRCODE = '22023';
  END IF;
  IF changes ? 'gender' AND changes ->> 'gender' IS NOT NULL AND changes ->> 'gender' NOT IN ('Female', 'Male') THEN
    RAISE EXCEPTION 'gender must be Female, Male or empty' USING ERRCODE = '22023';
  END IF;
  IF changes ? 'gender_confirmed' AND jsonb_typeof(changes -> 'gender_confirmed') <> 'boolean' THEN
    RAISE EXCEPTION 'gender_confirmed must be true or false' USING ERRCODE = '22023';
  END IF;

  SELECT r.gender INTO old_gender FROM public.registrations r WHERE r.id = person FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'registration not found' USING ERRCODE = 'P0002';
  END IF;
  -- text fields: trimmed, empty -> null
  UPDATE public.registrations r SET
    full_name       = CASE WHEN changes ? 'full_name'       THEN btrim(changes ->> 'full_name') ELSE r.full_name END,
    preferred_name  = CASE WHEN changes ? 'preferred_name'  THEN nullif(btrim(changes ->> 'preferred_name'), '') ELSE r.preferred_name END,
    gender          = CASE WHEN changes ? 'gender'          THEN changes ->> 'gender' ELSE r.gender END,
    gender_confirmed = CASE WHEN changes ? 'gender_confirmed' THEN (changes ->> 'gender_confirmed')::boolean ELSE r.gender_confirmed END,
    stake           = CASE WHEN changes ? 'stake'           THEN nullif(btrim(changes ->> 'stake'), '') ELSE r.stake END,
    branch_ward     = CASE WHEN changes ? 'branch_ward'     THEN nullif(btrim(changes ->> 'branch_ward'), '') ELSE r.branch_ward END,
    phone           = CASE WHEN changes ? 'phone'           THEN nullif(btrim(changes ->> 'phone'), '') ELSE r.phone END,
    email           = CASE WHEN changes ? 'email'           THEN nullif(btrim(changes ->> 'email'), '') ELSE r.email END,
    emergency_name  = CASE WHEN changes ? 'emergency_name'  THEN nullif(btrim(changes ->> 'emergency_name'), '') ELSE r.emergency_name END,
    emergency_phone = CASE WHEN changes ? 'emergency_phone' THEN nullif(btrim(changes ->> 'emergency_phone'), '') ELSE r.emergency_phone END,
    relationship    = CASE WHEN changes ? 'relationship'    THEN nullif(btrim(changes ->> 'relationship'), '') ELSE r.relationship END,
    allergy         = CASE WHEN changes ? 'allergy'         THEN nullif(btrim(changes ->> 'allergy'), '') ELSE r.allergy END,
    diet            = CASE WHEN changes ? 'diet'            THEN nullif(btrim(changes ->> 'diet'), '') ELSE r.diet END
  WHERE r.id = person
  RETURNING r.gender INTO new_gender;
  -- A new gender means a new room: they leave their pair and an organiser places them again.
  IF new_gender IS DISTINCT FROM old_gender THEN
    DELETE FROM public.room_members WHERE registration_id = person;
  END IF;
END $$;
REVOKE EXECUTE ON FUNCTION private.apply_person_changes(uuid, jsonb) FROM public, anon, authenticated;

-- Organisers: correct someone's details.
CREATE FUNCTION public.update_person(registration_id uuid, changes jsonb) RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT private.is_organiser() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  PERFORM private.apply_person_changes(registration_id, changes);
END $$;

-- Organisers: add a verified attendee who did not register. Gets a number YSA-2026-A001, A002, ...
-- (A = added by organisers). Returns the new id.
CREATE FUNCTION public.add_person(details jsonb) RETURNS uuid
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
DECLARE new_id uuid; n int;
BEGIN
  IF NOT private.is_organiser() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  IF btrim(coalesce(details ->> 'full_name', '')) = '' THEN
    RAISE EXCEPTION 'a name is required' USING ERRCODE = '22023';
  END IF;
  PERFORM pg_advisory_xact_lock(hashtext('public.add_person'));
  SELECT coalesce(max(substring(r.registration_number FROM '^YSA-2026-A(\d+)$')::int), 0) + 1 INTO n
    FROM public.registrations r;
  INSERT INTO public.registrations (full_name, registration_number, verified, verified_at, verified_by,
                                    source, added_by, gender_confirmed)
    VALUES (btrim(details ->> 'full_name'), 'YSA-2026-A' || lpad(n::text, 3, '0'), true, now(), auth.uid(),
            'organiser', auth.uid(), false)
    RETURNING id INTO new_id;
  PERFORM private.apply_person_changes(new_id, details);
  RETURN new_id;
END $$;

-- The check-in card says when details still need capturing (organisers can then edit).
ALTER TYPE public.checkin_card ADD ATTRIBUTE needs_details boolean;
CREATE OR REPLACE FUNCTION private.card_of(r public.registrations) RETURNS public.checkin_card
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT ROW(r.id, r.registration_number, r.full_name, r.preferred_name, r.branch_ward, r.stake,
             r.phone, r.profile_photo_path, r.emergency_name, r.emergency_phone, r.relationship,
             r.allergy, r.diet, coalesce(r.checked_in, false), r.checked_in_at, r.verified,
             (NOT r.gender_confirmed OR r.gender IS NULL
              OR (r.source = 'organiser' AND (r.phone IS NULL OR r.emergency_phone IS NULL))))::public.checkin_card
$$;

REVOKE EXECUTE ON FUNCTION public.update_person(uuid, jsonb), public.add_person(jsonb) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.update_person(uuid, jsonb), public.add_person(jsonb) TO authenticated;
