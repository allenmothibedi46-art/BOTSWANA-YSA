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
