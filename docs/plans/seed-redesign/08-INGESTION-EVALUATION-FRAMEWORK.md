# 08 · Ingestion evaluation framework

**Prerequisites** — 05 and 07 pilot

**Estimate** — 2–4 engineer-days

**Status** — Proposed. No implementation evidence yet.

## H07 measurement

The existing `evaluateCategorization.ts`, `evaluateTagging.ts` and `evaluateEntityExtraction.ts` read the seed directly. Entity evaluation filters out all-empty inputs and omits per-field negatives in aggregation. `eval:aggregation` measures post-search output, leaving ingestion summaries unscored.

- [ ] Refactor `baseEvaluator.ts` and the three scripts around 07 manifests and one argument parser. Preserve existing npm entry points. Resolve CLI overrides consistently, including package defaults, and print effective nonsecret settings. Add `evaluateSummary.ts` and a test-only `eval:ingestion` runner.
- [ ] Capture one trace per case, task, model and repetition. Include input hash, template and vocabulary versions, transport, model build, temperature, token ceiling, finish reason, parse outcome, retry count, fallback, timings and resource availability. Derive first-attempt and final scores from the same trace. Separate invalid output, truncation and transport failure. Keep raw text in memory by default. Export aggregate metrics and opaque synthetic IDs only.
- [ ] Run content-only enrichment separately from reviewed fixed-label retrieval and end-to-end raw ingestion. Exclude tests from feedback, reminders and usage counters. Compare a frozen incumbent to one changed factor per run. Report median and p95 latency, model load/swap overhead, throughput, retries, failures and token usage.
- [ ] For each field score all explicitly annotated cases. Empty/empty counts as exact match. Predictions on known empties contribute false positives. Exclude missing gold from that field, report its count. Use pooled TP/FP/FN for micro scores, report unsupported denominators as unavailable. Keep failures in attempted totals. Report strict preferred-label accuracy separately from accepted alternatives.

## Proposed promotion gates

| Task | Report and minimum |
|---|---|
| Classification | Accuracy, majority and confusion matrix. Macro F1 ≥0.90, all class recall ≥0.80, raw format 100%, zero invalid labels |
| Tags | Precision and recall by group, micro F1 ≥0.85, macro label F1 ≥0.70, exact set ≥0.60, zero invalid labels |
| Tools and projects separately | Precision, recall, exact set, F1 ≥0.85 and empty-case false positives ≤5% per field |
| Summary | Score required facts, protected details, brevity, contradictions and inventions. Median ≥4.2/5 overall and ≥4.5 faithfulness, zero critical unsupported claims and full format compliance |

Use deterministic checks and human adjudication for paraphrases. For scored judge runs require an independently qualified judge, three passes at temperature zero and median scores. No self-judging. No hosted private judging. Missing qualification blocks promotion. Preserve the incumbent if results fail.

## Verification and acceptance

Run `npm test -- --runInBand evaluator` with hand-computed matrices, empty cases, invalid first response followed by recovery, truncation and provider timeouts. After safe source changes run category, tagging, entities, summary and ingestion commands in 13. Require reproducible denominators and no gold in requests. A partially successful campaign cannot select a winner.

## Fresh-session prompt

> In MemoryAPI read `README.md`, `AGENTS.md`, `docs/AI_AGENTS.md`, [execution order](00-OVERVIEW-AND-EXECUTION-ORDER.md) and [test matrix](13-TEST-MATRIX-AND-ACCEPTANCE.md). Work on 08 only. Measure first attempts and recovery independently with synthetic inputs. Leave production prompts unchanged. Use synthetic fixtures under `MEMORY_DATA_ENV=test`. Respect owner files and private boundaries. Report tests, gaps and next dependency in `docs/TASKS.md`.
