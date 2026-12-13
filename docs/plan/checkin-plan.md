# Check-in plan (2026-12-13)

Conference: Thu 17 – Mon 21 Dec 2026, Majestic 5 Hotel, Palapye (venue has wifi, user stated).
Status: [agent proposal] based on the user's answers of 2026-12-13; confirm before building.

## What we're building
1. **Staff access**: invited accounts with a role (organiser / volunteer). RLS: only staff read
   registrations; check-in through a database function that changes only `checked_in`/`checked_in_at`.
2. **Tag printing** (needed by **Tue 15 Dec**): print page in the staff app. Background designed in
   Canva (free plan, export PNG) + name, ward/stake, registration number, QR. No photos (user stated).
   A4 sheets, print or save as PDF.
3. **Personal pass**: each registration gets a random `pass_token`. Pass page `…/pass?t=<token>` shows
   name, reg number, ward/stake, QR, and later the room. QR = the token only, no personal data.
4. **Check-in scanner** (needed by **Thu 17 Dec**): staff sign in on their phones, scan the pass QR (or
   an old QR from the registration success page, or search by name/phone). Card shows photo, name,
   ward/stake, emergency contact, allergies, dietary; NOT payment status (user: not reliably updated).
   One check-in per person, on arrival only (user stated). Live counter.
5. **Emails**: Supabase Edge Function sends each participant their pass link from a dedicated Gmail
   account via SMTP (app password set by the user as a Supabase secret). Tracks who was sent, so a
   re-run never double-sends. Spread over 2 days (new account).
6. **Rooms** (later): import room allocations; they appear on the pass page with no new email.

## Order and dates
| When | What |
|---|---|
| Sun 13 – Mon 14 | Staff access + pass tokens (migration); tag print page; staff app deployed |
| Mon 14 evening | Tags print-ready (PDF) for printing on Tue 15 |
| Tue 15 | Pass page + scanner; first email batch (test on your own address first) |
| Wed 16 | Second email batch; volunteers sign in and practise on test data |
| Thu 17 | Check-in |

## Hosting
- Registration stays on the author's Worker (unchanged, user has no deploy permission there).
- New Worker in the user's own Cloudflare account for **staff pages + pass pages** only: different
  purpose, so not two versions of the same site. Participants reach it through their email link.
  If the author later grants access, the two can be merged.
