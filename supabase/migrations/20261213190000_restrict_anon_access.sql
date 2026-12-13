-- Restrict what anonymous visitors can do (Q-002). Safe to run more than once.
-- NOT YET APPLIED to the live project: needs the user's go-ahead.

-- 1. Anyone with the publishable key (it's on the public site and in the public GitHub repo)
--    can list and download every profile photo. Organisers keep their own read policy
--    ("Allow organisers to view profile photos yndkpx_0").
DROP POLICY IF EXISTS "Allow profile photo reads" ON storage.objects;

-- 2. Supabase advisor 0028/0029: the RLS helper for the event trigger is callable over the API.
--    The event trigger itself does not need these grants.
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM anon, authenticated, public;
