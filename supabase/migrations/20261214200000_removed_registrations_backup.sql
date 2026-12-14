-- DRAFT, not applied to live yet: needs the user's approval (CLAUDE.md §4).
-- Backup table for registrations removed when duplicates are merged (Q-014). Rows are copied here
-- unchanged before they are deleted, so a merge can be undone. Private schema: not reachable through the
-- website API; no grants to anon/authenticated.
-- The whole row is kept as JSON, so later column changes to registrations can't break the backup.
CREATE TABLE private.removed_registrations (
  id                  uuid PRIMARY KEY,
  registration_number text,
  removed_at          timestamptz NOT NULL DEFAULT now(),
  merged_into         uuid,
  reason              text NOT NULL,
  data                jsonb NOT NULL
);
ALTER TABLE private.removed_registrations ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON private.removed_registrations FROM public, anon, authenticated;
