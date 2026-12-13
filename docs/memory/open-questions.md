# Open questions

Resolve in order of ID unless the user chooses otherwise. Once resolved, move the answer to
`docs/decisions/DECISIONS.md`.

### Q-001 · Access to the Supabase project and the GitHub repo
Who owns Supabase project `aqgwttwucetkpzceuitx`? We need access to export the schema and RLS into
the repo (`supabase/migrations`), otherwise nobody can review or rebuild the database.

### Q-002 · Is the data actually protected? (most important, before the event)
Check in the Supabase dashboard:
a) `registrations`: anonymous users can INSERT only, never SELECT/UPDATE/DELETE.
b) Organiser read access: limited to named organiser accounts, not "any authenticated user".
   Are public sign-ups disabled in Auth settings? If not, anyone can create an account and read everything.
c) Storage buckets (profile photos, endorsements, payment proofs) are private; anon can upload but not list/read.

### Q-003 · Where is the site hosted and how does `config.js` get there?
`config.js` is now git-ignored. If a host deploys straight from GitHub, it must get `config.js`
another way (upload it, or a build step). Until settled, don't merge to `main` if that would redeploy.

### Q-004 · Stack: stay static, or move to the permit-tracker stack (Next.js, pnpm, Vercel)?
User's view first. [agent proposal, confidence medium] Stay static until after the conference
(2026-12-21), then decide based on what features you want.

### Q-005 · Which registration flow is real: the web app or the Google Form?

### Q-006 · Registration numbers
Generated in the browser with `Math.random()` (6 digits). Is there a UNIQUE constraint on
`registration_number` in the database? Without one, duplicates are possible.

### Q-007 · Housekeeping for later
a) Pin the supabase-js CDN version (`@2` floats to any 2.x).
b) Mixed line endings (some files CRLF); normalize in a separate change.
c) Lint/format tooling once Node is installed (not installed on the user's machine).
d) `admin.html` is ~2,200 lines with inline CSS/JS; split into `admin.js` / `admin.css`.
