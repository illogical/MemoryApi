# MemoryAPI daily-value roadmap

> **Superseded 2026-12-22** by [docs/TASKS.md](../TASKS.md), which holds the current priorities. Kept for background only.

**21 December 2026 · Planning baseline `826010b` · Companion to the [12-11 roadmap](./2026-12-11-personal-memory-rag-and-agent-integration.md) and [handoff](./2026-12-11-memoryapi-implementation-handoff.md)**

## Context

MemoryAPI has gone unused for a while and should become part of daily work, alongside or in place of AgentVault. The brainstorm covered six topics:

1. When something belongs in the vault, in MemoryAPI, or in both.
2. Chunking.
3. A like/dislike count that signals durability.
4. Consolidating tags and categories.
5. Richer review feedback.
6. Mem0-style automatic capture.

The goal here is to order the work: research and decision docs first, then implementation handoffs that Sonnet sessions can execute.

### Current state (checked 2026-12-21, at `826010b`)

- **A safety and retrieval queue already exists.** See the [audit](../evaluation/2026-12-11-project-audit.md), the [roadmap M0a–M9](./2026-12-11-personal-memory-rag-and-agent-integration.md), the [handoff H01–H12](./2026-12-11-memoryapi-implementation-handoff.md) and [TASKS.md](../TASKS.md). H01 and H02 are done. The resume point is H03 (operator authentication, redaction, readiness checks).
- **Mem0 research already exists.** [2026-12-11-mem0-intelligent-extraction.md](./2026-12-11-mem0-intelligent-extraction.md) covers Mem0's three decisions (which turns, which claims, which facts help now) and its MCP and hooks model, and proposes a gated pilot. The separate session should refresh and extend it, not repeat the research.
- **Data on disk** (read-only check):
  - Production `data/memory.db` holds 26 rows with status `Reviewed`. That value isn't in the `MemoryStatus` enum, so a correct stored-only filter would hide everything. H05 must migrate it.
  - Dev holds 48 `draft` and 26 `stored` rows.
  - Test is empty.
- **Taxonomy problems, visible from the data alone:**
  - `Snippet`, `Prompt` and `Reminder` are each both a category and a tag.
  - `Note` (category) and `Notes` (tag) nearly collide, as do the `Test` and `Testing` tags.
  - `Favorite` appears on 14 of 26 seeds and overlaps the `Preference` category.
  - 17 of 26 seeds are Preference. 5 of 8 categories are unused in the seeds.
  - Tag suggestions aren't normalized. They are lowercase copies of existing tags (`programming`, `software`, `work`, `learning`).
  - [feedbackQueries.json](../../src/samples/feedbackQueries.json) still searches for the invalid tags `Personal` and `Archive`.
- **The vocabulary is shared with the vault.** AgentVault's controlled tag list ([lifecycle doc](../../../AgentVault/20-Knowledge/workflows/2026-04-12_artifact-lifecycle-and-templates.md)) mirrors `allTags.json`. In the vault, `Plan`, `Software`, `Work` and `Project` dominate (more than 140 uses each), and about 25 tags are never used. Any consolidation changes both systems.
- **Prior thinking to build on:**
  - Vault notes [explicit-memory-and-hybrid-retrieval-directions](../../../AgentVault/10-Projects/memory-api/explicit-memory-workflow-revisit/) and [tag-management-ui-api plan](../../../AgentVault/10-Projects/memory-api/tag-management-ui-api/2026-05-25_22-05-01_IMPLEMENTATION-PLAN.md).
  - The vault note `30-Ideas/agentvault-librarian-api`.
  - [09-STALE-MEMORY-MANAGEMENT.md](../rag-improvement/09-STALE-MEMORY-MANAGEMENT.md), which already lists usage frequency as a freshness signal.
- **Review today**: the UI shows the content, description, category and tags with edit, approve and delete buttons, plus suggested-tag pills with counts. The `UserReviewed` field (`auto | human-confirmed | corrected`) exists but nothing sets it, so reviewer corrections are lost as a signal.

### Decisions made (2026-12-21, with the owner)

