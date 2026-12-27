# MemoryAPI tasks

This is the current roadmap and the only status list. Matt approved the order on 2026-12-22.

**Goal:** approve a fact once, then recall it from Hermes and coding agents.

**How we work**
- This is a single-owner personal system. Prefer the smallest mechanism that works.
- No time or duration estimates.
- Follow [AGENTS.md](../AGENTS.md) and [data safety](AI_AGENTS.md). Tick an item only when its check passes.

## Now

### 1. Correct review and recall

- [x] **Review queue:** new proposals and the queue both use `draft`. Stored memories can't be edited, deleted or committed through the queue.
- [x] **Stored-only recall:** SQLite decides which IDs may be returned. This covers REST search, tags, category, lookup by ID, search-and-summarize, and MCP search and listing.
- [x] **Reliable approval:** a memory is indexed first and marked stored last, so a failed approval stays in the queue. Edits, tools and projects are kept, and a failed save stops the commit.
- [ ] **Deploy it:** rebuild both containers, then approve one development draft in the review UI and find it with a search.

Verified on 2026-12-22 with 135 tests on Bun and Node, plus a propose, edit, approve and search run on the real test Qdrant, Neo4j and Ollama. The review page was also checked in a headless browser against a fake API: a failed save sends no approval and keeps the card.

### 2. Connect Hermes

- [ ] **Search:** follow the [pilot](plans/2026-12-11-hermes-memoryapi-pilot.md). *Check:* Hermes answers from a stored fact, says so when nothing matches, and reports an outage.
- [ ] **Propose:** add a `propose` command to `integrations/hermes/skills/memoryapi/search.py` that posts to `/api/review/queue`. *Check:* a proposal appears in the queue, is hidden until approved, and is found in a new session afterwards.
- [ ] **Decide access:** if Hermes runs on another machine under its own Tailscale tag, revisit the access item under "Before public access" first.

### 3. Backup, then real content

Work items S1–S6 are in the [seed and backup plan](plans/2026-12-22-seed-memories.md).

- [ ] **Export and restore (S4):** *Check:* an export imported into empty test stores reproduces content, labels, status and IDs. Do this before private memories go in.
- [ ] **Private import (S1–S3, S6):** private memories load as drafts from a file outside the repo.
- [ ] **Better seed (S5):** Matt rewrites the seed with the [authoring guide](evaluation/memory-authoring-guide.md).

### 4. Measure with real questions

- [ ] Collect about 20 questions Matt actually asks, with the memory each should find. Judge every ranking change against them.
- [ ] For each question, record what a fresh agent should conclude, which evidence supports it and what remains unknown. Keep private examples outside Git. Use synthetic cases for shared tests.
- [ ] Compare raw hits, the existing MCP summary and a short list of dated evidence with source IDs and search status. Give the same agent the same evidence each time. Score the answer, traceability, appropriate uncertainty and prompt size.
- [ ] Hold the best format fixed and compare vault search and Hermes session search with MemoryAPI. If a repeatable miss remains, try Mem0 OSS on the same synthetic cases. Adopt a component only if it improves the agent's answer over the simpler approach.

**Example questions for the evaluation**

| Question | What a useful answer preserves |
|---|---|
| Why did we consider a wearable, and what could we try first? | Recover the goal of timely reminders and the Raycast or KitBox alternative. Leave the purchase undecided. |
| What older idea helps with today's dashboard discussion? | Link a prior feedback experiment to the current need. Explain why it matters now, or return no suggestion if the evidence is weak. |
| What changed across today's sessions? | Distinguish a correction from a repeated claim. Flag a proposed learning for review without treating it as approved. |
| Did we check all the relevant sources? | Count duplicate hits from one memory once. Distinguish a complete search with no matches from a partial search with an unavailable source. |

Background only — [multi-source result quality](plans/multi-source-result-quality-plan.md), [Mem0 extraction and recall](plans/2026-12-11-mem0-intelligent-extraction.md) and the AgentVault note *Why MemoryAPI deserves attention* (under `10-Projects/memory-api/`). The vault note collects use cases. This file sets priorities.

## Deployment follow-ups

- [x] Production and development run as Bun containers served through `svc:memory` and `svc:memory-dev`. Matt verified both on 2026-12-22.
- [ ] The rest are in the [deployment plan](plans/2026-12-22-standalone-bun-docker-tailscale-service.md#remaining-after-the-merge).

## Before public access

Deferred by Matt on 2026-12-22. MemoryAPI stays on the private network, with both Tailscale services limited to admins. Do these before any public endpoint or wider tailnet access.

- [ ] Require authentication for writes, review, admin and export. Verify that unauthenticated calls are refused and the review UI still works.
- [ ] Keep memory content and queries out of logs and reports.

## Later, when daily use calls for it

- **Vault or MemoryAPI:** atomic facts here, documents in the vault, with an optional pointer between them.
- **Likes and usage counts:** start as a curation aid, not a ranking signal.
- **Review feedback:** show raw and corrected model output, dropped tags and near-duplicates. Refresh a generated description when its content is edited.
- **Taxonomy cleanup:** resolve overlapping categories and tags.
- **Gardening report:** stale, duplicate and contradicting memories, filed as proposals.
- **Codex and Claude Code over MCP:** clean stdio, and remove `list_all_memories`.
- **Graph-only results:** Neo4j hits use lowercase field names, unlike Qdrant hits.
- **Keyword search:** add SQLite full-text search if the real questions show exact names being missed.
- **Automatic capture:** only after proposing through Hermes is in daily use.

Background for these ideas is in the superseded [daily-value roadmap](plans/2026-12-21-daily-value-roadmap.md) and [Mem0 research](plans/2026-12-11-mem0-intelligent-extraction.md).
