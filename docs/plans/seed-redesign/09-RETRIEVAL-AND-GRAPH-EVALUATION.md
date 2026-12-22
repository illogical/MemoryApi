# 09 · Retrieval and graph evaluation

**Prerequisites** — 07 pilot for A. H06 for B. H08 only after measured failures

**Estimate** — 2–4 engineer-days

**Status** — Proposed. No implementation evidence yet.

## A · Freeze H04 before ranking changes

- [ ] Extend `src/scripts/evaluateSemanticQueries.ts` with a separate test-only `eval:retrieval` path. Keep aggregation working. Pair audited `semanticSearchQueries.json` questions with 07 evidence judgments. Start with independent synthetic queries when legacy inputs are unapproved.
- [ ] Build a read-only `verify:consistency` checker using explicit test targets and independent read-only connections. Never initialize schema through application singletons. Compare IDs, mappings, status, timestamps, content hashes, revisions when available and missing/orphan projections. Report unsupported fields and conflicts without repair. Verify unchanged store fingerprints.
- [ ] Pin content embeddings, model revision, dimensions, candidate limits, thresholds, corpus hash and tie order. Run original ranking twice over fixed reviewed annotations. Save per-query candidate IDs, ranks, decision, tokens and latency. Keep aggregate evidence public only after review. If services are down, retain the original ranking in a deterministic test harness and mark live evidence pending.

## Required fictional scenario

| Evidence ID | Meaning |
|---|---|
| R1 | Relay routes jobs using Quartz |
| E1 | Gauge measured accuracy with Slate until March |
| E2 | Gauge replaced Slate with Quartz in April because it supports repeatable scoring |
| D1 | A separate catalog project also uses Quartz |
| P1 | Relay is considering a migration. No deployment is confirmed |

Ask which project measures accuracy (Gauge, E2), which tool it uses now and why (E2 only), what changed (E1 and E2), what it used in February (E1) and whether migration occurred (abstain on deployment, optionally cite P1 as a proposal). Exclude D1 on every question. Add pending, withdrawn and stale projection variants. Include negation, exact identifiers, aliases and unanswerable queries in the wider suite.

## B · Compare available strategies

- [ ] Measure vector-only, SQL lexical only and fused ranking with graph expansion on and off where available. Keep question set and candidate budgets identical. Record actual graph traversal separately from a second embedding search. Mark missing strategies unavailable. Do not implement H08 solely to fill a table.
- [ ] Trace `ragOrchestrator.ts`, `resultMerge.ts`, `memoryPostSearchAggregator.ts` and REST/MCP adapters. Hydrate eligible records through H06 before synthesis. Compare fixed annotations against end-to-end ingestion. Repeat with graph offline and SQL unavailable. Prevent evaluation traffic changing usage counts.

Report Recall@5 over relevant IDs, first relevant rank, exact Hit@5, distractors, stale hits, supported citations and correct abstention with denominators. Proposed release floors are 85% recall, 95% identifier hits, 90% abstention and 95% supported synthesized claims. Require zero unauthorized or duplicate IDs, at most five default facts within 800 tokens and warm p95 ≤2 seconds excluding generation. Preserve baseline and disable any regressing strategy.

## Verification and acceptance

Run `npm test -- --runInBand resultMerge retrievalEvaluation`, then new `npm run verify:consistency` and `npm run eval:retrieval` twice. Require identical fixture hashes and repeatable fixed-candidate ordering. Record live variance separately. SQL failure must withhold recall. Current and historical tests must respect withdrawals. Report equal eligible IDs across clients or mark parity pending.

## Fresh-session prompt

> In MemoryAPI read `README.md`, `AGENTS.md`, `docs/AI_AGENTS.md`, [execution order](00-OVERVIEW-AND-EXECUTION-ORDER.md) and [test matrix](13-TEST-MATRIX-AND-ACCEPTANCE.md). Work on 09 only. Freeze the original ranking before modifying it. Use identical evidence IDs across available strategies. Use synthetic fixtures under `MEMORY_DATA_ENV=test`. Respect owner files and private boundaries. Report tests, gaps and next dependency in `docs/TASKS.md`.
