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
- Live site runs on **Cloudflare** (user has access). It was NOT deployed from this repo: the user
  received the files on WhatsApp and uploaded them to GitHub (user stated). Deploys from here:
  `pnpm deploy` (Wrangler, Cloudflare Pages direct upload).
- Supabase project "YSA CONFERENFERENCE" (ref `aqgwttwucetkpzceuitx`) in the org
  "YSA Conference Registration"; the user is a Developer there (user stated): table
  `registrations`, storage buckets incl. `profile-photos`; organisers sign in with email + password.
- Libraries from the jsDelivr CDN (supabase-js v2, qrcode).
- Config: `config.js` (git-ignored, copy of `config.example.js`) → `supabase-client.js` creates the client.
- `scripts/google-forms/create-registration-form.gs`: Google Apps Script that builds a Google Form
  + private Sheet for the same registration. [assumption] An alternative/fallback; unclear if used.
- The database schema and RLS policies are **not** in the repo.

## Goal now (user stated, 2026-12-13)
Registration is closed; participants registered on the Cloudflare site. Main goal: build **check-in**
for the conference, plus general improvements. The user has several ideas to go through.

## Constraints
- The conference starts 2026-12-17: changes must not risk the live site or the registration data.
- Personal data of young adults (see CLAUDE.md §5).
