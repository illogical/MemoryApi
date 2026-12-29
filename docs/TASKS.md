# MemoryAPI tasks

This is the current roadmap and the only status list. Priorities updated 2026-12-29.

**Goal:** approve a fact once, then recall it privately from Hermes, ChatGPT Desktop and coding agents.

**Resume here:** confirm the running production mount and [reconcile the live stores](plans/2026-12-22-seed-memories.md#reconcile-the-live-stores) when Docker is reachable.

**How we work**
- This is a single-owner personal system. Prefer the smallest mechanism that works.
- No time or duration estimates.
- Follow [AGENTS.md](../AGENTS.md) and [data safety](AI_AGENTS.md). Tick an item only when its check passes.

## Now

### 1. Protect production and verify deployment

- [x] **First local SQLite backup (2026-12-29).** [Created and independently verified](production-sqlite-backup.md) an encrypted snapshot of the configured production file. Six tables matched, including 26 stored memories and 26 index mappings.
- [ ] **Verify the runtime mount.** Compare Docker's live bind source with the backed-up path. The engine pipe was unavailable on December 29. Take a separate verified backup if the actual mount differs.
- [ ] **Automate off-host recovery.** Schedule daily encrypted copies with a separately recoverable key. Download and verify a copy, exercise a failure alert and check for missed runs. The local copy depends on the original Windows profile.
- [ ] **Check live stores.** Reconcile SQLite, Qdrant and Neo4j counts and ID mappings against the [production snapshot](plans/2026-12-22-seed-memories.md#production-snapshot). Investigate discrepancies before changing data.
- [x] **Review queue:** new proposals and the queue both use `draft`. Stored memories can't be edited, deleted or committed through the queue.
- [x] **Stored-only recall:** SQLite decides which IDs may be returned. This covers REST search, tags, category, lookup by ID, search-and-summarize, and MCP search and listing.
- [x] **Reliable approval:** a memory is indexed first and marked stored last, so a failed approval stays in the queue. Edits, tools and projects are kept, and a failed save stops the commit.
- [ ] **Deploy it:** review the pending review UI edits, rebuild both containers and check both services. In development, confirm a synthetic draft is hidden, approve it in the UI and retrieve its ID through search.

Verified on 2026-12-22 with 135 tests on Bun and Node, plus a propose, edit, approve and search run on the real test Qdrant, Neo4j and Ollama. The review page was also checked in a headless browser against a fake API: a failed save sends no approval and keeps the card.

### 2. Verify Hermes REST search

- [ ] **Check access first.** Confirm the Hermes host and Tailscale identity. Keep both services admin-only. Verify that a separate agent host can reach only the approved search route through the pilot proxy.
- [ ] **Search:** follow the [pilot](plans/2026-12-11-hermes-memoryapi-pilot.md). *Check:* Hermes answers from a stored fact, says so when nothing matches, and reports an outage.

### 3. Connect Hermes and ChatGPT Desktop over private MCP

- [ ] **Search only.** Build the [local stdio MCP server](../README.md#private-mcp-for-hermes-and-chatgpt-desktop) over the running REST service. Verify ChatGPT Desktop plugin availability, then confirm both clients discover only `search_memories`, return the same stored evidence and distinguish an outage from no match. Check protocol framing and log privacy.
- [ ] **Propose after backup and review checks pass.** Add explicit proposals through `POST /api/review/queue` for the Hermes helper and MCP. Verify that a draft stays hidden until UI approval and becomes searchable in a fresh session. Keep approval with Matt.

### 4. Prove recovery and review labels before private import

Work items S1–S6 are in the [seed and backup plan](plans/2026-12-22-seed-memories.md).

- [ ] **Import and recovery (S1–S4):** validate inputs, preserve explicit fields, support stable IDs and repeat-safe imports, then rehearse SQLite and JSON recovery with synthetic records in isolated test stores. Verify rebuilt indexes and stored-only recall.
- [ ] **Seed baseline (S5):** the rewrite is in the checkout. Validate the 128 rows and record category, tag and entity baselines in test.
- [ ] **Tag review:** collect 20 real questions with expected evidence. [Evaluate overlaps and aliases](plans/2026-12-22-seed-memories.md#tag-review-before-private-import) with Matt before changing the shared vocabulary. Reuse the questions for ranking changes.
- [ ] **Private import (S6):** review the two legacy queue entries, author selected facts in an external file, import as drafts, approve individually and verify a fresh backup.

## Local model evaluations

The [model inventory](evaluation/2026-12-29-local-model-inventory-and-experiments.md) lists what is installed, the new candidates and where each is evaluated.

- [x] **Model cleanup (2026-12-29).** Unused models were removed from Tiny-Tower and the MacBook.
- [ ] **Machine parity.** `qwen3.6:35b-a3b-q8_0` and `qwen3.8:27b` have different IDs on the Mac and Tiny-Tower, and `qwen3.5:4b` was still missing on the Mac on December 29. Set the same context length on both.
- [ ] **Ingestion prompts and models:** score the `2026-12-29-overnight` run, then follow the [evaluation plan](plans/2026-12-29-ingestion-model-and-prompt-evaluation.md) to choose prompts and models per task.
- [ ] **Second prompt rewrite and better evals:** follow the [next-run plan](plans/2026-12-29-next-ingestion-eval-run.md). It covers the `v3` run, which models take part, and what to fix in the evals before choosing a winner.
- [ ] **Aggregation query:** search summaries never receive the user's query. Pass it to `renderMemorySearchSummary` when aggregation `v1` is adopted.
- [ ] **System prompt in production:** `OllamaModelClient` merges system and user text into one string. Both running containers use this path (checked December 29). Switch the client to `/api/chat` if `v0` beats `v0-flat` for the chosen models.
- [ ] **Extraction candidates:** run `granite4.2:3b` and `lfm3:1.7b` against the current models.
- [ ] **Retrieval candidates:** add per-model task prefixes, rerun the Nomic baseline, then compare `embeddinggemma-2:270m` and `qwen3-embedding:0.6b`.
- [ ] **Judge:** qualify `qwen3.6:35b-a3b-q8_0` in LMEval, then compare the other installed judges.

## Deployment follow-ups

- [x] Production and development run as Bun containers served through `svc:memory` and `svc:memory-dev`. Matt verified both on 2026-12-22.
- [ ] The rest are in the [deployment plan](plans/2026-12-22-standalone-bun-docker-tailscale-service.md#remaining-after-the-merge).

## Before public access

Both Tailscale services stay admin-only. Complete these checks before any public endpoint or wider tailnet access.

- [ ] Require authentication for writes, review, admin and export. Verify that unauthenticated calls are refused and the review UI still works.
- [ ] Keep memory content and queries out of logs and reports. Verify this before the first personal-data pilot, including when the service stays private.

## Later, when daily use calls for it

- **Other local model sources:** compare LM Studio and Hugging Face models that Ollama lacks. LM Studio on Tiny-Tower already has `phi-4` and `ministral-3-14b-reasoning`.
- **Inexpensive cloud models:** consider these only for tasks where local models fall short, starting with the summary judge because it runs rarely. LMApi has OpenRouter settings and a key, but the integration needs retesting and its model list looks dated. Estimate cost from recorded token counts first. Keep private memories out of cloud calls until that is decided.

- **Vault or MemoryAPI:** atomic facts here, documents in the vault, with an optional pointer between them.
- **Likes and usage counts:** start as a curation aid, not a ranking signal.
- **Review feedback:** show raw and corrected model output, dropped tags and near-duplicates. Refresh a generated description when its content is edited.
- **Gardening report:** stale, duplicate and contradicting memories, filed as proposals.
- **Codex and Claude Code over MCP:** reuse the search-only client after the two pilots pass.
- **Graph-only results:** Neo4j hits use lowercase field names, unlike Qdrant hits.
- **Keyword search:** add SQLite full-text search if the real questions show exact names being missed.
- **Automatic capture:** only after proposing through Hermes is in daily use.
- [ ] **Research [conversational discovery](plans/2026-12-29-conversational-discovery-engine.md).** Replay synthetic conversations and measure when approved memories deserve a private cue. Compare semantic search with relationship traversal and check how often the system should have stayed quiet.

Background for these ideas is in the superseded [daily-value roadmap](plans/2026-12-21-daily-value-roadmap.md) and [Mem0 research](plans/2026-12-11-mem0-intelligent-extraction.md).