- **The vault and MemoryAPI have different jobs.**
  - MemoryAPI stores short, atomic facts for agents to recall: preferences, decisions with reasons, constraints, corrections.
  - The vault stores documents: plans, research, logs.
  - A fact may carry a pointer to its source note. MemoryAPI won't index the vault, so no chunking is needed. Over-long input gets a "too long, this belongs in the vault" check, not chunking.
- **Feedback has two channels.**
  - *Likes* are explicit judgments from the user: through the review UI, or relayed by an agent when the user says so in chat.
  - *Usage* is counted automatically: how often a memory is returned, and how often an agent reports using it.
  - Start simple, but design so agents can help with curation by proposing changes. Agents never apply changes on their own.
- **Sequencing**: write the research and design docs now. Build each feature alongside the H-item that touches the same code. Automatic capture comes after H10 (MCP).

---

## Phase 1: Research and decision docs (no code; run as parallel sessions)

Each session produces one markdown doc under `docs/plans/` or `docs/evaluation/`, per AGENTS.md. Each doc ends with an implementation handoff written for Sonnet, in the style of the existing H-items: files, tests, verification commands.

### R1. Routing policy: vault vs MemoryAPI vs both. Priority 1, small.

Output: `docs/plans/2026-12-xx-memory-vs-vault-routing.md`.

- **Decision rules with examples.**
  - MemoryAPI: atomic, standing, things agents should recall unprompted ("I prefer short release notes"; "Alder uses SQLite for offline").
  - Vault: anything with structure, a lifecycle or work in progress.
  - Both: a decision recorded in a vault decision log, with its distilled fact in MemoryAPI pointing back to that note.
- **Pointer field.** Add `SourceRef` (vault-relative path plus optional heading or commit) to the memory model. It must survive renames: store the vault note's stable `title` or slug as a fallback.
- **Length guard.** Above a threshold, H05's review queue warns "belongs in the vault" rather than storing.
- **Shared upkeep.** Both stores need periodic tune-ups. Define one cadence and one report format (feeds R5).
- **Out of scope:** indexing or chunking the vault. Record this as a decision, and record when it would be reconsidered (for example, if VaultView search proves insufficient).

### R2. Feedback and durability model. Priority 1, medium.

Output: `docs/plans/2026-12-xx-memory-feedback-and-durability.md`.

**Data model.** Use an append-only `MemoryFeedback` event table and derive the counts from it, so every change is auditable and reversible:

- `MemoryId`, `Kind` (`like | dislike | retrieved | used`), `Source` (`review-ui | rest | agent:<client>`), `OnBehalfOfUser` (bool), `Note`, `Created`.

Derived columns on `Memories`:

- `LikeScore`
- `RetrievalCount` and `LastRetrievedAt`
- `UseCount` and `LastUsedAt`

**Like rules (from the brainstorm):**

| Current score | Action | New score |
|---|---|---|
| 0 | like | 1 |
| n > 0 | like | n + 1 |
| anything | dislike | −1 |
| −1 | like | 1 *(proposed default; confirm in the doc)* |

**Who can do what:**

- Humans like or dislike from the review UI and REST.
- Agents may call a `rate_memory` MCP tool only when relaying an explicit user statement. The call carries `OnBehalfOfUser=true` and a short quote. The tool description must say so.
- Agents report `used` (the memory informed an answer) through a separate `report_memory_use` tool, or as part of recall. This never changes `LikeScore`.

**Counting retrievals:**

- Increment in exactly one place: the shared eligibility and retrieval path that H06 and H08 introduce.
- Count only eligible results actually returned to a non-eval caller.
- Tests and evals (`MEMORY_DATA_ENV=test`, eval scripts) must not inflate counts. Record the caller class with each event.

**What durability means (start conservative):**

- Phase 1: the score drives curation only. High scores protect a memory from stale flags. A dislike sends it to review, never to deletion.
- Phase 2 (only after an `eval:retrieval` baseline from H04): an optional small ranking prior from `LikeScore` and `UseCount`. Keep it only if Recall@5 doesn't drop.
- Keep "importance" or priority separate from durability. Note it as an open question for a later mechanism, for example a per-query intent boost.

**Agent-assisted curation** is designed now, built later in R5. Agents may propose `archive`, `merge`, `correct` or `split`. Proposals land in the review queue as drafts linked to the target, reusing the `suggest_memory_update` contract from roadmap M4.

