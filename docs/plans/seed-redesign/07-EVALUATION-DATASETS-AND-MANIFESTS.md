# 07 · Evaluation datasets and manifests

**Prerequisites** — 02, 03B

**Estimate** — 2–3 engineer-days

**Status** — Proposed. No implementation evidence yet.

## Separate runtime data and ground truth

Use [annotation rules](../../evaluation/annotation-guide.md). Add typed manifests and schemas under `src/evals`, with versioned synthetic datasets under `src/evals/datasets/v1/`. The default suite must never open legacy seeds, a live database or a private file.

- [ ] Join immutable case ID to exact source content hash, corpus and taxonomy version, family ID, split, review state, slices and task. Store expected labels, acceptable alternatives with rationale, tools, projects, required facts, protected tokens, forbidden claims, evidence IDs, exclusions, temporal intent and expected abstention as applicable. Keep import UUID mapping separate. Reject missing sources, changed hashes, duplicate IDs and conflicting judgments.
- [ ] Generate candidates only from explicitly supplied approved synthetic inputs. Default to pending. A correction creates a new linked candidate. Retain prior versions. No automatic approval or modification of the seed. Keep private source identifiers and provenance out of public manifests.
- [ ] Group related narratives, paraphrases, twins, updates and questions before splitting. Reserve prompt examples separately. Compare exact hashes, normalized text and local semantic neighbours across splits and examples. Require human review of flagged pairs. A missing semantic scan blocks freezing. Keep locked cases inaccessible to tuning and refinement.
- [ ] Start with a proposed 32 fictional test memories covering four per category, at least eight each with tools, projects and known negatives, four multi-project examples and three correction chains. Coverage may overlap. Use 50 or more questions with at least ten locked. This fixture pack is independent of the owner's seed.
- [ ] Add test-pinned `eval:validate` and separate pilot versus promotion profiles. Pilot tests may use incomplete coverage. Promotion rejects pending cases, leaked families, stale versions or missing fields.

| Full v1 suite | Calibration | Regression | Additional requirement |
|---|---:|---:|---|
| Category | 48 | 16 | Eight per class, two held out per class |
| Tags | 54 | 18 | At least two positives per v1 tag |
| Summary | 27 | 9 | Twelve each short, medium and long |
| Entities | By family | By family | Explicit negative and positive support for each field |

Reuse reviewed cases across tasks only within the same split. Freeze input hashes and assignment before comparison. Invalidate contaminated versions and rebuild a fresh untouched holdout.

## Verification and acceptance

Run `npm test -- --runInBand evaluationManifest` and new `npm run eval:validate`. Include stale references, contradictory evidence, duplicate family across splits and paraphrased prompt overlap. Verify immutable input hashes and that inference receives no gold metadata. Reject pilot-only evidence for promotion.

## Fresh-session prompt

> In MemoryAPI read `README.md`, `AGENTS.md`, `docs/AI_AGENTS.md`, [execution order](00-OVERVIEW-AND-EXECUTION-ORDER.md) and [test matrix](13-TEST-MATRIX-AND-ACCEPTANCE.md). Work on 07 only. Build the manifest validator and synthetic pilot. Keep owner approval and split locking separate. Use synthetic fixtures under `MEMORY_DATA_ENV=test`. Respect owner files and private boundaries. Report tests, gaps and next dependency in `docs/TASKS.md`.
