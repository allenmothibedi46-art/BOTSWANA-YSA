-- DRAFT, not applied (stress test 2026-12-15). Needs the user's approval before it becomes a migration.
-- Check-in search (staff_find), two fixes:
--  1. Part of a YSA number finds the person: "A014" or "a014" finds YSA-2026-A014. Before, only the
--     full number matched, and "A014" fell through to the phone match on the digits "014", which can
--     list other people.
--  2. Names typed with one space find names stored with double spaces (and the other way round).
-- Same signature, so the existing grants stay. Phone and pass-token matches are unchanged.
CREATE OR REPLACE FUNCTION public.staff_find(q text) RETURNS SETOF public.checkin_card
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
DECLARE
  term text := regexp_replace(btrim(coalesce(q, '')), '\s+', ' ', 'g');
  -- % and _ typed by someone are plain characters, not wildcards
  pat text := '%' || replace(replace(replace(term, '\', '\\'), '%', '\%'), '_', '\_') || '%';
  looks_like_number boolean := term ~* '^(ysa-?)?(\d{4}-?)?[a-z]\d{2,}$';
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
       OR (term ~ '[A-Za-z]' AND r.registration_number ILIKE pat) -- digits alone stay a phone search
       OR regexp_replace(r.full_name, '\s+', ' ', 'g') ILIKE pat
       OR regexp_replace(coalesce(r.preferred_name, ''), '\s+', ' ', 'g') ILIKE pat
       OR (NOT looks_like_number
           AND regexp_replace(coalesce(r.phone, ''), '\D', '', 'g')
               LIKE '%' || nullif(regexp_replace(term, '\D', '', 'g'), '') || '%')
    ORDER BY r.full_name
    LIMIT 20;
END $$;