### R3. Taxonomy consolidation analysis. Priority 2, medium. Data-driven.

Output: `docs/evaluation/2026-12-xx-taxonomy-consolidation.md`. A draft list of candidate merges (Test/Testing, To Do/Action Required, Utility/Software, Customize/Config and others) is in `git show f4c5c1f:docs/evaluation/taxonomy-consolidation.md`. Treat it as hypotheses, not findings.

**Inputs:**

- Tag and category usage in `seedMemories.json`, the dev DB (read-only), and the vault frontmatter.
- The `TagSuggestions` table.
- Confusion pairs from the existing `npm run eval:tagging` and `eval:category` reports (test env).
- The overlap list in Current state above.

**Analysis:**

1. Category/tag collisions. Decide category vs tag for `Snippet`, `Prompt` and `Reminder`.
2. Near-synonyms: `Notes`/`Note`, `Test`/`Testing`, `Review`/`Read Later`, `Favorite`/`Preference`.
3. Tags that no category could subsume, which shows where categories should take over a tag's meaning.
4. Tags unused across all three corpora.
5. Low-discrimination tags (`Plan`, `Work`, `Project`).
6. Suggestion clusters that justify new tags, after case and synonym normalization.

**Proposal:**

- A v2 vocabulary with a **merge/alias map** (old to new), so existing memories and vault notes migrate deterministically.
- Group descriptions rewritten so models can tell the groups apart.

**Constraints:**

- Changing the vocabulary is production behavior. A v2 is adopted only after the AGENTS.md LMEval loop: export a hash-stamped snapshot, LMEval measures, reproduce locally under `MEMORY_DATA_ENV=test`, measure latency.
- The vault's controlled list must be updated in the same change, by human commit in that repo.

**Quick fix to include:** normalize suggested tags against the vocabulary (case-insensitive, with aliases) before counting. Without this the suggestion data stays noisy.

### R4. Review feedback loop. Priority 2, small to medium.

Output: a section inside the R2 doc or its own `docs/plans/` doc.

**Show the reviewer why the system chose what it did:**

- The raw first LLM answer vs the recovered result.
- Unknown tags that were dropped, and the fallback category used.
- Suggested tags.
- Near-duplicate existing memories (semantic top 3), with an option to merge.
- The "belongs in the vault" warning from R1.

**Capture reviewer corrections as signal:**

- On approval, set `UserReviewed` to `human-confirmed` or `corrected`.
- Store a per-field diff (category changed, tags added or removed, description rewritten) in the feedback ledger.
- Report a weekly digest: correction rate per field, the most-removed tags and the most-added tags. This feeds R3 directly.

**Seed-to-eval pipeline:**

- Corrected and approved memories become *candidate* eval cases. Write them to a candidates file. Never edit `seedMemories.json` automatically.
- A human promotes candidates to seeds or to dev/held-out eval sets, keeping the held-out split and the "no prompt few-shot examples in eval data" rule.

### R5. Curation tune-up. Priority 3. Design now, build after H06.

Output: extend [09-STALE-MEMORY-MANAGEMENT.md](../rag-improvement/09-STALE-MEMORY-MANAGEMENT.md) with a 2026-12 addendum.

- A periodic read-only "gardening report" covers four checks:
  - Stale: no retrieval in N days, and `LikeScore` ≤ 0.
  - Disliked.
  - Duplicate or near-duplicate clusters.
  - Contradictions, meaning possible supersession.

  It also tracks tag drift and how much of the vocabulary is actually used.
- An agent can run the report and file proposals into the review queue. Nothing is archived or deleted without approval.
- Align the cadence and format with the vault's tune-up, so one session can garden both.

### R6. Mem0-style automatic capture and recall. Priority 4. Separate session, as you requested.

Output: refresh [2026-12-11-mem0-intelligent-extraction.md](./2026-12-11-mem0-intelligent-extraction.md).

- Re-check Mem0's current MCP server, OpenMemory and its "infer" pipeline as of 2026-12, and what changed since 12-11.
- Add how automatic capture interacts with R1 (route long material to the vault), R2 (automatic recall feeds the usage counts) and R3 (extraction uses the v2 taxonomy).
- Keep the existing gates: off by default, every captured fact needs approval, recall is tested separately from capture, and nothing starts before H10.

