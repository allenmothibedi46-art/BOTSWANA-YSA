-- NOT YET APPLIED. Supabase advisor 0028/0029: the RLS helper for the event trigger is callable
-- over the API (/rest/v1/rpc/rls_auto_enable). The event trigger itself does not need these grants.
REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM anon, authenticated, public;
