# Session log

### 2026-12-13 · Repo standardization
- Read the code. The "hardcoded keys" are Supabase publishable keys (public by design); moved them
  to git-ignored `config.js` + shared `supabase-client.js` (D-002).
- Fixed: stray ```` ```html ```` fence at the top/bottom of `admin.html`; leftover code rendered as
  text at the bottom of `index.html`.
- Moved the Apps Script to `scripts/google-forms/`; added `.gitignore`, `.editorconfig`, CLAUDE.md,
  memory docs.
- Couldn't inspect RLS: the Supabase project isn't in the user's account (Q-001, Q-002).
- Next: user answers Q-002/Q-003 (with the original author), then feature list.
