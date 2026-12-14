-- DRAFT, not applied to live yet: needs the user's approval (CLAUDE.md §4).
-- Staff accounts page (Q-015): organisers see who has access. Accounts are created by the Edge Function
-- create-staff (temporary password, user's choice 2026-12-14); roles still change only via set_staff_role.
CREATE FUNCTION public.staff_list()
RETURNS TABLE (email text, role text, added_at timestamptz, last_sign_in_at timestamptz)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = '' AS $$
BEGIN
  IF NOT private.is_organiser() THEN
    RAISE EXCEPTION 'not allowed' USING ERRCODE = '42501';
  END IF;
  RETURN QUERY
    SELECT u.email::text, s.role, s.created_at, u.last_sign_in_at
      FROM public.staff s JOIN auth.users u ON u.id = s.user_id
     ORDER BY s.role, u.email;
END $$;
REVOKE EXECUTE ON FUNCTION public.staff_list() FROM public, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.staff_list() TO authenticated;
