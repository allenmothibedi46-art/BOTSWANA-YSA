# Open questions

Resolve in order of ID unless the user chooses otherwise. Once resolved, move the answer to
`docs/decisions/DECISIONS.md`.

_Q-001 resolved: the user is logged in to the Supabase CLI and the repo is linked (D-005). The Supabase
connector here still only sees the user's personal org; the user is getting org admin access._

### Q-002 · Data protection: findings 2026-12-13 (read-only checks)
a) ~~Public sign-ups ON, so anyone could sign up and read all 223 registrations.~~ Fixed 2026-12-13:
   sign-ups disabled (user-approved, verified: signup returns `signup_disabled`). Only 3 accounts ever
   existed (2026-10-06/07). Still open: replace "any signed-in user can read" with an organiser /
   volunteer allowlist when designing check-in roles. Add new organisers by invite (Auth → Users).
b) ~~Anon can list and download all profile photos~~ Fixed 2026-12-13 (migration 20261213155212,
   verified: anonymous list returns nothing).
c) No organiser SELECT policy on `payment-proofs` / `bishop-endorsements` buckets: the admin page's
   document links probably fail. [assumption, not tested in the browser]
d) Anon can still INSERT registrations and upload files (7 overlapping policies). Registration is
   closed: should these be removed?
e) Minor: `rls_auto_enable()` callable over the API (drafted:
   `20261213190000_revoke_rls_auto_enable_execute.sql`, not applied); leaked-password protection off.

### Q-003 · The live site on Cloudflare (partly answered 2026-12-13)
Found via the Cloudflare connector: a **Worker** (not Pages) named `ysaconference` in the original
author's account (Allenmothibedi46's), created 2026-10-07, **last modified 2026-10-13**. Code request
returned empty → [assumption] static assets only, no Worker code. Still to settle:
a) Its URL / custom domain, and whether its files match `public/` (last deploy predates the WhatsApp copy).
b) Deploys: a Worker with static assets uses `wrangler deploy` + a `wrangler.jsonc`, not
   `wrangler pages deploy` (current `pnpm deploy` script). Fix before the first deploy.
c) Deploy into the author's account, or a new one under the user's account?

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
