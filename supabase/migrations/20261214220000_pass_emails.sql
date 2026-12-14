-- DRAFT, not applied to live yet: needs the user's approval (CLAUDE.md §4).
-- Pass emails (plan item 5, D-023): track who was sent their pass link so a re-run never sends twice.
-- Written only by the Edge Function send-passes (service role). Organisers see counts.
-- Only verified attendees are emailed (D-025); counts are among verified people.
ALTER TABLE public.registrations
  ADD COLUMN pass_emailed_at timestamptz,
  ADD COLUMN pass_email_error text;

CREATE FUNCTION public.pass_email_counts(
  OUT with_email bigint, OUT sent bigint, OUT failed bigint, OUT not_sent bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT private.is_organiser() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  SELECT count(*) FILTER (WHERE r.email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'),
         count(*) FILTER (WHERE r.pass_emailed_at IS NOT NULL),
         count(*) FILTER (WHERE r.pass_emailed_at IS NULL AND r.pass_email_error IS NOT NULL),
         count(*) FILTER (WHERE r.pass_emailed_at IS NULL AND r.email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$')
    INTO with_email, sent, failed, not_sent
    FROM public.registrations r
   WHERE r.verified;
END $$;
REVOKE EXECUTE ON FUNCTION public.pass_email_counts() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pass_email_counts() TO authenticated;

-- Claim the next batch atomically (no two runs can pick the same people). Server side (service role) only.
CREATE FUNCTION public.claim_pass_emails(batch int)
RETURNS TABLE (id uuid, full_name text, preferred_name text, email text, registration_number text, pass_token text)
LANGUAGE sql VOLATILE SET search_path = '' AS $$
  UPDATE public.registrations r SET pass_emailed_at = now(), pass_email_error = NULL
   WHERE r.id IN (
     SELECT x.id FROM public.registrations x
      WHERE x.verified AND x.pass_emailed_at IS NULL AND x.email ~* '^[^\s@]+@[^\s@]+\.[^\s@]+$'
      ORDER BY x.created_at LIMIT least(greatest(batch, 1), 25)
      FOR UPDATE SKIP LOCKED)
  RETURNING r.id, r.full_name, r.preferred_name, btrim(r.email), r.registration_number, r.pass_token
$$;
REVOKE EXECUTE ON FUNCTION public.claim_pass_emails(int) FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.claim_pass_emails(int) TO service_role;
