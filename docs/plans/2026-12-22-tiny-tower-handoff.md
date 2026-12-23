# Handoff: continue on Tiny-Tower

> **Completed 2026-12-22.** Matt approved the priorities now in [docs/TASKS.md](../TASKS.md), which differ from the proposal below. Kept for background only.

**From:** a Claude Code session on Matt's Mac, 2026-12-22. **To:** a fresh session on Tiny-Tower, the machine that will host MemoryAPI.

Read [AGENTS.md](../../AGENTS.md), [docs/AI_AGENTS.md](../AI_AGENTS.md) and this file. Don't start code changes until Matt confirms the roadmap below; the previous session ended with it still unapproved.

## Rules Matt set in this conversation

- **No time or duration estimates** anywhere: plans, handoffs or replies.
- This is a **single-owner personal system**. Prefer the smallest mechanism that works. Treat the December plan stack, mostly written with Codex, as over-engineered. Its assumptions aren't Matt's decisions unless he confirms them.
- Planning artifacts stay as markdown in the repo.

## What happened so far

1. **The seed-redesign plan set was reviewed and replaced** (commits `f4c5c1f` → `81daeba`). Fourteen docs were collapsed into [2026-12-22-seed-memories.md](2026-12-22-seed-memories.md) (S1–S6) and a rewritten [authoring guide](../evaluation/memory-authoring-guide.md).
   - `seedMemories.json` holds real but general, low-sensitivity facts and loads into every environment as `stored`.
   - Private production memories live in a file outside the repo, imported as drafts for review.
   - An `export:json` script provides backup.
   - Each row can carry an optional owner-chosen `id` for safe re-import.
2. **The wider December plans were reviewed.** The roadmap below is the proposed replacement. It is **not written to the repo yet**, pending Matt's approval.
3. **LMApi is back.** On 2026-12-22, from the Mac, `http://192.168.7.45:17100/api/models` returned 200. The model list includes `nomic-embed-text:v1.5` (the default `EMBEDDING_MODEL`), `granite3.3:8b`, `qwen3:8b`, `gemma3:12b` and many more. `/api/health` and `/api/status` return 404 there, which is expected because MemoryAPI probes `/api/models`.

## Decisions Matt made

- **Network:** LAN/Tailnet only for now. No Cloudflare exposure yet.
- **First agent client:** Hermes, through the existing REST skill in `integrations/hermes/`. Codex and Claude Code over MCP come later.
- **Production path:** both a bulk import from the private file (as drafts) and ongoing proposals from agents into the review queue. Matt approves everything in the review UI.
- **Backup is required.** Back up the SQLite file and keep a JSON export that round-trips through import.
- **Out of scope for this work, for separate conversations:**
  - Review UI convenience features.
  - Collecting recommendation-engine and personal-graph data (favorite movies, shows and games).
  - Gathering production content from Codex and Hermes.

## First steps on Tiny-Tower

1. `git pull`. Check `git status` and `git log --oneline -5`.
2. Check whether 192.168.7.45 is Tiny-Tower itself. If it is, LMApi may also be on `http://localhost:17100`. Run `curl -s http://192.168.7.45:17100/api/models`. If it fails, tell Matt; he wasn't certain of the address.
3. Check `.env` (copy it from `.env.example` if missing; never commit it). The values to look at:
   - `LLM_PROVIDER=lmapi`
   - `LLM_HOST=http://<lmapi-host>:17100`
   - `LLM_MODEL` must exactly match a name LMApi lists. The template's `granite-3.3` does **not** match; LMApi lists `granite3.3:8b`.
   - `EMBEDDING_MODEL=nomic-embed-text:v1.5`

   Ask Matt which model to use if it's unclear.
4. Run `bun install --frozen-lockfile`, `bun run databases:up`, `bun run test`, `bun run build`.
5. Start a test instance:
   ```
   MEMORY_DATA_ENV=test MEMORY_ALLOW_PRODUCTION_WRITES=false MEMORYAPI_BIND_HOST=127.0.0.1 PORT=17108 bun run api
   ```
   Then check `GET /api/status` and `GET /api/status/model-provider`. Both inference and embedding should report active. This is Hermes pilot step P1 in [the pilot doc](2026-12-11-hermes-memoryapi-pilot.md). Use the review UI to approve one synthetic test fact, then search for it.
6. **Find the real production SQLite file.** `.env.example` says `./data/prod/memory.db`, but the Dec 21 doc found 26 production rows in `data/memory.db` with the invalid status `Reviewed`. Inspect them read-only, report counts only, and don't change anything.
7. Report the results to Matt. Then confirm the roadmap and record it in the repo (next sections).

## Proposed roadmap, awaiting Matt's approval

### What's actually wrong (verified in code on the Mac)

1. **Review status mismatch.** The review queue reads and writes `New` (`src/services/reviewMemoriesService.ts:26,49`). The enum is `draft/stored/archived/rejected` (`src/models/memoryStatus.ts`), and the production rows are `Reviewed`.
2. **Search ignores approval.** Vector payloads carry no status, so drafts can come back from search.
3. **The review UI can approve stale text.** `public/app.js:388-389` commits even when the save failed, and tools and projects are lost through review.
4. **All `/api` routes are open on every interface.** `src/app/server.ts:40` binds to all interfaces when `MEMORYAPI_BIND_HOST` is unset, and there is no auth, including on delete, admin and direct write.
5. **The Hermes helper rejects plain HTTP on the LAN.** `integrations/hermes/skills/memoryapi/search.py:26` allows only HTTPS or loopback.
6. **Hermes can't propose memories.** `POST /api/review/queue` exists, but the helper never calls it.
7. **Entity handling uses one flag** for both tools and projects (`src/services/memoryRAGSystem.ts:164`). This is S2 in the seed plan.

