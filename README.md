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

## Setup
1. Copy `config.example.js` to `config.js`.
2. In `config.js`, fill in the Supabase project URL and **publishable** key
   (Supabase dashboard → Project Settings → API Keys). `config.js` is git-ignored: never commit it,
   and never use the secret / service_role key.
3. Open `index.html` (registration) or `admin.html` (organisers) in your browser, or serve the folder,
   e.g. `python3 -m http.server 8000` and open http://localhost:8000.
4. The browser needs internet access: Supabase and the QR library load from jsDelivr.

## Project layout
- `index.html`, `app.js`, `styles.css`: public registration page.
- `admin.html`: organiser dashboard (sign-in required).
- `config.example.js` → `config.js`: Supabase settings. `supabase-client.js` creates the shared client.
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
