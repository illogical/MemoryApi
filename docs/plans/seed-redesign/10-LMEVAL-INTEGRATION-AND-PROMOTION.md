# 10 · LMEval integration and promotion

**Prerequisites** — 07 and 08 for contract tests. Full reviewed suites for promotion

**Estimate** — 2–3 engineer-days

**Status** — Proposed. No implementation evidence yet.

## Ownership and parity

Read the [local ingestion plan](../2026-09-03-ingestion-prompt-refinement.md), [transport handoff](../2026-09-04-lmeval-transport-parity-handoff.md) and LMEval's September 03 professional evaluations, September 04 alignment and built-in suite plans, September 07 partial baseline and current task ledger. Later built-in suites and reporting do not establish MemoryAPI provenance or a working importer. Existing partial sweeps had call failures. Treat them as advisory.

- [ ] Define `memory-eval-snapshot.v1.schema.json` and `prompt-promotion-record.v1.schema.json` under `docs/evaluation/schemas/`. MemoryAPI owns promotion truth. LMEval owns measurement and its independent built-ins. Do not overwrite them or assign authority by suite name. Keep entity/retrieval evaluation local until a separately agreed extension.
- [ ] Add test-pinned `eval:export` and `eval:verify-snapshot`. Stage only reviewed synthetic artifacts in a local excluded directory. Reject private, pending, pilot or mixed data. Bind schema version, source commit, export time, corpus, split, taxonomy, prompt version, rendered messages, grounding, model identity, embedding configuration, transport and resolved inference settings. Hash exact component bytes with SHA-256. Verify every component on read. Keep scoring fields separate from model requests.
- [ ] In `modelClients.ts`, `configService.ts`, `taskModelRuntime.ts` and renderer tests compare exact ordered system/user messages, wrapper whitespace, mixed-case closing delimiter escaping, LMApi endpoint `/api/chat/completions/any`, temperature, max_tokens and finish reason. Baseline task settings are 0.3 and 50/100/150 tokens for category/tags/summary. Resolve at runtime. Direct Ollama flattens messages. Treat it as a separate profile. Verify a live synthetic round trip against an enabled routable model. Unit tests alone cannot certify matching deployments.
- [ ] Exchange staged snapshots and records through human review and commit only. No runtime calls between repositories or cross-repository writes. If the external importer is missing, document that dependency and stop transfer. Validate returned hashes, model build, judge qualification, metric intervals, slices and verdict against current inputs. Any mismatch expires the recommendation.

## Decision protocol

Freeze thresholds before viewing regression cases. Compare prompts on the incumbent, then models on the chosen prompt. Compare taxonomy on matched intents separately. Require complete successful phases, paired case flips and confidence intervals. No significant primary regression or critical safety failure. Reproduce headline metrics locally in test. Investigate discrepancies before proceeding.

Compare single-model and per-task warm and cold ingestion p95 on target hardware including swaps. Propose ≤10% p95 increase over incumbent, pending owner approval. Prefer a single model unless the split shows a reliable gain within budget. Return an advisory per-task report. Promotion requires a separate reviewed change. Revert by retaining the previous version and invalidating stale records.

## Verification and acceptance

Run `npm test -- --runInBand modelClients taskModelRuntime snapshotContract`. With approved synthetic suites run new `npm run eval:export` then `npm run eval:verify-snapshot`. Test altered bytes, schema mismatch, changed settings, private input, truncated output and incomplete runs. No automatic configuration write or outbound transfer is acceptable.

## Fresh-session prompt

> In MemoryAPI read `README.md`, `AGENTS.md`, `docs/AI_AGENTS.md`, [execution order](00-OVERVIEW-AND-EXECUTION-ORDER.md) and [test matrix](13-TEST-MATRIX-AND-ACCEPTANCE.md). Work on 10 only. Implement the MemoryAPI snapshot exporter and advisory record verifier. Do not change another repository or promote a candidate. Use synthetic fixtures under `MEMORY_DATA_ENV=test`. Respect owner files and private boundaries. Report tests, gaps and next dependency in `docs/TASKS.md`.
