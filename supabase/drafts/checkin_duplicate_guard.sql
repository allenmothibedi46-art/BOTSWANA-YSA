-- NOT USED: user chose to skip this (2026-12-14) and clean up duplicates instead. Kept for reference only;
-- move into supabase/migrations with a new timestamp if it is ever wanted. Original header:
-- DRAFT, not applied to live. Needs the user's approval (CLAUDE.md §4).
-- Enforces D-017 in the database instead of only in the page: when a registration looks like a
-- duplicate (another registration with the same name), a volunteer cannot check it in; an
-- organiser can. Adds checkin_duplicates() so the check-in page can show the other record(s).
--
-- "Same name" = full_name compared case-insensitively with spaces collapsed. [agent proposal]
-- Live, 2026-12-14 (read-only count): 12 of 227 rows match (the 6 pairs of Q-006c); all 12 also
-- share a phone number. Matching on phone alone would flag 26 rows (families sharing a phone),
-- so phone is not used.

CREATE FUNCTION private.name_key(full_name text) RETURNS text
LANGUAGE sql IMMUTABLE SET search_path = '' AS $$
  SELECT lower(regexp_replace(btrim(coalesce(full_name, '')), '\s+', ' ', 'g'))
$$;
REVOKE EXECUTE ON FUNCTION private.name_key(text) FROM public;
GRANT EXECUTE ON FUNCTION private.name_key(text) TO authenticated;

-- Other registrations with the same name as this one (staff only).
CREATE FUNCTION public.checkin_duplicates(registration_id uuid) RETURNS SETOF public.checkin_card
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT private.is_staff() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT (private.card_of(o)).* FROM public.registrations r
      JOIN public.registrations o
        ON o.id <> r.id AND private.name_key(o.full_name) = private.name_key(r.full_name)
     WHERE r.id = registration_id AND private.name_key(r.full_name) <> ''
     ORDER BY o.registration_number;
END $$;

-- Same as before, plus: volunteers cannot check in a possible duplicate.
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
  IF NOT was THEN
    IF NOT private.is_organiser() AND EXISTS (
      SELECT 1 FROM public.registrations o
       WHERE o.id <> r.id AND private.name_key(r.full_name) <> ''
         AND private.name_key(o.full_name) = private.name_key(r.full_name)
    ) THEN
      RAISE EXCEPTION 'possible duplicate: an organiser must check this person in'
        USING ERRCODE = '42501', HINT = 'possible_duplicate';
    END IF;
    UPDATE public.registrations
       SET checked_in = true, checked_in_at = now(), checked_in_by = auth.uid()
     WHERE id = registration_id
    RETURNING * INTO r;
  END IF;
  RETURN QUERY SELECT private.card_of(r), was;
END $$;

REVOKE EXECUTE ON FUNCTION public.checkin_duplicates(uuid) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.checkin_duplicates(uuid) TO authenticated;
