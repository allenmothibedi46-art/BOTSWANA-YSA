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

_Q-003 resolved as D-007 (live site = Worker `ysaconference`; repo reset to the live files)._
Still open: deploy into the author's Cloudflare account (current `wrangler.jsonc`) or the user's own?

_Q-004 resolved as D-003._

### Q-005 · Which registration flow is real: the web app or the Google Form?

### Q-006 · Data quality (2026-12-13)
a) UNIQUE constraint is on the unused `reg_number`, not `registration_number` (all 223 currently distinct).
b) 8 unused duplicate columns (see `supabase/snapshots/public-schema.sql`).
c) 6 name+phone pairs appear more than once: probable double registrations, check before check-in.
d) No UPDATE policy on `registrations`: check-in needs one.

### Q-009 · Check-in details still open (2026-12-13)
a) Tag size and how many per A4 sheet (e.g. 4 × A6, or 8 × 90×55 mm)? Sort order (surname, or by stake)?
   User (2026-12-13): may not manage a Canva design; asked the agent to design the tag from an example
   they liked. The attachment did not reach the session: user to re-send.
b) Close the registration form? User (2026-12-13): it can probably close on Mon 14 Dec, but they don't
   know whether it was left open deliberately: confirm with the organisers/author before closing.
c) ~~Duplicates~~ User (2026-12-13): clean up once the system is ready to use (after the staff app).
d) Who are the check-in volunteers (how many accounts to invite)? User doesn't know yet: build so an
   organiser can invite volunteers themselves, no fixed number.

### Q-008 · The existing check-in page (`public/checkin.html`, from the live site) doesn't work yet
a) No sign-in: it uses the anonymous key, which can't read or update registrations (good: no leak).
b) Looks up the unused `reg_number` column; all 225 numbers are in `registration_number`.
c) QR regex `/REGISTRATION:\s*(YSA-[A-Z0-9]+)/` stops at the second hyphen: reads `YSA-2026`, not
   `YSA-2026-123456`.
d) No UPDATE policy exists for `checked_in` / `checked_in_at`.
e) Badge QR codes contain name, ward, stake (and phone on the success-page QR) in plain text.
f) The form still accepts registrations: close it, or keep it open for late/walk-in registration?
Use as a starting point when the user explains their check-in ideas.

### Q-007 · Housekeeping for later
a) Pin the supabase-js CDN version (`@2` floats to any 2.x).
b) Mixed line endings (some files CRLF); normalize in a separate change.
c) Lint/format tooling (Node is now installed).
d) `admin.html` is ~2,200 lines with inline CSS/JS; split into `admin.js` / `admin.css`.

### Q-010 · Staff access on live (applied 2026-12-13, D-016)
a) User (2026-12-13): all 3 existing accounts are organisers (one is last year's conference email);
   also add an organiser account for the user. Volunteers may see phone numbers (user).
b) User (2026-12-13): yes, record baseline 20261001000000 as applied on live.
d) Applied. Still to do: the user invites their own account (Auth → Users → Invite) and tells the
   agent the email, then it gets the organiser role.
e) Tag size 100 × 140 mm fits A6 badge holders? Unknown: what holders/lanyards do the organisers have?
c) The existing `/checkin` page on the author's Worker uses anon access; it already doesn't work (Q-008)
   and stays that way.

### Q-011 · Deploy and GitHub blocked from the cloud session (2026-12-13)
a) User pushed the branch from WSL (2026-12-13). From the cloud session `git push` → 403: the Claude GitHub App is not installed for `allenmothibedi46-art/BOTSWANA-YSA`
   (collaborator access is not enough). Owner installs the app, or the user pushes from WSL.
b) ~~Deploy~~ Done 2026-12-13 from WSL: https://ysa-staff.jmoremong.workers.dev (checked: pages 200,
   CSP active, no console errors, /tags redirects to sign-in). Cloud deploy fails: `wrangler deploy` → 401 on the asset upload: the network proxy replaces the upload
   session's own token with the saved Cloudflare token. Deploy from WSL (`pnpm run deploy:staff`) instead.
c) The Cloudflare token saved on the Default cloud environment can reach BOTH accounts (the author's
   too): replace it with one scoped to the user's account only, or delete it if deploys move to WSL.

### Q-012 · Check-in desk details (2026-12-13)
User: flow = pass QR or name/phone search → check in → hand over the pre-printed tag. One queue,
probably 2+ desks, tags likely kept by unit. Name + phone search (both).
a) `stake` is free text: 51 spellings for ~5 units (Gaborone Stake ~95, Kanye District ~52,
   Francistown District ~37, Botswana/Namibia Mission ~22, others ~8, unknown "District"/"Stake"/
   "Southern" ~14). Need the official unit list from the organisers before mapping. [agent: don't guess]
b) [agent proposal] Remove the QR from the tag: once rooms are on the pass page, a QR on a worn tag
   would expose room numbers. Replace with unit (large) + help line/venue. User to choose.
c) Duplicates: user said "no duplicates allowed", then "not sure". [agent proposal] volunteer sees
   "possible duplicate, call an organiser"; only organisers can check that person in. Confirm.
