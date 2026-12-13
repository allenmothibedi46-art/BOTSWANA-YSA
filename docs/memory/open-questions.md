# Open questions

Resolve in order of ID unless the user chooses otherwise. Once resolved, move the answer to
`docs/decisions/DECISIONS.md`.

_Q-001 resolved: the user is logged in to the Supabase CLI and the repo is linked (D-005). The Supabase
connector here still only sees the user's personal org; the user is getting org admin access._

### Q-002 · Data protection: findings 2026-12-13 (read-only checks)
a) **CRITICAL: public sign-ups are ON** (`/auth/v1/settings` → `disable_signup: false`), and the read
   policy on `registrations` is "any signed-in user". Anyone can sign up, confirm an email, and read all
   223 registrations. Still ON after the user got admin access (checked 2026-12-13). Only 3 accounts exist (all created 2026-10-06/07), so no sign of misuse.
   Fix: org admin turns off "Allow new users to sign up" (Authentication → Sign In / Providers).
   Longer term: an organiser allowlist in RLS (decide with check-in roles).
b) ~~Anon can list and download all profile photos~~ Fixed 2026-12-13 (migration 20261213155212,
   verified: anonymous list returns nothing).
c) No organiser SELECT policy on `payment-proofs` / `bishop-endorsements` buckets: the admin page's
   document links probably fail. [assumption, not tested in the browser]
d) Anon can still INSERT registrations and upload files (7 overlapping policies). Registration is
   closed: should these be removed?
e) Minor: `rls_auto_enable()` callable over the API (drafted:
   `20261213190000_revoke_rls_auto_enable_execute.sql`, not applied); leaked-password protection off.

### Q-003 · Which Cloudflare project serves the live site?
Need the Pages project name (and whether it's Pages or Workers static assets) before `pnpm deploy`.
Check the live site's files match `public/` (it came via WhatsApp, may differ).

_Q-004 resolved as D-003._

### Q-005 · Which registration flow is real: the web app or the Google Form?

### Q-006 · Data quality (2026-12-13)
a) UNIQUE constraint is on the unused `reg_number`, not `registration_number` (all 223 currently distinct).
b) 8 unused duplicate columns (see `supabase/snapshots/public-schema.sql`).
c) 6 name+phone pairs appear more than once: probable double registrations, check before check-in.
d) No UPDATE policy on `registrations`: check-in needs one.

### Q-007 · Housekeeping for later
a) Pin the supabase-js CDN version (`@2` floats to any 2.x).
b) Mixed line endings (some files CRLF); normalize in a separate change.
c) Lint/format tooling (Node is now installed).
d) `admin.html` is ~2,200 lines with inline CSS/JS; split into `admin.js` / `admin.css`.
