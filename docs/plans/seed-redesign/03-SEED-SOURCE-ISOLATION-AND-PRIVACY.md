# 03 · Seed source isolation and privacy

**Prerequisites** — 01. Start A first, then finish B after 02

**Estimate** — 2–4 engineer-days

**Status** — Proposed. No implementation evidence yet.

## A · Deny unsafe paths before changing the corpus

- [ ] In `seedEnvironment.ts` call `assertCanWriteMemory` before source access. Replace implicit production selection with refusal until B and 12 readiness. Keep `seed:prod` manual only. Preserve unconditional `assertNotProduction` on reset and refresh.
- [ ] Centralize source selection for CLI, loader, graph examples, tests and evaluators. Quarantine the legacy seed until 11 approves its replacement. For tests use tiny independent fixtures. Dev/test may consume only approved public seed as stored and audited samples as draft. Deny private overrides. Never silently skip a required source.
- [ ] Validate every required input before refresh can reset anything. Bind preflight and execution to the same validated bytes and targets. Test denial without spawning a reset. Reject alternate direct loader calls that bypass policy.
- [ ] Update `AGENTS.md`, `docs/AI_AGENTS.md`, `README.md`, `.env.example` and [isolation spec](../../data-isolation-implementation-spec.md) together when changing runtime policy. Until then existing rules apply. Never use the current seed for an automated run.

## B · Preflight and privacy

- [ ] Add optional `MEMORY_PRIVATE_SEED_PATH` through `configService.ts`, required only for explicit private import. Keep paths out of examples and logs. Require an absolute existing regular file outside the checkout. Reject repository targets, symlinks resolving inside it, aliases of tracked fixtures, copied public fixtures and unapproved or mismatched private manifests. Validate source kind, owner review and file hash against separately controlled approval evidence. The file cannot attest to itself.
- [ ] Expose proposed `seed:preview` with no write path. Default to synthetic data. Private preview is operator-local only. Validate with 02 and return counts and issue codes. Delay dynamic imports of model and storage code until write preflight passes. Check resolved SQLite path, Qdrant URL and configured collection, Neo4j URI/database and HomeBase overrides against isolated targets.
- [ ] Coordinate H03 with `memoryAPI.ts`, `reviewAPI.ts`, `memoryMcpServer.ts`, standalone and hosted mounts. Deny unauthorized operator operations. Inspect `loggingService.ts`, RAG logs, report formatters, history, exceptions, provider traces and CI artifacts. Allowlist aggregate diagnostics. Disable history capture on imports/evals. Block private processing until retention, withdrawal and local model routing are verified.
- [ ] Add synthetic sentinel checks as proposed `verify:privacy`. Exercise stdout, stderr, reports, error responses and packages. Preserve backup review for already tracked artifacts.

On failure disable all affected sources. Never restore public production fallback.

## Verification and acceptance

Extend `seedEnvironment.test.ts` using injected environment descriptors, temporary synthetic files and client spies. Run `npm test -- --runInBand seedEnvironment configService`, then new `npm run verify:privacy`. Denied authorization must perform zero file reads. Missing, malformed, copied, stale or misrouted sources must construct zero clients. Preview performs zero writes. Test outbound denial and operator access independently in both hosts.

## Fresh-session prompt

> In MemoryAPI read `README.md`, `AGENTS.md`, `docs/AI_AGENTS.md`, [execution order](00-OVERVIEW-AND-EXECUTION-ORDER.md) and [test matrix](13-TEST-MATRIX-AND-ACCEPTANCE.md). Work on 03 only. Implement source denial first. Prove denial precedes reads and client construction, then integrate validation. Use synthetic fixtures under `MEMORY_DATA_ENV=test`. Respect owner files and private boundaries. Report tests, gaps and next dependency in `docs/TASKS.md`.
