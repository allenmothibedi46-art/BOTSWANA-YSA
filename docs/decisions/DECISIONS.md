# Decision log

Format: ID · date · decision · alternatives ruled out · why · decided by.
Do not edit past decisions. Supersede them with a new entry that references the old ID.

---

### D-001 · 2026-12-13 · Same working rules as the permit-tracker project
- **Decision:** CLAUDE.md, memory docs, decision log, branch + PR per change with "What to check".
- **Why:** User's standard. **Decided by:** user.

### D-002 · 2026-12-13 · Supabase settings come from a git-ignored `config.js`
- **Decision:** URL and publishable key live in `config.js` (copied from `config.example.js`);
  `supabase-client.js` creates the one shared client for both pages.
- **Ruled out:** Keys inline in each page (was 3 copies); a build step with env vars (no Node
  tooling yet, and it changes deployment days before the event).
- **Why:** User asked to remove hardcoded keys. Note: the key is a *publishable* key, which is
  designed to be public. Real protection is RLS (Q-002). The old key stays in git history; no
  rotation needed for a publishable key [agent assessment, confidence high: Supabase API keys docs,
  https://supabase.com/docs/guides/api/api-keys].
- **Decided by:** user (goal), agent (mechanism).

### D-003 · 2026-12-13 · Stay a static site on Cloudflare Pages; no Next.js
- **Decision:** Keep plain HTML/JS in `public/`; deploy with Wrangler (`pnpm deploy`). Check-in is
  built as another page in the same site.
- **Ruled out:** Moving to the permit-tracker stack (Next.js + Vercel) before the conference.
- **Why:** User chose "whatever is easiest to set up and push given the time"; the live site is
  already on Cloudflare. Revisit after 2026-12-21 if needed. Supersedes Q-004.
- **Decided by:** user (criteria), agent (choice). Confidence: high for before the event.

### D-004 · 2026-12-13 · Tooling: Node LTS via nvm, pnpm, project-local Supabase CLI and Wrangler
- **Decision:** `.nvmrc` = `lts/*`; Supabase CLI and Wrangler are devDependencies (`pnpm exec ...`).
- **Ruled out:** Windows Node from WSL (was on PATH via `/mnt/c`; mixes line endings and paths);
  global CLI installs (versions drift between machines).
- **Why:** Same setup on any machine after `pnpm install`. **Decided by:** agent.

### D-005 · 2026-12-13 · Live database is read via read-only queries; changes go through reviewed migrations
- **Decision:** Inspect production only with `supabase db query --read-only` (or the advisors).
  Changes are written as files in `supabase/migrations`, and applied only after the user approves each one.
  Snapshot of the current state lives in `supabase/snapshots/` (reference, not a migration).
- **Ruled out:** `supabase db pull` (writes to the remote migration-history table); `pg_dump` via the
  CLI (pooler rejected the temporary login, EAUTHQUERY).
- **Why:** 223 real registrations, event in 4 days. **Decided by:** agent; user approves each change.

### D-006 · 2026-12-13 · Public sign-ups disabled on the live project
- **Decision:** `auth.enable_signup = false`. Organisers / volunteers are invited from the dashboard.
- **Ruled out:** Leaving sign-ups on with tighter RLS only (RLS allowlist still planned, but the setting
  closes the hole now).
- **How:** `supabase config push` from a one-setting config (diff showed exactly 1 change).
- **Why:** With sign-ups on, anyone could read every registration. **Decided by:** user.

### D-007 · 2026-12-13 · The repo follows the live site; deploy as a Worker with static assets
- **Decision:** `public/` now holds the files served live (index.html, app.js, checkin.html; admin.html
  and styles.css were identical), with the config change from D-002 re-applied. `wrangler.jsonc` targets
  the Worker `ysaconference`; `pnpm dev` = `wrangler dev`, `pnpm run deploy` = `wrangler deploy`.
- **Ruled out:** Keeping the WhatsApp copy (older: wrote the unused `reg_number`, sent QR data to
  quickchart.io); `wrangler pages deploy` (the live site is a Worker, not Pages). Partly supersedes D-003.
- **Why:** The live site is what participants used; deploying the WhatsApp copy would have broken it.
- **Decided by:** agent (user gave the URL). Not deployed.
