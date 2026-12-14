-- DRAFT, not applied to live yet: needs the user's approval (CLAUDE.md §4).
-- Verified attendees (Q-017, D-025): only people on the organisers' confirmed list get a pass email,
-- a name tag, a room pair and check-in. Organisers switch it per person; it changes often.
ALTER TABLE public.registrations
  ADD COLUMN verified boolean NOT NULL DEFAULT false,
  ADD COLUMN verified_at timestamptz,
  ADD COLUMN verified_by uuid REFERENCES auth.users (id) ON DELETE SET NULL;

-- Organisers only. Returns the new value.
CREATE FUNCTION public.set_verified(registration_id uuid, value boolean) RETURNS boolean
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT private.is_organiser() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  UPDATE public.registrations
     SET verified = value, verified_at = now(), verified_by = auth.uid()
   WHERE id = registration_id;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'registration not found' USING ERRCODE = 'P0002';
  END IF;
  RETURN value;
END $$;

-- The check-in card shows whether someone is verified.
ALTER TYPE public.checkin_card ADD ATTRIBUTE verified boolean;

CREATE OR REPLACE FUNCTION private.card_of(r public.registrations) RETURNS public.checkin_card
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT ROW(r.id, r.registration_number, r.full_name, r.preferred_name, r.branch_ward, r.stake,
             r.phone, r.profile_photo_path, r.emergency_name, r.emergency_phone, r.relationship,
             r.allergy, r.diet, coalesce(r.checked_in, false), r.checked_in_at, r.verified)::public.checkin_card
$$;

-- Check-in only for verified people. The desk still finds everyone, so it can tell an unverified
-- person to see an organiser (who can verify them on the spot and then check them in).
CREATE OR REPLACE FUNCTION public.check_in(registration_id uuid)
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
  IF NOT was AND NOT r.verified THEN
    RAISE EXCEPTION 'not on the verified list' USING ERRCODE = 'P0001', HINT = 'not_verified';
  END IF;
  IF NOT was THEN
    UPDATE public.registrations
       SET checked_in = true, checked_in_at = now(), checked_in_by = auth.uid()
     WHERE id = registration_id
    RETURNING * INTO r;
  END IF;
  RETURN QUERY SELECT private.card_of(r), was;
END $$;

-- Counter: total = verified people.
CREATE OR REPLACE FUNCTION public.checkin_counts(OUT checked_in bigint, OUT total bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT private.is_staff() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  SELECT count(*) FILTER (WHERE r.checked_in), count(*) FILTER (WHERE r.verified)
    INTO checked_in, total
    FROM public.registrations r;
END $$;

REVOKE EXECUTE ON FUNCTION public.set_verified(uuid, boolean) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.set_verified(uuid, boolean) TO authenticated;
