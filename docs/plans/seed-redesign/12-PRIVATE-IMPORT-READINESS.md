# 12 · Private import readiness

**Prerequisites** — 03–05, 11, H03–H06 for readiness. Synthetic rehearsal can start after 04

**Estimate** — 1–2 engineer-days

**Status** — Proposed. No implementation evidence yet.

## Deliver an operator runbook and synthetic rehearsal

Implement no automatic import on startup. Use 03's isolated source policy and 04's batch service. Keep the private file, provenance, approval manifest, backups, local reports and any private test snapshot outside Git. The coding session uses a synthetic stand-in only.

| Stage | Required evidence | Stop condition |
|---|---|---|
| Access | H03 authentication, separate operator identity, denied direct writes, export and bulk access, restricted network exposure on both mounts | Any bypass or unverified deployment |
| Privacy | Local model and embedding routes including fallback verified with outbound calls blocked, redacted logs and reports, history retention and withdrawal checked | Unapproved endpoint or sentinel leak |
| Recovery | H05 queue rehearsal, H06 eligibility, protected backup and restore to isolated stores, stable identity reconciliation | Ambiguous mappings, missing revisions or failed restore |
| Preview | Complete approved sidecar, exact bytes, counts of new, unchanged, conflicting and blocked records | Stale approval, unresolved conflict or changed targets |
| Decision | Owner reviews summary and separately authorizes an identified batch. Existing production opt-in also required | No authority, wrong batch or changed hash |

- [ ] Provide offline validation separately from any later operator-only comparison with existing state. Offline preview can only report file counts. Compute new, unchanged and conflicting counts against an approved read-only snapshot or a separately authorized read-only inventory. Never open live stores from preview.
- [ ] Rehearse a small canary, then a second batch and replay. Check counts, projection watermarks, pending jobs, graph-offline behavior, no reminders, withdrawal and recall across clients. Stop on unexpected writes, duplicates, hidden hits or degraded verification.
- [ ] Rehearse compensating undo and re-check all stores. Verify that an intervening correction survives. Preserve redacted evidence for operator review.
- [ ] Document a separate optional private evaluation profile. Require a reviewed local snapshot, dedicated test targets, local-only inference, private output, no CI, hosted judge, external transfer or usage counters. Never connect automated evaluation to production. R4 corrections remain private candidates until adjudicated.

The future operator must repeat checks on actual targets before any real operation. No production command is part of this assignment.

## Verification and acceptance

Run `npm test -- --runInBand privateReadiness importRecovery` and the synthetic preview, privacy and consistency checks in 13. Require zero network or storage calls from offline preview and zero external delivery during rehearsal. Mark synthetic readiness, actual deployment verification and production authorization separately.

## Fresh-session prompt

> In MemoryAPI read `README.md`, `AGENTS.md`, `docs/AI_AGENTS.md`, [execution order](00-OVERVIEW-AND-EXECUTION-ORDER.md) and [test matrix](13-TEST-MATRIX-AND-ACCEPTANCE.md). Work on 12 only. Rehearse the runbook with synthetic data. Stop before real private access or production operations. Use synthetic fixtures under `MEMORY_DATA_ENV=test`. Respect owner files and private boundaries. Report tests, gaps and next dependency in `docs/TASKS.md`.
