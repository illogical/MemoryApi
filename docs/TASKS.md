# MemoryAPI tasks

**Seed memories** — [Plan](plans/2026-12-22-seed-memories.md) (S1–S6) · [Authoring guide](evaluation/memory-authoring-guide.md). Better seed, private production import as drafts, JSON export for backup.

**Goal** — Approve a fact once and recall the same current evidence from Hermes and coding agents. Keep OpenViking for session context and resources. No public endpoint.

**Hermes pilot resume point** — Verify the standalone inference provider, then run the synthetic search in [P1](plans/2026-12-11-hermes-memoryapi-pilot.md#p1--verify-standalone-memoryapi).

Use this checklist for status, the [implementation handoff](plans/2026-12-11-memoryapi-implementation-handoff.md) for steps and evidence, the [roadmap](plans/2026-12-11-personal-memory-rag-and-agent-integration.md) for design and the [audit](evaluation/2026-12-11-project-audit.md) for historical findings. Follow [AGENTS.md](../AGENTS.md) and [data safety](AI_AGENTS.md). Check an item only after its acceptance tests pass. Record date, revision, test environment, commands, results and remaining gaps in the handoff. Preserve earlier evidence.

## Verified foundations

Recorded at `830ffc9` in the handoff. These are previous local results. Hosted CI and live deployment are separate checks.

- [x] H01 — Repair clean install, route types, Qdrant query mapping, standalone packaging, host type checks and CI definition.
- [x] H02 — Guard maintenance, separate reminder delivery, remove runtime seed append and make SQLite upgrades transactional. The previous isolated run passed 131 tests.
- [x] H03 preliminary — Start the isolated image and mount the host bundle with dependencies offline. Verify degraded status and disposal.
- [x] Deployment — Run production and development as Bun containers served through `svc:memory` and `svc:memory-dev`. Matt verified both over the tailnet on 2026-12-22. Remaining follow-ups are in the [deployment plan](plans/2026-12-22-standalone-bun-docker-tailscale-service.md#remaining-after-the-merge).

## P0 · Before using personal records

- [ ] H03.1 — Restrict direct writes, review, admin and export to authenticated operators. Verify denial and operator UI access. Check standalone binding and container publishing separately.
- [ ] H03.2 — Redact raw queries, prompts, content and secrets from diagnostics and reports. Define retention and withdrawal of history. Test with a synthetic marker.
- [ ] H03.3 — Add deadlines and independent capability checks. Verify isolated live Qdrant, embedding and inference, graph-offline writes and the container lifecycle (`/api/health`, restart, shutdown). HomeBase is retired (2026-12-22).
- [ ] H03.4 — Recheck the image dependency findings from the previous smoke run, distinguish production reachability and validate fixes in CI. Confirm hosted clean-install jobs on Linux and Windows.
- [ ] H03.5 — Review the four tracked runtime artifacts by path with the owner. Verify backups and replace fixtures before any approved untracking. Do not delete user data.
- [ ] H04 — Build a read-only consistency audit and test-only `eval:retrieval`. Freeze at least 50 synthetic cases, run the original ranking twice and preserve a held-out set.
- [ ] H05 — Align legacy New and draft status, preserve tools/projects, prevent stale approval after a failed save and support external UUIDs, aliasing and revision history. Rehearse rollback.
- [ ] H06 — Persist revisions and index jobs together. Reconcile conflicts, retry safely and enforce current stored-only visibility on every read, even with stale indexes. Verify withdrawal, replay and recovery.

## P1 · Retrieval and agent access

- [ ] H07 — Bound prompt caches, invalidate on vocabulary change, preserve explicit entities and measure first-pass adherence, recovery and latency separately.
- [ ] H08 — Fuse Qdrant and SQLite FTS5 by rank, hydrate from SQLite and test outages and abstention. Compare against H04 and the [scorecard](plans/2026-12-11-personal-memory-rag-and-agent-integration.md#release-scorecard).
- [ ] H09 — Default to five or fewer dated, attributed facts within 800 tokens. Add bounded detail and optional cited synthesis. Test graph-shaped hits and exclude internal prompts and embeddings.
- [ ] H10.1 — Fix stdio framing and startup readiness. Exercise initialize, tool discovery, actual calls, cancellation and shutdown with an SDK client. Remove ordinary bulk export.
- [ ] H10.2 — Add authenticated Streamable HTTP on the private network with per-client credentials, typed results, separate proposal rights and retry-safe queueing. Verify through the container and `svc:memory`.

## P1 · Hermes pilot

- [x] Implement the explicit REST search helper and candidate drafting skill.
- [ ] Verify standalone inference and synthetic semantic search. All three test stores responded. The configured LMApi endpoint was unavailable.
- [ ] Verify explicit search, unsupported questions and service failure in a private Hermes session.
- [ ] Verify candidate drafting and manual review through approval and fresh-session recall.
- [ ] Optionally enable the cue after the skill works and verify it in a private CLI session.

## P1.5 · Daily value

Design and start prompts: [daily-value roadmap](plans/2026-12-21-daily-value-roadmap.md). MemoryAPI holds atomic facts with pointers to vault notes; the vault holds documents. No chunking.

Research (docs only, no code):

- [ ] R1 — Routing policy: vault vs MemoryAPI vs both, the `SourceRef` pointer and the length guard.
- [ ] R2 — Feedback ledger: likes (from the user, or relayed by an agent at the user's request), automatic retrieval and use counts, durability vs ranking, agent curation proposals. Includes R4 review explanations, correction diffs and seed candidates.
- [ ] R3 — Taxonomy consolidation: collisions, synonyms, unused tags, normalized suggestions and a v2 alias map. Adopt only through the LMEval loop; the AgentVault vocabulary changes with it.
- [ ] R5 — Gardening report addendum to the stale-memory doc, aligned with the vault tune-up.
- [ ] R6 — Refresh the Mem0 research and connect it to R1–R3. Capture waits for H10.

Implementation, attached to existing items:

- [ ] With H05 — Schema v2 (feedback ledger, counters, `SourceRef`), migrate legacy `Reviewed` to `stored` after owner check, like/dislike in the review UI, `UserReviewed` with correction diffs, and suggested-tag normalization.
- [ ] With H06/H08 — One retrieval-counting point that excludes eval and test callers. `LikeScore` ranking prior behind a flag, off by default.
- [ ] With H07 — Show raw vs recovered enrichment in review. Adopt taxonomy v2 after evaluation.
- [ ] With H10 — `rate_memory` (relay only, on the user's behalf) and `report_memory_use` MCP tools.
- [ ] After H06 — Gardening report script.
- [ ] After H10/H11 — Mem0-style capture pilot.

## P2 · Decide from measurements

- [ ] Benchmark one-hop graph expansion against SQL joins. Retain only if the M2 quality and latency gates pass.
- [ ] M8 — Compare SQLite with sqlite-vec, Qdrant plus SQLite and local PostgreSQL with pgvector. Include recovery and operating cost.
- [ ] M9 — Prototype opt-in MCP profiles for project, category, tag and tool filters. Keep equal access as the default and enforce hard limits server-side.
