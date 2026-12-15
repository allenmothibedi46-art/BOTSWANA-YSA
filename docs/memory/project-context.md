# Project context

## What
Registration site for the **Botswana YSA Conference 2026**, "Known by Name, Refined for Purpose".
17–21 December 2026, Palapye, Botswana. Registration fee P250. (Source: the Apps Script form in
`scripts/google-forms/`.)

## Who
- Built by a volunteer with limited development experience (user stated). GitHub repo:
  `allenmothibedi46-art/BOTSWANA-YSA`.
- The user is helping as a volunteer, standardizing the repo and then adding features (user stated).

## How it's built (as of 2026-12-13)
- Static site, no build step, in `public/`: `index.html` (public registration), `admin.html`
  (organiser dashboard, inline script), `app.js`, `styles.css`.
- Live site: Cloudflare **Worker** `ysaconference` (static assets) in the author's Cloudflare account,
  https://ysaconference.botswanaysa2026pages.workers.dev (user gave the URL). On 2026-12-13 the repo's
  `public/` was reset to the live files (the WhatsApp copy was older and different). Deploy: `pnpm run deploy`.
- Supabase project "YSA CONFERENFERENCE" (ref `aqgwttwucetkpzceuitx`) in the org
  "YSA Conference Registration"; the user is a Developer there (user stated): table
  `registrations`, storage buckets incl. `profile-photos`; organisers sign in with email + password.
- Libraries from the jsDelivr CDN (supabase-js v2, qrcode).
- Config: `config.js` (git-ignored, copy of `config.example.js`) → `supabase-client.js` creates the client.
- `scripts/google-forms/create-registration-form.gs`: Google Apps Script that builds a Google Form
  + private Sheet for the same registration. [assumption] An alternative/fallback; unclear if used.
- The database schema and RLS policies are **not** in the repo.

## Staff app (as of 2026-12-14 night)
- `staff/` → Worker `ysa-staff` in the user's Cloudflare account: https://ysa-staff.jmoremong.workers.dev
  (sign-in, home, check-in desk, verified attendees, add/edit person, name tags, room pairs, pass emails,
  staff accounts, my password; participant pass page `/pass?t=<token>`). Redesigned (D-029).
- Page HTML is generated: edit `staff/tools/gen-pages.mjs`, run `node staff/tools/gen-pages.mjs`
  (pass.html by hand). Styles in `staff/public/css/` (`base.css` = design system).
- GitHub: the user's fork `juniormore/BOTSWANA-YSA` (cloud sessions push here). In the user's WSL, `origin`
  is the author's repo: fetch the fork by URL. Deploy from WSL only: `pnpm run deploy:staff`.
- Edge Functions on live: `send-passes` (Gmail SMTP, secrets GMAIL_USER + GMAIL_APP_PASSWORD), `create-staff`.

## Goal (user stated, 2026-12-13)
Registration is closed (user stated), but 2 new rows arrived on 2026-12-13 (223 → 225), so the form
still accepts entries. Participants registered on the Cloudflare site. Main goal: build **check-in**
for the conference, plus general improvements. The user has several ideas to go through.

## Constraints
- The conference starts 2026-12-17: changes must not risk the live site or the registration data.
- Personal data of young adults (see CLAUDE.md §5).
