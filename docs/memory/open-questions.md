# Open questions

Resolve in order of ID unless the user chooses otherwise. Once resolved, move the answer to
`docs/decisions/DECISIONS.md`.

### Q-001 · Supabase access for the agent
The Supabase connector here only sees the user's personal org. Options: re-authorise the connector
including "YSA Conference Registration" (may need an org Owner/Admin to approve, [I don't know]), or
`pnpm exec supabase login` + `link` so the CLI can pull the schema into `supabase/migrations`.

### Q-002 · Is the data actually protected? (most important, before the event)
Check in the Supabase dashboard:
a) `registrations`: anonymous users can INSERT only, never SELECT/UPDATE/DELETE.
b) Organiser read access: limited to named organiser accounts, not "any authenticated user".
   Are public sign-ups disabled in Auth settings? If not, anyone can create an account and read everything.
c) Storage buckets (profile photos, endorsements, payment proofs) are private; anon can upload but not list/read.

### Q-003 · Which Cloudflare project serves the live site?
Need the Pages project name (and whether it's Pages or Workers static assets) before `pnpm deploy`.
Check the live site's files match `public/` (it came via WhatsApp, may differ).

_Q-004 resolved as D-003._

### Q-005 · Which registration flow is real: the web app or the Google Form?

### Q-006 · Registration numbers
Generated in the browser with `Math.random()` (6 digits). Is there a UNIQUE constraint on
`registration_number` in the database? Without one, duplicates are possible.

### Q-007 · Housekeeping for later
a) Pin the supabase-js CDN version (`@2` floats to any 2.x).
b) Mixed line endings (some files CRLF); normalize in a separate change.
c) Lint/format tooling (Node is now installed).
d) `admin.html` is ~2,200 lines with inline CSS/JS; split into `admin.js` / `admin.css`.
