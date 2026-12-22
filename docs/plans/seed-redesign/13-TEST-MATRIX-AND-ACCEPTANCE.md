# 13 · Test matrix and acceptance

**Prerequisites** — Read before every work item

**Estimate** — 1–2 across plans engineer-days

**Status** — Proposed. No implementation evidence yet.

## Execution rules

Use [agent safety rules](../../AI_AGENTS.md) and [unit test plan](../../unit-test-plan.md). Put isolated tests under `src/__tests__/unit/` and mount tests under `src/host/__tests__/`. Use mock clients, in-memory SQLite or disposable files first. For live work independently verify effective targets including host overrides before connecting. Pass configured Qdrant collection and Neo4j URI/database. No automated production clients, resets, real reminders or tests on legacy personal rows.

All tests/evals require `MEMORY_DATA_ENV=test`. Pin new commands with cross-env, eval run type for evaluators, and `assertTestEnvironment` before service imports. Apply `assertCanWriteMemory` for writes and `assertNotProduction` for destructive operations. Keep production authorization unset. Use injected descriptors for production denials. Avoid direct script launches that bypass package settings.

## Test matrix

Each row is a release blocker for its work item. A missing service leaves live verification pending. Quality misses block promotion only unless they expose hidden or unsupported evidence.

| Plan | Arrange and exercise | Required result |
|---|---|---|
| 01–03 | Mock clients, unauthorized caller, malformed input, path alias, copied fixture, refresh denial | No client construction or reset. Unauthorized write reads no files |
| 02 | Synthetic positives, blank fields, unknown labels, contradictory status, duplicate, invalid JSON | Indexed safe errors, unchanged bytes |
| 03 | Inject marker into errors, prompts, history, reports and packaged assets | No marker outside authorized input. Both mounts deny unauthorized routes |
| 04 | Mixed pending states, failed save, stale revision and deleted row | Queue visible, no stale approval or recall |
| 04 | Interrupt SQL and each projection, retry concurrently, undo after edit | One identity, no loss or duplicate projection, correction protected |
| 05 | Nine entity combinations, explicit tags, blank drafts, changed vocabulary | Correct call counts and metadata, content embedding, no stale cache |
| 06–07 | Map aliases and reverse merges, tamper hashes, split twins, missing evidence | Exact reversal, freeze rejected on leakage or invalid gold |
| 08 | Empty negatives, invented entities, malformed responses, lost qualifiers | Hand-calculated metrics and separate raw/recovered outcomes |
| 09 | Temporal queries, stale indexes, unavailable graph and SQL | Correct temporal scope, fallback without graph, no recall without SQL |
| 10 | Mutate model, transport, prompt, judge, schema or completion state | Transfer refused. No promotion or cross-repo writes |
| 11 | Approved synthetic repeat load and artifact audit | Stable counts, no draft exposure or private release artifacts |
| 12 | Offline preview, blocked egress, staged rollback and restore | No preview side effects, retained later edits, production still disabled |

## Commands existing at 393551a

Run offline checks after ensuring test fixtures and configuration are isolated. Run the build before distribution verification.

```sh
npm test -- --runInBand
npm run build
npm run verify:distribution
npm run typecheck:host
npm run build:host
MEMORY_DATA_ENV=test npm run verify:data-isolation
```

The isolation command verifies configuration only. Existing `npm run eval:category`, `npm run eval:tagging`, `npm run eval:entities` and `npm run eval:aggregation` specify model/provider defaults. Defer until safe inputs, effective model settings and isolated services are verified. Defer `npm run seed:test` until 11. Never run refresh as a preflight.

## Proposed commands, unavailable at baseline

| Owner | Command | Expected effect |
|---|---|---|
| 02 | `npm run seed:validate` | Pure synthetic contract validation |
| 03 | `npm run seed:preview`, `npm run verify:privacy` | Offline counts and sentinel checks |
| 07 | `npm run eval:validate` | Manifest and overlap gates |
| 08 | `npm run eval:summary`, `npm run eval:ingestion` | Grounded summaries and pipeline comparison |
| 09 | `npm run verify:consistency`, `npm run eval:retrieval` | Read-only comparison and isolated retrieval run |
| 10 | `npm run eval:export`, `npm run eval:verify-snapshot` | Local staging and validation only |

Focused Jest names in other plans include future test suites. Confirm Jest selected the intended cases. A zero-test run cannot satisfy a gate.

## Verification and acceptance

- [ ] Record revision, date, work item, environment class, command, synthetic fixture version, passed/failed/skipped counts, unresolved risks and rollback result.
- [ ] Keep evidence in [the task log](../../TASKS.md) with sanitized summaries. Mark unit, live, hosted and owner evidence independently.
- [ ] Restore the last safe version on safety failures and retain denials. Never substitute a passing mock result for a live gate.

## Fresh-session prompt

> In MemoryAPI read `README.md`, `AGENTS.md`, `docs/AI_AGENTS.md`, [execution order](00-OVERVIEW-AND-EXECUTION-ORDER.md) and this matrix. Work on 13 only. Run only applicable safe checks, record skipped checks explicitly and reconcile completion evidence. Use synthetic fixtures under `MEMORY_DATA_ENV=test`. Respect owner files and private boundaries. Report tests, gaps and next dependency in `docs/TASKS.md`.
