# 01 · Current state and conflicts

**Prerequisites** — 00

**Estimate** — 0.5 engineer-days

**Status** — Proposed. No implementation evidence yet.

## Evidence at `393551a`

The reviewed checkout matches the seed baseline. Counts describe files only. No running store or provider was verified. Seed and sample respectively contain 26/48 rows, 3/8 categories represented versus 8/8, 25/41 distinct tags, 73/151 tag assignments, 10/0 tool-positive rows and no project positives. A majority prediction scores 17/26 (65.4%) on the old seed. During an owner-approved private baseline review, preserve revision and SHA-256 of the original bytes outside Git. Never include that digest or reproduction record in public reports.

## Reconcile before adding tasks

| Area | Finding and disposition |
|---|---|
| H01–02 | Prior install, packaging, maintenance guard and reminder work recorded. Recheck regressions only |
| H03 | Direct operator surfaces, diagnostic content, readiness and four tracked runtime artifacts remain release blockers. Coordinate access and backup review before untracking |
| H04–06 | Review uses legacy `New`. SQLite revisions and consistent visibility are pending. The status enum alone cannot enforce recall. Use 09A then H05 and 04 |
| H07 | Structured LMApi messages, task registry and finish reasons already exist. Rendered caches use input keys. Entity options remain separate. Use 05 and 08 |
| H08–09 | Summary path performs two embedding lookups. Aggregation hybrid is a formatting choice. Benchmark before retrieval changes |
| R3–4 | Research taxonomy and generate candidates only. Preserve human adjudication |
| September plans | Retain [ingestion targets](../2026-09-03-ingestion-prompt-refinement.md) and [transport work](../2026-09-04-lmeval-transport-parity-handoff.md). Later LMEval suites have independent provenance. See 10 |

## Read-only inventory

- [ ] Trace `src/scripts/seedEnvironment.ts` through `seedMemoryLoader.ts` and `memoryRAGSystem.ts`. Production selects the tracked seed. The loader currently casts category, defaults fields, timestamps rows and initializes collections. Refresh resets first.
- [ ] Include `populateGraphExample.ts`, `scripts/tests/testGraphService.ts` under src, the three seed-based evaluators, semantic queries, reports, history, build copies and host overrides. Check bypasses when called directly.
- [ ] Compare [audit](../../evaluation/2026-12-11-project-audit.md), [findings](../../evaluation/prompt-refinement-findings.md) and current code. Inventory invalid labels and example overlap by count, without copying source text. Avoid opening databases through application services.
- [ ] Record changed assumptions and responsible H items in the task log. Preserve previous evidence.

## Verification and acceptance

Run `git diff --stat 393551a HEAD`, `git ls-files data` and `rg -l 'seedMemories|sampleMemories|semanticSearchQueries' src scripts`. Use file names only. Pass when every reader has a source policy, test owner and disposition. Stop on unexplained new writers. No migration or rollback required.

## Fresh-session prompt

> In MemoryAPI read `README.md`, `AGENTS.md`, `docs/AI_AGENTS.md`, [execution order](00-OVERVIEW-AND-EXECUTION-ORDER.md) and [test matrix](13-TEST-MATRIX-AND-ACCEPTANCE.md). Work on 01 only. Refresh the baseline using source inspection only. Record drift before assigning work. Use synthetic fixtures under `MEMORY_DATA_ENV=test`. Respect owner files and private boundaries. Report tests, gaps and next dependency in `docs/TASKS.md`.
