-- Applied to the live project 2026-12-14 (user: "Yes, close the registration form"); live version 20261214174849.
-- Close public registration (user, 2026-12-14: "Yes, close the registration form").
-- The registration site stays online (it is on the author's Worker); only the database refuses.
--   1. Visitors (anon) and signed-in accounts can no longer insert registrations. A trigger gives the
--      form a readable message; the insert policy is dropped as well, so RLS refuses even without it.
--   2. Anonymous uploads to payment-proofs, bishop-endorsements and profile-photos are removed
--      (Q-002d). The form uploads files before saving, so a visitor sees the upload fail first.
-- Walk-ins: an organiser asks; the row is added with the database's own role (not anon), which this
-- does not block.
--
-- To reopen (as one approved change):
--   DROP TRIGGER registrations_closed ON public.registrations;
--   CREATE POLICY registrations_public_insert ON public.registrations FOR INSERT TO anon WITH CHECK (true);
--   plus one storage INSERT policy per bucket for anon.

CREATE FUNCTION private.registration_closed() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  IF current_user IN ('anon', 'authenticated') THEN
    RAISE EXCEPTION 'Registration for the YSA Conference 2026 is closed. Please contact the organisers.'
      USING ERRCODE = '42501';
  END IF;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION private.registration_closed() FROM public;
GRANT EXECUTE ON FUNCTION private.registration_closed() TO anon, authenticated;

CREATE TRIGGER registrations_closed BEFORE INSERT ON public.registrations
  FOR EACH ROW EXECUTE FUNCTION private.registration_closed();

DROP POLICY registrations_public_insert ON public.registrations;

DROP POLICY "Allow bishop endorsement uploads" ON storage.objects;
DROP POLICY "Allow payment proof uploads" ON storage.objects;
DROP POLICY "Allow payments-proofs upload w1pnpy_0" ON storage.objects;
DROP POLICY "Allow profile photo uploads" ON storage.objects;
DROP POLICY "Allow public profile photo uploads" ON storage.objects;
DROP POLICY "Public payment proof uploads" ON storage.objects;
DROP POLICY "Public profile photo uploads" ON storage.objects;
