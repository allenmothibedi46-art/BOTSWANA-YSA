-- APPLIED to live 2026-12-15 (user-approved).
-- Q-023 / D-034: a person whose email is changed gets their pass email again.
-- Before: "sent" stayed set after an email correction, so a bounced address that was fixed was never re-sent.
-- Now: when the email really changes (ignoring spaces and capitals), the person goes back to "waiting" and
-- the next "Send pass emails" picks them up. Works for every way of editing (staff site, Supabase dashboard).
-- The pass link itself (pass_token) does not change, so a link already sent keeps working.
CREATE FUNCTION private.resend_pass_after_email_change() RETURNS trigger
LANGUAGE plpgsql SET search_path = '' AS $$
BEGIN
  NEW.pass_emailed_at := NULL;
  NEW.pass_email_error := NULL;
  RETURN NEW;
END $$;
REVOKE EXECUTE ON FUNCTION private.resend_pass_after_email_change() FROM public, anon, authenticated;

CREATE TRIGGER registrations_resend_pass BEFORE UPDATE OF email ON public.registrations
  FOR EACH ROW
  WHEN (lower(btrim(coalesce(NEW.email, ''))) IS DISTINCT FROM lower(btrim(coalesce(OLD.email, ''))))
  EXECUTE FUNCTION private.resend_pass_after_email_change();
