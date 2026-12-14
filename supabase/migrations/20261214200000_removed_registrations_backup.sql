-- DRAFT, not applied to live yet: needs the user's approval (CLAUDE.md §4).
-- Backup table for registrations removed when duplicates are merged (Q-014). Rows are copied here
-- unchanged before they are deleted, so a merge can be undone. Private schema: not reachable through the
-- website API; no grants to anon/authenticated.
CREATE TABLE private.removed_registrations (LIKE public.registrations INCLUDING DEFAULTS);
ALTER TABLE private.removed_registrations
  ADD COLUMN removed_at timestamptz NOT NULL DEFAULT now(),
  ADD COLUMN merged_into uuid,
  ADD COLUMN reason text NOT NULL;
ALTER TABLE private.removed_registrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.removed_registrations FROM public, anon, authenticated;
