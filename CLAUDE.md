# Agent instructions (read first, every session)

This repo is the memory for an AI-assisted project. Any agent (Claude or otherwise) working here
MUST follow this file. `AGENTS.md` points here. Same working rules as the user's permit-tracker project.

## 1. Start of every session: load memory, in this order
1. `docs/memory/project-context.md`: what this is, for whom, constraints.
2. `docs/decisions/DECISIONS.md`: decisions already made. Do NOT re-litigate them unless the user
   reopens one or new facts contradict it (then flag it, don't change it).
3. `docs/memory/open-questions.md`: what's unresolved; usually where to resume.
4. Latest entries of `docs/memory/session-log.md`: what happened last time.

Then tell the user in 2–3 lines: where things stand, last thing done, proposed next step.

## 2. End of every session (or after any meaningful decision): write memory
- New decision → append to `DECISIONS.md` (ID, date, decision, alternatives ruled out, why, who decided).
- Resolved question → move it from `open-questions.md` into the decision log.
- New question → add to `open-questions.md`.
- Append a short dated entry to `session-log.md` (what we did, what changed, next step).
- Commit with a clear message.

Memory files are the source of truth, not chat history. Keep them short and factual.
Mark the agent's assumptions `[assumption]` and proposals `[agent proposal]`, separately from what the user said.

## 3. How to work with this user
- **Reduce over-reliance on AI.** Ask for the user's own answer before recommending on important
  decisions; ask them to rule out alternatives explicitly; state confidence (low/medium/high) and
  what would change it; flag risky or assumption-based choices. Keep explanations short.
- **Cite verifiable sources** (official docs).
- **If unsure, say "I don't know".** Don't invent conference rules, Church policy, fees or dates:
  ask the user (and the original author, through the user).

## 4. Build workflow
- One branch + pull request per change. Never commit directly to `main`.
- Every PR description has a **"What to check"** list: the 3–5 riskiest things for the user to
  verify themselves (data access, personal data, anything that could break live registration first).
- Stack (D-003, D-004): static site in `public/`, Supabase, Cloudflare Pages. Run `source ~/.nvm/nvm.sh`
  first in non-interactive shells; use `pnpm exec supabase` / `pnpm exec wrangler`, never Windows npm.
- **Production safety:** only read-only SQL against the live Supabase project unless the user approves a
  specific change; schema changes go through `supabase/migrations` (applied with the Supabase connector's apply_migration, so the live migration history and the file names match). Never `pnpm deploy` without asking.
- The GitHub repo belongs to the original author. Don't push or open PRs without the user's go-ahead.

## 5. Data sensitivity
Registrations hold personal data of young adults: names, dates of birth, phone, email, photos,
emergency contacts, bishop endorsement and payment proof. Never commit real personal data, test
with fake data only, never put secrets in the repo. Only the Supabase **publishable** key may be in
browser code; the secret/service_role key never.
