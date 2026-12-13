# Botswana YSA Conference 2026 — Registration Prototype

## What is included
- Conference landing page
- Mobile-friendly registration form
- Profile picture upload + preview
- Church information
- Attendance/activity preferences
- Dietary and emergency-contact fields
- P250 registration information
- Automatic registration number
- QR code generation
- Digital participant conference tag
- Print / Save as PDF option
- Browser-local prototype storage

## Setup (Ubuntu / WSL)
Prerequisites: Node via nvm (`nvm use` reads `.nvmrc`), pnpm, Docker (Docker Desktop with WSL integration).
Keep the repo in the Linux filesystem (e.g. `~/dev`), not under `/mnt/c`, and open it with
`code .` from WSL (VS Code WSL extension).

1. `pnpm install` (installs the Supabase CLI and Wrangler for this project).
2. Copy `public/config.example.js` to `public/config.js` and fill in the Supabase URL and
   **publishable** key (Supabase dashboard → Project Settings → API Keys). `config.js` is git-ignored:
   never commit it, and never use the secret / service_role key.
3. `pnpm dev` → http://localhost:8788 (registration) and http://localhost:8788/admin (organisers).
   Also http://localhost:8788/checkin. This uses Wrangler, so it behaves like the live Worker.

## Commands
- `pnpm dev`: local server for `public/`.
- `pnpm run deploy`: upload `public/` (including your local `config.js`) to the live Worker
  `ysaconference` (see `wrangler.jsonc`). Needs `pnpm exec wrangler login` once, with access to the
  author's Cloudflare account. Ask before deploying: this is the live site.
  Live: https://ysaconference.botswanaysa2026pages.workers.dev
- `pnpm db:advisors`: Supabase's security checks on the live project (read-only).
  Needs `pnpm exec supabase login` and `pnpm exec supabase link --project-ref aqgwttwucetkpzceuitx` once.
- Read-only SQL: `pnpm exec supabase db query --remote --read-only "select ..."`.

## Project layout
- `public/`: everything served to browsers.
  - `index.html`, `app.js`, `styles.css`: public registration page.
  - `admin.html`: organiser dashboard (sign-in required).
  - `checkin.html`: check-in page (from the live site; not working yet, see open questions).
  - `config.example.js` → `config.js`: Supabase settings. `supabase-client.js` creates the shared client.
- `supabase/snapshots/`: the live schema and policies as read on 2026-12-13 (reference only).
- `supabase/migrations/`: changes to the database, applied only after review.
- `scripts/google-forms/`: Google Apps Script that creates an equivalent Google Form.
- `docs/`: project memory, decisions and open questions. Contributors (and AI agents) start with `CLAUDE.md`.

## Important before real deployment
This is a prototype. It stores information in the browser only. For an actual conference, we should next connect:
- a secure database,
- secure organizer authentication,
- real payment verification,
- secure image storage,
- QR verification/check-in,
- organizer dashboard,
- privacy/consent controls.

Do not use real participant data in this prototype until the secure backend and appropriate event authorization are in place.
