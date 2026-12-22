# 00 · Overview and execution order

**Prerequisites** — Start here

**Estimate** — 0.5 engineer-days

**Status** — Proposed. No implementation evidence yet.

A new coding session can complete the infrastructure without either owner file. The first milestone is **blocking unsafe reads and writes**. The last is a tested private import procedure. Production import is a separate operator decision.

## Work order and checklist

- [ ] [01 · Current state and conflicts](01-CURRENT-STATE-AND-CONFLICTS.md) — 00.
- [ ] [03 · Seed source isolation and privacy](03-SEED-SOURCE-ISOLATION-AND-PRIVACY.md) — 01. Start A first, then finish B after 02.
- [ ] [02 · Dataset contracts and validation](02-DATASET-CONTRACTS-AND-VALIDATION.md) — 01 and 03A.
- [ ] [07 · Evaluation datasets and manifests](07-EVALUATION-DATASETS-AND-MANIFESTS.md) — 02, 03B.
- [ ] [09 · Retrieval and graph evaluation](09-RETRIEVAL-AND-GRAPH-EVALUATION.md) — 07 pilot for A. H06 for B. H08 only after measured failures.
- [ ] [05 · Ingestion and entity handling](05-INGESTION-AND-ENTITY-HANDLING.md) — 02 and 03B. Capture incumbent behavior before changing it.
- [ ] [04 · Import identity and recovery](04-IMPORT-IDENTITY-AND-RECOVERY.md) — 03B, 05, 09A and H05. Implement alongside H06.
- [ ] [06 · Taxonomy analysis and versioning](06-TAXONOMY-ANALYSIS-AND-VERSIONING.md) — 02 for research. 08–10 for adoption evidence.
- [ ] [08 · Ingestion evaluation framework](08-INGESTION-EVALUATION-FRAMEWORK.md) — 05 and 07 pilot.
- [ ] [10 · LMEval integration and promotion](10-LMEVAL-INTEGRATION-AND-PROMOTION.md) — 07 and 08 for contract tests. Full reviewed suites for promotion.
- [ ] [11 · Dataset onboarding and release](11-DATASET-ONBOARDING-AND-RELEASE.md) — 02–05, 07–09A and owner-supplied public file. 10 for promotion only.
- [ ] [12 · Private import readiness](12-PRIVATE-IMPORT-READINESS.md) — 03–05, 11, H03–H06 for readiness. Synthetic rehearsal can start after 04.
- [ ] [13 · Test matrix and acceptance](13-TEST-MATRIX-AND-ACCEPTANCE.md) — Read before every work item.

1. After 01, land 03A's denial rules. Build 02, then complete 03B. Keep the old personal corpus disabled even in dev/test.
2. Freeze 07's pilot and 09A's original retrieval behavior before the H05/H06 changes. Run 05 and 06 research independently after their prerequisites. Use the existing H05 identity work for 04. Complete 09B after H06.
3. Develop 08 and 10 with synthetic contract tests. Run 11 when the owner supplies the public file. Full-scale benchmark adjudication and promotion can follow onboarding. A successful onboarding never selects a model.
4. Use 13 throughout. Record each subphase separately in [the task checklist](../../TASKS.md). Allow roughly 20–35 engineering days excluding shared H work, owner review, corpus preparation and model runs.

## How to start a separate session

> Read `docs/plans/seed-redesign/00-OVERVIEW-AND-EXECUTION-ORDER.md` and its linked test matrix. Complete 01 as a read-only audit, then implement 03A only. Do not wait for the two owner datasets. Prove the denied paths with injected test fixtures. Record the tests and any remaining risk. Hand off 02 next.

Use one reviewable change per subphase. The plans describe future behavior. Until the policy change lands, follow current repository safety rules. Do not copy private source material into issues, prompts, commit messages or evidence logs.

| Subphase | Commit and date | Test environment and commands | Result, limitations and undo evidence | Next item |
|---|---|---|---|---|
| Planning | Baseline 393551a | Source inspection only | Runtime unverified | 01 |

## Ownership and decisions

Matt writes and corrects both files using the [authoring guide](../../evaluation/memory-authoring-guide.md). Only reviewed synthetic content belongs in the public seed. Keep production input, approval records, private reports and backups outside the repository. A coding assistant may create small independent synthetic test fixtures and fictional retrieval scenarios. Never manufacture owner rows, edit them to pass validation, copy private examples into tests or infer permission from a memory.

| Owner decision | Default until decided |
|---|---|
| Release scope and historical exposure | Block publication pending separate review. No history rewrite or untracking |
| Public and private corpus size | No row quota. Report coverage separately from validity |
| Ambiguous labels and split approvals | Exclude unresolved cases from gold |
| Shared vocabulary and benchmark ownership | Keep v1. Require separate human coordination of any external change |
| Latency and quality budgets | Use 08–10 proposals for calibration. Freeze approved gates before holdout |
| Production access or import | Disabled. Requires separate explicit authorization |

Keep R1 routing, R2 usage scoring, automatic capture, UI redesign and broad ranking rewrites outside this work. Reuse [December milestones](../2026-12-11-memoryapi-implementation-handoff.md) and [daily-value research](../2026-12-21-daily-value-roadmap.md).

## Verification and acceptance

Check `git status --short` and `git rev-parse HEAD`. Each assigned task must have a named owner, an available synthetic input and a verifiable exit. If dependencies drift, update this index before resuming. No data migration.

## Fresh-session prompt

> In MemoryAPI read `README.md`, `AGENTS.md`, `docs/AI_AGENTS.md`, this overview and [test matrix](13-TEST-MATRIX-AND-ACCEPTANCE.md). Work on 00 only. Reconcile the task list and select the first unblocked work item. Use synthetic fixtures under `MEMORY_DATA_ENV=test`. Respect owner files and private boundaries. Report tests, gaps and next dependency in `docs/TASKS.md`.
