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
_2026-12-14: push fixed. Cloud sessions now use the user's fork `juniormore/BOTSWANA-YSA` and can push.
Still open: b) cloud deploy, c) the two-account Cloudflare token on the Default environment._
a) User pushed the branch from WSL (2026-12-13). From the cloud session `git push` → 403: the Claude GitHub App is not installed for `allenmothibedi46-art/BOTSWANA-YSA`
   (collaborator access is not enough). Owner installs the app, or the user pushes from WSL.
b) ~~Deploy~~ Done 2026-12-13 from WSL: https://ysa-staff.jmoremong.workers.dev (checked: pages 200,
   CSP active, no console errors, /tags redirects to sign-in). Cloud deploy fails: `wrangler deploy` → 401 on the asset upload: the network proxy replaces the upload
   session's own token with the saved Cloudflare token. Deploy from WSL (`pnpm run deploy:staff`) instead.
c) The Cloudflare token saved on the Default cloud environment can reach BOTH accounts (the author's
   too): replace it with one scoped to the user's account only, or delete it if deploys move to WSL.

_Q-012 resolved as D-017 (flow, units, tag content, duplicates)._ Still open: the help line number
(user doesn't know; organisers type it on the tag page); who sorts the 24 "Check unit" tags.
d) Working away from the computer [agent proposal, 2026-12-13]: (1) repo owner installs the Claude GitHub
   App on the repo, or (2) the user forks the repo to their own GitHub account and installs the app
   there; then cloud sessions push directly. Deploy without a computer: Cloudflare Workers Builds from
   GitHub [assumption, not checked: config.js is git-ignored, so the build would need it another way].

### Q-013 · Pass + check-in pages (2026-12-14)
a) Approve applying `20261214090000_checkin_duplicate_guard.sql` to live? (D-018). Before applying:
   rerun the read-only duplicate count; the 6 known pairs would block volunteers until organisers clean up.
b) Real-phone test needed: camera on iPhone Safari (jsQR path) and Android Chrome; tested only in headless
   Chromium with a fake camera.
c) Search is not whitespace-tolerant: a name stored with a double space is not found by "first last"
   (searching one name works). Fix in `staff_find` later if it matters.
d) Participants get the pass link only once emails are built (plan item 5). Until then, the desk searches by name.

### Q-014 · Duplicates (2026-12-14, read-only check)
All 6 pairs have the same name, phone and email: the same person registered twice. In every pair BOTH records
have a payment proof and an endorsement. Open: did these people pay twice (refund?) or re-upload the same proof?
Proposal [agent]: keep the earliest record, move the other to a backup table (reversible), before tags print
and before pass emails go out. Needs user approval per pair.

### Q-015 · Staff accounts page
Build a way for organisers to add volunteers/organisers. Supabase's built-in email only sends to project team
members, so invites by email need custom SMTP [assumption, check docs]; alternative: organiser sets a temporary
password. User's own organiser account (Q-010d) still open.

### Q-016 · Pass email sender changes (user, 2026-12-14)
User will send from their OWN email: the conference Gmail owner can't produce an app password. Changes D-023.
Open: which address/provider? jmoremong@hotmail.com is Outlook.com: its SMTP uses port 587 (blocked in Supabase
Edge Functions) and Microsoft requires modern auth (OAuth) for third-party mail apps [assumption, medium:
check Microsoft's notice]. A Gmail address with an app password works with the function as built.
Also: no confirmation email was ever sent at registration (checked 2026-12-14), so this is people's first email.

### Q-017 · Verified attendees (user, 2026-12-14)
User has a new list of people confirmed to attend. Pass emails go ONLY to them. Organisers must be able to change
someone's verification status quickly (staff site). Open: list format and how to match it (registration number?
name? email?); do tags, check-in and room pairs also use only verified people?

### Q-018 · Room pairs (user, 2026-12-14)
No room data from the hotel. Pair people (male with male, female with female); print the pairs with a blank
room column so rooms are filled in by hand at the hotel. Data: gender filled for all 227 (126 F, 101 M).
Open: pairing rule (same unit? age? random? requests?), odd numbers (one room of 3 or a single?),
only verified people?, organisers able to swap pairs before printing?