---

## Phase 2: Implementation, interleaved with the existing queue

Each step is one Sonnet session handoff, written at the end of its R-doc.

| Order | Existing item | New work attached to it | Main files |
|---|---|---|---|
| 1 | H03 (unchanged, next) | none; it remains the safety prerequisite | `src/app/memoryAPI.ts`, `reviewAPI.ts` |
| 2 | H05: review and identity repair | <ul><li>Schema migration v2: `MemoryFeedback` table, derived counters, `SourceRef`.</li><li>Migrate `Reviewed` to `stored` after owner check.</li><li>Like/dislike buttons and `UserReviewed` with correction diffs (R2, R4).</li><li>Suggested-tag normalization (R3 quick fix).</li></ul> | `src/services/sqlService.ts` (`migrateToVersionOne` gets a sibling `migrateToVersionTwo`), `reviewMemoriesService.ts`, `public/app.js`, `src/models/memory.ts`, `memoryStatus.ts` |
| 3 | H06 / H08: eligibility and hybrid retrieval | <ul><li>A single counting point for `retrieved` events, excluding eval and test callers.</li><li>Optional `LikeScore` prior behind a flag, off by default.</li></ul> | shared retrieval service (new under H08), `ragOrchestrator.ts` |
| 4 | H07: enrichment measurement | <ul><li>Raw vs recovered outputs surfaced to the review UI (R4).</li><li>Taxonomy v2 adoption once LMEval and local evals pass (R3).</li></ul> | `memoryTextProcessor.ts`, `promptTemplateService.ts`, `src/samples/allTags.json`, `allCategories.json`, `src/prompts/*.txt` |
| 5 | H10: MCP contract | <ul><li>`rate_memory` (relay only, on the user's behalf) and `report_memory_use` tools.</li><li>Recall responses include IDs so feedback can target them.</li></ul> | `src/app/memoryMcpServer.ts`, `.github/skills/semantic-memory/SKILL.md` |
| 6 | after H06 | Gardening report script and endpoint (R5) | new `src/scripts/gardenMemories.ts` (guarded with `assertTestEnvironment`/`assertNotProduction` as appropriate) |
| 7 | after H10 / H11 | Mem0-style capture pilot, following the refreshed R6 gates | new `src/services/memoryCandidateExtractor.ts` |

Reuse what exists:

- The `TagSuggestions` and `MemorySuggestedTagsRelation` tables and `/api/memories/suggested-tags` routes.
- The `migrateToVersionOne` transactional pattern and `SCHEMA_VERSION` in `sqlService.ts`.
- The guards in `memoryEnvironmentService.ts`.
- The `baseEvaluator.ts` and `memoryReportService.ts` report formatters, for the digest and gardening reports.

## Session start prompts

Status is tracked in [TASKS.md](../TASKS.md) under "P1.5 · Daily value". R1 and R2 can run in parallel. Start R3 after R2, because R3 depends on R2's ledger and the H05 attachments. R6 is the separate Mem0 session. Research sessions write markdown only and change no code, prompts or vocabulary.

**R1: routing policy**

> Work in the MemoryApi repo. Read AGENTS.md, docs/AI_AGENTS.md and docs/plans/2026-12-21-daily-value-roadmap.md (section R1). Also read the AgentVault notes it links (C:\LocalDev\Projects\AgentVault: README.md, the artifact-lifecycle doc, 10-Projects/memory-api/explicit-memory-workflow-revisit, 30-Ideas/agentvault-librarian-api). Write docs/plans/<today>-memory-vs-vault-routing.md. It needs decision rules with at least 15 worked examples (MemoryAPI only, vault only, both), a SourceRef field design that survives vault renames, a length-guard threshold with a rationale, a shared tune-up cadence, and an explicit out-of-scope list (no vault indexing or chunking) with the conditions for reconsidering. End with a Sonnet implementation handoff tied to H05. Don't change code. Don't write into AgentVault.

**R2: feedback and durability (includes R4 review feedback)**

> Work in the MemoryApi repo. Read AGENTS.md, docs/AI_AGENTS.md, docs/plans/2026-12-21-daily-value-roadmap.md (R2 and R4), docs/rag-improvement/09-STALE-MEMORY-MANAGEMENT.md, roadmap M4 in docs/plans/2026-12-11-personal-memory-rag-and-agent-integration.md, src/services/sqlService.ts, src/services/reviewMemoriesService.ts and public/app.js. Write docs/plans/<today>-memory-feedback-and-durability.md covering:
> - the MemoryFeedback ledger schema and a v2 migration plan;
> - the like-state transitions (confirm the −1 → like rule);
> - rate_memory and report_memory_use MCP contracts, with relay-only rules;
> - a single retrieval-counting point that excludes eval and test callers;
> - durability vs ranking (curation first, ranking prior only after the H04 baseline);
> - agent-assisted curation proposals;
> - the R4 review-UI explanations, correction diffs, weekly digest and seed-candidate pipeline.
>
> End with Sonnet handoffs tied to H05, H06/H08 and H10, each with tests. Don't change code.

**R3: taxonomy consolidation**

> Work in the MemoryApi repo under MEMORY_DATA_ENV=test. Read AGENTS.md, docs/AI_AGENTS.md, docs/plans/2026-12-21-daily-value-roadmap.md (R3), docs/plans/2026-09-03-ingestion-prompt-refinement.md, docs/evaluation/prompt-refinement-findings.md and the AgentVault tag vocabulary in its artifact-lifecycle doc. Measure tag and category usage in src/samples/seedMemories.json, the dev SQLite DB (opened read-only), the TagSuggestions table and the AgentVault frontmatter. Run npm run eval:tagging and npm run eval:category if test stores and inference are available, and record if they aren't. Write docs/evaluation/<today>-taxonomy-consolidation.md with:
> - the collisions and synonyms, with a decision for each;
> - unused and low-discrimination tags;
> - suggestion clusters after normalization;
> - a proposed v2 vocabulary with a complete old→new alias map;
> - the LMEval snapshot and adoption steps;
> - the matching AgentVault change, for a human to commit.
>
> Include a Sonnet handoff for the suggested-tag normalization fix. Don't edit allTags.json, allCategories.json, the prompts or the vault.

**R6: Mem0 refresh**

> Work in the MemoryApi repo. Read docs/plans/2026-12-11-mem0-intelligent-extraction.md, then docs/plans/2026-12-21-daily-value-roadmap.md (R1, R2, R6). Research Mem0's current state as of today from its official docs and GitHub repo: the hosted and OpenMemory MCP servers, the add/infer pipeline, and the Claude Code and Codex integrations. Record what changed since 2026-12-11. Add a dated addendum to the Mem0 doc covering:
> - how automatic capture routes long material to the vault (R1);
> - how automatic recall feeds the usage counts (R2);
> - how extraction uses the v2 taxonomy (R3);
> - whether anything in Mem0's design changes the gates.
>
> Keep the default-off, approval-required gates and the H10 prerequisite. Don't change code.

## Verification

- **Docs (R1–R6):** you review each one. Each must include a decision summary, an explicit out-of-scope list and a Sonnet handoff with test commands.
- **Implementation:** each handoff runs the common checks from the existing handoff:
  - `npm run verify:data-isolation`, `npm test -- --runInBand`, `npm run build`, `npm run typecheck:host`, `npm run build:host`.
  - New focused tests:
    - Like transitions (0→1→2→−1→1).
    - The derived score equals a replay of the ledger.
    - Eval and test calls never increment counters.
    - `rate_memory` is rejected without `OnBehalfOfUser`.
    - Migration v2 runs forward and rolls back on a synthetic copy.
    - `Reviewed` maps to `stored` only through the guarded migration.
    - Suggestion normalization merges case variants.
- **Taxonomy v2:** beats or matches the current vocabulary on `eval:tagging` and `eval:category`, with raw first-response adherence scored separately, plus an LMEval snapshot comparison. Measure ingestion latency before adopting.
- **Rules that always apply:** no edits to `seedMemories.json` from code, no production writes without the opt-in, and tests pass on both Bun and Node (`bun run test`, `bun run test:node`). HomeBase mode was retired on 2026-12-22.
