# Open questions

Resolve in order of ID unless the user chooses otherwise. Once resolved, move the answer to
`docs/decisions/DECISIONS.md`.

_Cleaned up 2026-12-14 (night). Resolved earlier and recorded elsewhere: Q-001 (D-005), Q-002a/b/d (D-006,
migration 20261213155212, D-021), Q-003 (D-007), Q-004 (D-003), Q-008 (replaced by the staff app, D-012/D-018),
Q-009a/c (D-014, D-017, D-020, D-024), Q-009b (D-021: registration closed), Q-011a push (fork works),
Q-011b deploy (from WSL), Q-012 (D-017), Q-013a (D-022), Q-014 (6 pairs merged, session log 2026-12-14),
Q-015 (staff accounts page + create-staff function, live), Q-016–Q-018 (D-025–D-028), pass emails (209 sent)._

## Before / during the conference (17–21 Dec)

### Q-019 · Redesign follow-up (D-029, live since 2026-12-14 night)
a) User to check on real phones: a real pass link, check-in desk (scan + search + check in), sign out/in.
   **iPhone camera never tested** (only Android + headless Chromium).
b) The redesign is on branch `claude/pensive-davinci-ntxoco` of the fork, deployed from WSL, **not on `main`**.
   Open a PR into the fork's `main` when the user says so (user's go-ahead needed).
c) User's opinion of the new look not given yet.

### Q-017 · People added from the verified list
a) YSA-2026-A014 has no gender, so no room pair (229 of 230 in pairs). Organiser sets gender on the person page,
   then adds them on Room pairs. 11 verified people still have gender not confirmed.
b) No photos for the 20 added people (tags show initials). Capture at the desk? [agent question]
c) Spelling "Caiphus" (user) vs "Caphus" (PDF); "Pitlagano" (user) vs "Pitagano" (PDF): used the user's.

### Q-018a · Confirm the room-pairing reading in D-027 (different ward/stake, age within 3 years).

### Q-010d · The user has no organiser account of their own
The 3 staff accounts are the original organisers; none uses the user's address. Add via Staff accounts page.

### Q-013c · Check-in search: part of a YSA number, and double spaces (draft ready, needs approval)
Today typing "A014" at the desk does not find YSA-2026-A014 and instead lists other people whose phone
contains "014"; "first last" misses names stored with a double space. Draft fix (search function only,
no data change): `supabase/drafts/staff_find_partial_number.sql`, tested locally in a rolled-back
transaction. User to decide: apply before Thursday, or tell volunteers to type full numbers / one name.

### Q-021 · Photos are big: name tags page downloads ~190 MB (live: 297 files, 28 over 2 MB, 8 HEIC)
On slow venue wifi all tag photos took ~11 min (simulated 2 Mbit/s). Free plan: no image resizing in Supabase.
Options: print tags on a fast connection (no change); or make small copies of the photos once (a script
writes resized copies to storage: a live write, needs approval). The check-in card loads one full photo
(up to 4.4 MB, ~18 s on slow wifi) but no longer holds up the check-in.

### Q-020 · Pass emails: 21 verified people got no email
20 have no email address (probably people added from the list [assumption]), 1 has a badly formatted address.
The desk finds them by name. Bounces from the 209 sent arrive in the user's Gmail.

### Q-012 (rest) · Who sorts the "Check unit" tags; tag size vs badge holders (Q-010e): someone else decides.

## Security / housekeeping (after the event unless urgent)

### Q-002 · Remaining findings
c) Organiser read on `payment-proofs` / `bishop-endorsements` buckets: covered by D-012 [assumption: not
   re-tested in the browser].
e) `rls_auto_enable()` callable over the API (draft `20261213190000_revoke_rls_auto_enable_execute.sql`, not
   applied); leaked-password protection off.

### Q-011c · The Cloudflare token saved on the Default cloud environment reaches BOTH accounts (the author's too)
Replace with one scoped to the user's account, or delete it (deploys happen from WSL).
Cloud deploy still fails (proxy vs asset-upload token): deploy from WSL.

### Q-005 · Which registration flow is real: the web app or the Google Form? (Low priority: registration closed.)

### Q-006 · Data quality
a) UNIQUE constraint is on the unused `reg_number`, not `registration_number`.
b) 8 unused duplicate columns (see `supabase/snapshots/public-schema.sql`).

### Q-007 · Housekeeping
a) Public site (`public/`, author's Worker): supabase-js `@2` floats; `admin.html` ~2,200 lines inline.
b) Mixed line endings; lint/format tooling.
c) PR of the whole staff app back to the author's repo (`allenmothibedi46-art/BOTSWANA-YSA`) when done.
