# 04 · Import identity and recovery

**Prerequisites** — 03B, 05, 09A and H05. Implement alongside H06

**Estimate** — 3–5 engineer-days

**Status** — Proposed. No implementation evidence yet.

## One durable import path

Use [H05–H06](../2026-12-11-memoryapi-implementation-handoff.md) for identity, queue and projections. Do not create competing revision tables. Start from `sqlService.ts`, `reviewMemoriesService.ts`, `migrateMemoryStatuses.ts`, `public/app.js` and the loader.

- [ ] Deploy a compatible pending reader for legacy New and draft plus a draft writer before any status migration. Preserve tools, projects, source dates and revision. Reject failed-save approval, stale edits, double commit and deleted records. Rehearse on synthetic copies.
- [ ] Link each approved sidecar row by stable source namespace and opaque source ID to one UUID. Never use position or mutable text as identity. Preserve valid existing UUIDs and legacy aliases. Quarantine ambiguous mappings. Persist batch ID, source hash, prior revision, resulting revision, review and import time. Original effective date remains separate.
- [ ] Preflight the entire batch. Within each SQL transaction store the source mapping, current memory, revision, batch status and durable projection jobs together. Enforce unique source identity and unique work per UUID, revision and destination. Atomicity is per record. Report partial completion and resume by batch.
- [ ] Unchanged input is a no-op even after a local correction. Changed input requires reviewed predecessor and matching current revision. Conflicts, withdrawn rows and unlinked duplicates require adjudication. Omission never means deletion.
- [ ] In `memoryRAGSystem.ts`, `ragOrchestrator.ts`, `vectorService.ts` and `graphService.ts`, process work idempotently, discard stale jobs and surface bounded retry exhaustion. Keep graph optional. Remove obsolete relationships on replay. Never deliver reminders.
- [ ] Share eligibility across REST, MCP, bulk, aliases, summaries and search. Recheck current approved, nondeleted, permitted SQL evidence before return or synthesis. Refuse recall when SQL cannot verify. Historical evidence requires explicit historical intent and continuing permission. Test stale projections after withdrawal.

## Import sidecar and review

Generate a pending sidecar from a validated file without modifying its rows. Record schema version, source kind, file digest and an opaque namespace. Each entry has a generated source ID, content digest, digest of the full annotated row, optional original date and predecessor, review state and approval reference. Preserve IDs across reordering by matching unique unchanged row digests. Require explicit owner linkage for changed rows. Do not guess identity using similarity. Reconfirm approvals when bytes change. Keep private sidecars outside the checkout. The benchmark manifest in 07 is a separate artifact and cannot authorize imports.

## Migration and undo

Record read-only preflight counts and unresolved mappings. Back up before migration and rehearse restore to separate stores. Undo one batch by appending compensating revisions only where its resulting revision remains current. Withdraw new rows, restore prior content for updates and reproject. Report intervening edits as protected conflicts. Never restore an old database over later edits.

## Verification and acceptance

Add importRecovery and reviewTransition Jest suites. Run `npm test -- --runInBand importRecovery reviewTransition ragOrchestrator` and new `npm run verify:consistency` from 09. Interrupt before and after SQL commit and between projections. Replay concurrently and out of order. Require one UUID, no duplicate tasks, visible failures, successful graph-offline core operations and zero resurrection after rollback.

## Fresh-session prompt

> In MemoryAPI read `README.md`, `AGENTS.md`, `docs/AI_AGENTS.md`, [execution order](00-OVERVIEW-AND-EXECUTION-ORDER.md) and [test matrix](13-TEST-MATRIX-AND-ACCEPTANCE.md). Work on 04 only. Rehearse import, interruption, reconciliation and undo in disposable test stores only. Use synthetic fixtures under `MEMORY_DATA_ENV=test`. Respect owner files and private boundaries. Report tests, gaps and next dependency in `docs/TASKS.md`.
