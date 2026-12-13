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
- Static site, no build step: `index.html` (public registration), `admin.html` (organiser dashboard,
  inline script), `app.js`, `styles.css`.
- Supabase (project ref `aqgwttwucetkpzceuitx`, not in the user's Supabase account): table
  `registrations`, storage buckets incl. `profile-photos`; organisers sign in with email + password.
- Libraries from the jsDelivr CDN (supabase-js v2, qrcode).
- Config: `config.js` (git-ignored, copy of `config.example.js`) → `supabase-client.js` creates the client.
- `scripts/google-forms/create-registration-form.gs`: Google Apps Script that builds a Google Form
  + private Sheet for the same registration. [assumption] An alternative/fallback; unclear if used.
- The database schema and RLS policies are **not** in the repo.

## Constraints
- The conference starts 2026-12-17: changes before then must not risk live registration or check-in.
- Personal data of young adults (see CLAUDE.md §5).