### Now: core loop correct and reachable by Hermes

- **N0 · LMApi.** Done, pending the Tiny-Tower check above.
- **N1 · Status consistency.**
  - The review service uses `MemoryStatus.Draft`.
  - Back up production SQLite first, then run a guarded migration: `New` → `draft`, `Reviewed` → `stored`. Extend `src/scripts/migrateMemoryStatuses.ts`, which is already guarded.
- **N2 · Stored-only recall.**
  - Add `status` to the vector payload and filter on it.
  - Hydrate results from SQLite and drop anything not `stored` or deleted.
  - Use one shared eligibility function for REST search, search-and-summarize, get-by-id and MCP search.
- **N3 · Review UI fixes.** Commit only after a successful save, keep tools and projects through review, and render suggestion pills as text.
- **N4 · LAN access with a token.**
  - Bind to the LAN/Tailnet address.
  - Add `MEMORYAPI_AGENT_TOKEN`. A bearer with it may call only `POST /api/memories/search`, `GET /api/memories/:id`, `POST /api/review/queue` and the status routes.
  - All other routes are allowed from loopback only. Use the review UI on Tiny-Tower or through a port forward.
  - Put the middleware in `buildRouter()` in `src/app/index.ts`, so it covers every route. HomeBase is retired.
- **N5 · Hermes helper.**
  - Allow `http://` for Tailnet (100.64.0.0/10) and private LAN ranges.
  - Rename the token env var to `MEMORYAPI_AGENT_TOKEN`, keeping `MEMORYAPI_SEARCH_TOKEN` as a fallback.
  - Add a `propose` command that posts to `/api/review/queue`.
  - Update `SKILL.md`: search before answering questions about earlier decisions or preferences, and propose only when Matt asks or confirms.
- **N6 · Run Hermes pilot P1–P4.** Run against test, then production. `propose` replaces the manual paste in P4.

### Next: content and backup

- **X1 · Seed plan.** S5 (Matt rewrites the seed) → S1 validator → S4 `export:json` → S3 private import as drafts → S6.
- **X2 · Real-query check.** About 20 questions Matt actually asks, with expected memory IDs. This is the baseline any ranking change is measured against.

### Later: Matt's own Dec 21 brainstorm ideas, built when usage calls for them

- **Vault vs MemoryAPI routing.** Atomic facts go to MemoryAPI, documents to the vault. Add an optional `SourceRef` pointer and a "belongs in the vault" warning for long input.
- **Likes and usage counts.** Likes are Matt's, or relayed by an agent at his request. Retrieval and use are counted automatically. At first they drive curation only.
- **Review feedback.** Show raw vs recovered model output, dropped tags and near-duplicates. Record `UserReviewed` and correction diffs.
- **Taxonomy cleanup.** Resolve Snippet/Prompt/Reminder being both categories and tags, Note/Notes, Test/Testing, and Favorite vs Preference. Normalize suggested tags.
- **Gardening report.** Stale, disliked, duplicate and contradicting memories, filed as review proposals.
- **Codex and Claude Code over MCP.** Keep stdout clean in stdio mode, remove `list_all_memories`, and decide on exposure.
- **SQLite FTS5 hybrid search,** if X2 shows exact names or IDs being missed.
- **Mem0-style automatic capture.** Learn from it rather than adopt it. N5 already takes the cheap part: recall before answering, plus explicit proposals. Defer per-turn automatic extraction until proposing through the skill is in daily use.

### Dropped from the December plans

- Release scorecard thresholds.
- Per-client credentials and recall profiles.
- The four-way database comparison.
- Revision ledger with durable index jobs, and compensating undo.
- The formal redaction and retention policy, beyond keeping memory content out of logs.
- CI clean-install on Linux and Windows.
- The 50-case synthetic benchmark.
- LMEval snapshot export for now. The September ingestion plan still stands.

### Doc changes once Matt approves (markdown only)

1. Create `docs/ROADMAP.md` from the "Proposed roadmap" section, with a one-line acceptance check per item.
2. Rewrite `docs/TASKS.md` as a checklist of N0–N6 and X1–X2. Keep the H01/H02 "verified foundations" lines.
3. Move these to `docs/plans/archive/`, each with the header "Superseded by docs/ROADMAP.md":
   - `2026-12-11-personal-memory-rag-and-agent-integration.md`
   - `2026-12-11-memoryapi-implementation-handoff.md`
   - `2026-12-21-daily-value-roadmap.md`
   - `2026-12-11-mem0-intelligent-extraction.md`

   Keep the audit and the Hermes pilot in place, and update the pilot's P2 and P4 for the token and `propose`.
4. Point `AGENTS.md` at `docs/ROADMAP.md` first, remove rows for archived docs, and add "No time or duration estimates in plans."
5. Check that every relative link resolves and that `git diff --stat` shows markdown only. Then delete this handoff, or mark it complete.
