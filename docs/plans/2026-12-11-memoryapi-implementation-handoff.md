# MemoryAPI implementation and verification handoff

**Starting point:** 11 December 2026, documentation commit `8948e28`. Recheck the current checkout before assuming a defect still exists. This is a work order. The checkboxes begin open.

## Paste this into a fresh coding session

> Work in the MemoryApi repository. Read AGENTS.md and README.md, then follow docs/plans/2026-12-11-memoryapi-implementation-handoff.md. Implement and verify the first unfinished work item whose dependencies are met. Start with H01 if there is no progress record. Read its linked sources and tests. Reproduce the failure, make the smallest complete fix, run the focused tests and the common checks, then record evidence and update the checkbox. Continue in order while the work is safe and verifiable. Preserve unrelated edits. Use synthetic test data only. Do not run production changes, reset shared stores, send reminders, replace OpenViking or expose a public endpoint. If a dependency is unavailable, record exactly what remains unverified, continue independent checks and leave a precise resume point. Finish with changes, test counts, limitations and the next item.

## What success looks like

Hermes proposes a project decision on explicit request. A person reviews it once. A fresh Hermes session and the user's coding agents retrieve the same current fact with a source ID. An approved correction replaces it. Withdrawal makes it unavailable everywhere even while an index is stale. An unrelated question produces no fabricated answer.

**Decisions already made**

- Hermes keeps OpenViking as its external provider. Add MemoryAPI through MCP alongside it. Teach tool use through instructions and examples. No training, transcript import or provider replacement in this release.
- Hermes, VS Code Copilot, Claude Code and Codex have **equal recall access to all approved personal memories**. Each gets its own revocable credential. Proposal and administration rights are separate. No implicit project filter. Optional MCP profiles are M9.
- SQLite becomes authoritative after reconciliation. Keep Qdrant for semantic search, add SQLite FTS5 for exact and lexical matches and leave Neo4j optional. Keep normal recall independent of generative inference.
- Private LAN or Tailnet only. A remote model can still receive returned text. Qualify clients with synthetic data before any personal rollout.

## Reading order

Read the first three rows before editing. For later items read the matching row just before starting that work. Resolve conflicts in favor of the user's instructions, repository safety rules and current verified behavior. Use the audit for evidence, the roadmap for the intended interfaces and this handoff for sequencing. Older design documents contain historical assumptions.

| When | Required sources and purpose |
| --- | --- |
| Every session | [Repository instructions](../../AGENTS.md), [README](../../README.md), [data safety](../AI_AGENTS.md). Check the working tree and any newer instructions. |
| Before choosing work | [Audit A1–A11](../evaluation/2026-12-11-project-audit.md) and [roadmap M0a–M9](./2026-12-11-personal-memory-rag-and-agent-integration.md). Read the entire relevant milestone, including its exit criteria. |
| Before tests or store access | [Unit test plan](../unit-test-plan.md), [isolation specification](../data-isolation-implementation-spec.md), [npm scripts](../../package.json), [configuration](../../src/services/configService.ts) and [guards](../../src/services/memoryEnvironmentService.ts). |
| H01–H03 | [HomeBase adapter plan](./homebase-integration-plan.md), [host model routing](./homebase-model-provider-fix.md), [Dockerfile](../../Dockerfile), [API Compose](../../docker-compose.yml), [database Compose](../../docker-compose.databases.yml) and [environment template](../../.env.example). |
| H04–H07 | [Ingestion workflow](../ingestion/clean-slate-ingestion-plan.md), [SQL background](../sql_integration_summary.md), [metadata cleanup](../metadata-cleanup.md), [synchronization](../rag-improvement/05-DATABASE-SYNC.md) and [stale memory](../rag-improvement/09-STALE-MEMORY-MANAGEMENT.md). Treat reset examples as background only. |
| H07 | [Prompt plan](./2026-09-03-ingestion-prompt-refinement.md), [findings](../evaluation/prompt-refinement-findings.md), [validation and retry](../llm-response-validation-and-retry.md) and [LMEval transport parity](./2026-09-04-lmeval-transport-parity-handoff.md). Read the paired LMEval plans named in AGENTS.md if changing message shape or inference parameters. |
| H08–H09 | [RAG overview](../rag-improvement/00-OVERVIEW.md), [prior roadmap](../rag-improvement/08-IMPROVEMENT-ROADMAP.md), [multi-source defects](./multi-source-result-quality-plan.md), [fusion](../rag-improvement/03-RERANKING-AND-MERGING.md), [embeddings](../rag-improvement/06-EMBEDDING-MODEL-GUIDE.md), [aggregation limits](../rag-improvement/aggregation-refinement-plan.md) and [previous merge design](../graph%20post-search%20aggregation/GRAPH_VECTOR_MERGING_GUIDE.md). |
| H10–H12 | [Current tool server](../../src/app/memoryMcpServer.ts), [current agent skill](../../.github/skills/semantic-memory/SKILL.md) and roadmap M4–M6. Follow its official MCP, Hermes, OpenViking and client references. Check the installed versions before copying any example. |

## Preflight and common checks

Use Windows PowerShell per AGENTS.md. Run from the repository root. Run the test suite in a **disposable clean checkout** when possible. The repository tracks SQLite files. A test environment label alone does not make those files disposable. Never overwrite a developer's dependency tree with `npm ci`. Use it in the clean checkout with the committed lockfile. Do not copy personal .env files or data into test fixtures.

```powershell
git status --short --branch
git log -1 --oneline
node --version
npm.cmd --version
$env:MEMORY_DATA_ENV = 'test'
$env:MEMORY_ALLOW_PRODUCTION_WRITES = 'false'
npm.cmd ls --depth=0
```

Before a script imports SQL or constructs services, verify the resolved paths, collection and graph target. Use `assertTestEnvironment()` for tests and evaluations, `assertNotProduction()` for destructive operations and `assertCanWriteMemory()` for writes. Enforce guards before side effects, including import-time initialization. Use configuration-derived store targets. Use in-memory SQL or an isolated temporary DB, mocked HTTP and model clients and disposable database volumes. Never modify curated seeds. Do not run seed, reset, refresh or live migration commands as part of this handoff. Migrations are tested on disposable fixtures.

**Record the starting baseline and repeat after each item.** Run each line separately and record its exit code. PowerShell can continue after native command failures. A passing final command does not clear an earlier failure.

```powershell
npm.cmd run verify:data-isolation
npm.cmd test -- --runInBand
npm.cmd run build
npm.cmd run typecheck:host
npm.cmd run build:host
git diff --check
git status --short
```

For focused tests use `npm.cmd test -- --runInBand --runTestsByPath src/host/__tests__/adapter.test.ts`, substituting the actual test file. An unchanged baseline failure may be documented while fixing another item. All required checks must pass for release. Never mark a mocked test as live evidence.

At audit time the installed tree passed 118/120 tests. The isolated lockfile control passed 119/120 and both TypeScript checks. It reused the existing native SQLite binding. Recheck with a normal clean install. The remaining adapter mismatch involved the injected tags path. The local Neo4j test depended on a URI from .env. Starting Docker alone cannot fix either assertion.

## Implementation queue

For each item add a failing test first where practical. Keep one behavior change per reviewable diff. Check the box only after its verification passes. Update the evidence log below. H01–H03 correspond to M0a. H04 captures M0 before ranking changes. H05–H07 address M1. H08–H12 implement M2–M6.

### H01 — Reproducible builds and startup · A6, A11

- [x] **H01** Start with [package scripts](../../package.json), [standalone entry](../../src/app/server.ts), [adapter](../../src/host/adapter.ts), [config tests](../../src/__tests__/unit/configService.test.ts) and [adapter tests](../../src/host/__tests__/adapter.test.ts).
- Isolate environment defaults in tests and restore them afterward. Assert the actual injected tags path as well as SQL, prompt and model paths. Keep strict route ID validation. Align dependency versions and types. Adapt [Qdrant search](../../src/services/vectorService.ts) to the supported query response and test conversion of IDs, scores and payloads. Preserve category filters.
- Keep TypeScript checking explicit. Bundle the standalone ESM entry to the path used by npm start and Docker. Keep the HomeBase output separate. Package public assets, prompts and runtime vocabulary. Use the lockfile in the image. Add a clean-install CI job with the common checks and a separate open-handle diagnostic.
- **Verify** a clean install passes all checks without a developer .env. Test that the compiled entry imports without binding a port or opening real stores. Run compiled and image startup using isolated test configuration after H02 protections are in place. A successful bundle alone does not pass the startup check. Track the joint startup check under H03.

### H02 — Guard data and outbound effects · A4, A5

- [x] **H02** Inspect [SQL startup](../../src/services/sqlService.ts), [scripts](../../src/scripts/), [seed loader](../../src/services/seedMemoryLoader.ts), [reminders](../../src/services/reminderService.ts) and the orchestrator.
- Remove import-time schema changes. Move schema upgrades into explicit versioned transactions, preserving legacy data. Guard status and timestamp migrations and the graph example. Remove automatic production opt-in from the npm script. Propagate partial seed failures. Disable runtime seed append in both server and UI.
- Default reminders to off. Suppress nonproduction, fixture, replay, index rebuild and placeholder-token delivery. Keep actual reminder delivery separate from indexing. Exclude runtime files from images and future tracking. Inventory existing tracked files by path only. Leave actual owner data and Git history untouched.
- **Verify** with spies that rejected operations make zero file, DB and network calls. Simulate production policy with pure guard functions and mocks only. Assert test reminders never call fetch and repeated indexing never creates a task. A failing fixture must return a failure count and nonzero command status.

### H03 — Separate trusted operations and prove readiness · A4, A6–A8

- [ ] **H03** Check [REST routes](../../src/app/memoryAPI.ts), [review routes](../../src/app/reviewAPI.ts), [model clients](../../src/services/modelClients.ts) and [logging](../../src/services/loggingService.ts).
- Bind development access to loopback by default. Restrict direct CRUD, review, export and administration to authenticated operators. Keep the review UI usable via that operator boundary. Reject unbounded inputs. Redact raw personal text and tokens across logs, errors, history and reports. Document retention and withdrawal of derived copies.
- Give dependency calls deadlines. Validate model identity, dimensions and index compatibility. Report SQL, vector, optional graph, embedding and inference capabilities separately. Keep graph failures out of required startup and write paths. Test container service addresses independently of host loopback.
- **Verify** compiled start, isolated Docker application startup and HomeBase mount, readiness and shutdown. Check `/api/status` and `/api/status/model-provider` under the correct mount prefix. Assert response flags, not just HTTP 200. Verify operator access works, ordinary clients cannot bypass review, no raw fixture marker appears in diagnostics and an offline graph does not block core service.

### H04 — Freeze a measurement baseline · M0, A9–A10

- [ ] **H04** Extend [semantic evaluation](../../src/scripts/evaluateSemanticQueries.ts) with a guarded test-only `eval:retrieval` package command. This command is a deliverable and does not exist at the initial baseline. Keep the existing evaluators working.
- Build a read-only consistency checker without importing application singletons. Compare mapped IDs, status, revision, timestamps, hashes and missing projections on test fixtures. Report ambiguous conflicts without rewriting anything.
- Create at least 50 versioned synthetic questions with expected IDs, required facts, prohibited facts and abstentions. Freeze a development/held-out split before tuning. Save source revision, model identity, embedding dimensions, fixture hash, settings, hit IDs, response tokens and timings. Record original ranking results twice before replacing the merge. Keep fixtures and reports free of personal content.
- **Verify** equal fixture hashes and deterministic candidate ordering across repeats. Compare store fingerprints before and after the checker. Capture live measurements only with isolated test services. If unavailable, preserve the old ranking function as a test-only baseline, record deterministic results and keep live comparison pending.

### H05 — Repair review and identity · A1–A3

- [ ] **H05** Start in [review service](../../src/services/reviewMemoriesService.ts), [review UI](../../public/app.js), [status enum](../../src/models/memoryStatus.ts), [SQL service](../../src/services/sqlService.ts) and [status migration](../../src/scripts/migrateMemoryStatuses.ts).
- Reproduce the audit's queue defect with stub extraction. Support pending legacy New rows during transition, write draft, and migrate the reader and writer together. Only pending nondeleted records can be edited or approved through the queue. Require successful save and matching revision before commit. Preserve tools, projects, creation time and provenance. Render suggestions as text.
- Add stable external UUIDs, internal row IDs, legacy aliases, revisions, supersession and synchronization state. Preserve valid UUIDs, quarantine unknown or conflicting mappings and never infer approval from index presence. Test forward migration and rollback on synthetic copies before considering a production cutover.
- **Verify** draft and legacy rows stay reviewable and cannot be recalled. A failed save never invokes commit. Reject a stale edit, double commit and approval of a deleted row. Confirm metadata survives review and legacy lookup resolves to exactly one UUID.

### H06 — Reconcile writes and all reads · A1, A2, A7

- [ ] **H06** Trace [MemoryRAGSystem](../../src/services/memoryRAGSystem.ts) through [orchestrator](../../src/services/ragOrchestrator.ts), SQL, vector and [graph service](../../src/services/graphService.ts).
- In a single SQL transaction persist current record, revision, identity mapping and durable index work. Key work by UUID and revision. Process it idempotently with bounded retries, stale-job rejection and visible failures. Reconcile projections from authoritative records only after conflicts are resolved. Keep Neo4j disabled by default and remove obsolete edges when enabled.
- Use one eligibility function for search, summaries, category and tag lookups, direct IDs, aliases and agent compatibility tools. Require stored, nondeleted, permitted, current evidence. Apply source filters early and recheck SQL before returning or generating any text. Explicit historical reads must still respect withdrawal and permissions.
- **Verify** crash after SQL commit, retry after partial projection, replay jobs out of order, delete with a stale vector and rebuild on fresh disposable stores. Assert no duplicate UUIDs, tasks or resurrected content. SQL failure must refuse recall. Preserve a dry-run conflict manifest and restore rehearsal results. Leave actual production migration to a separately scheduled cutover.

### H07 — Make enrichment measurable · A10

- [ ] **H07** Inspect [processor](../../src/services/memoryTextProcessor.ts), [renderer](../../src/services/promptTemplateService.ts), [task runtime](../../src/services/taskModelRuntime.ts), [categories](../../src/samples/allCategories.json) and [tags](../../src/samples/allTags.json).
- Bound caches and invalidate on vocabulary or template changes. Prefer caching templates over rendered personal content. Preserve explicit metadata. Measure first-pass adherence, retries, discarded tags, fallback and latency separately. Keep structured system/user messages and task settings aligned with the paired plans.
- **Verify** malformed output, unknown tags, missing entities, fallback, partial explicit metadata and a vocabulary change during one process. Test standalone and hosted prompt paths. Do not change production prompts, taxonomy or model choices without independent evaluation. Never write to or call LMEval at runtime.

### H08 — Introduce hybrid retrieval · M2, A9

- [ ] **H08** Implement one tested retrieval path behind REST and MCP. Replace the duplicate production and [utility merge](../../src/utils/resultMerge.ts). Exercise that exact path in [merge tests](../../src/__tests__/unit/resultMerge.test.ts).
- Maintain SQLite FTS5 transactionally. Search lexical and semantic sources in parallel. Start with 20 candidates per source. Normalize IDs, hydrate in a batch, enforce eligibility, deduplicate each list and fuse one-based ranks with equal weights using `sum(weight / (60 + rank))`. Preserve provenance internally. Use source relevance checks before fusion. Never treat fused rank as a probability.
- Follow M2 for ties, refill, deadlines and partial failures. Defer graph expansion until the two-source benchmark passes. Compare any later traversal against SQL metadata joins using the [graph design](../rag-improvement/02-GRAPH-DB-IMPROVEMENTS.md) and the roadmap's improvement threshold.
- **Verify** identifier-only, paraphrase-only, overlap, ties, punctuation, no evidence, category mismatch and stale projections. Simulate each unavailable dependency. Compare original, lexical, semantic and fused results with the same frozen fixture. Report both gains and regressions.

### H09 — Return small, attributable evidence · M3, A9

- [ ] **H09** Follow the M3 example in the roadmap. Use [post-search aggregator](../../src/services/memoryPostSearchAggregator.ts) for optional synthesis. Default to five or fewer dated facts with IDs, project when known and truncation status. Budget the whole serialized result at 800 tokens by default and 2,000 maximum for recall. Offer bounded detail for a selected ID.
- Keep generation out of ordinary recall. Preserve negations, identifiers and conflicts. Validate citation membership, fall back to evidence on generation failure and return explicit no-evidence results. Exclude internal prompts, embeddings and raw diagnostics from agent responses. Keep legacy format adapters.
- **Verify** reproduce the graph-only probe with lowercase properties and an embedding. Hydrate eligible facts, exclude mismatched categories, require both requested synthesis fields and reject undefined fields or leaked vectors. Test long text, malicious instructions inside a fixture, unsupported citations and no inference service. Count generation calls and require zero for ordinary recall.

### H10 — Secure the MCP contract · M4, A4, A8

- [ ] **H10** Implement shared typed handlers for stdio and Streamable HTTP using the roadmap M4 tool table and [current MCP entry](../../src/app/memoryMcpServer.ts). Serve `/mcp` standalone and `/memoryapi/mcp` under HomeBase. Keep the existing search and proposal names as controlled compatibility adapters. Remove ordinary bulk listing from discovery and execution.
- Publish `recall_memory` and `get_memory` for read credentials. Grant `propose_memory` and `suggest_memory_update` separately. Validate bounds, output schemas and idempotency keys. Return queue IDs for proposals. Use private HTTPS, per-client credentials, authorization on every request and origin checks. Keep secrets outside tracked files.
- **Verify** use an SDK client to spawn the real stdio process and make actual protocol calls. Parse every stdout line including startup. Exercise initialize, tools/list, tools/call, cancellation, early requests, invalid arguments and shutdown. Repeat against both HTTP mounts. Test missing/revoked credentials, forbidden tool dispatch, repeat proposals, untrusted origins and compact text/structured response parity. No real personal endpoint is needed.

### H11 — Prove the Hermes workflow · M5

- [ ] **H11** Check installed Hermes and OpenViking versions, active profile and secret handling. Use the M5 sample only after H10 passes. Start with a separate test profile and synthetic endpoint. Retain the existing OpenViking provider. Register MemoryAPI read tools, then enable review proposals after read verification. Write skill guidance using M5 and the real tool names.
- **Verify** run the scenario below across fresh sessions. Inspect whether OpenViking re-ingests tool results or repeats facts. Disable the MCP entry and skill to prove rollback. Compare OpenViking alone against coexistence for two weeks. Record immediate integration and longitudinal results separately. Do not claim that the observation period passed in one session.

### H12 — Qualify coding clients · M6, A11

- [ ] **H12** After H11's immediate tests pass, configure each available local client against the synthetic service using its own credential. Keep equal access. Retain repository instructions as authoritative. Align [Raycast add](../../raycast/add-memory/src/add-memory.tsx) and [search](../../raycast/search-memories/src/search-memories.tsx) around an explicit endpoint and test their response contracts separately. Refresh README, setup instructions and agent skill to document only shipped behavior.
- **Verify** compare eligible IDs and direct reads before model synthesis for Hermes, Copilot, Claude Code and Codex. Include personal, project-specific and unassigned records. Revoke one credential and prove the other clients still work. Record unavailable clients as pending. No public ingress or hosted agent rollout.

## One shared acceptance scenario

Use only synthetic fixtures. Record the actual proposal ID, approved UUID and revision separately.

| Step | Action | Required evidence |
| --- | --- | --- |
| 1 | Ask to remember “Project Alder chose SQLite for local review on 2026-01-10.” Retry the same request key. | One pending proposal. Search and direct agent reads reveal nothing. |
| 2 | Simulate a failed save, then successfully save and approve in the review UI. | Failed save causes zero commits. Successful approval produces one stable record. |
| 3 | In a fresh session ask “Which database handles Alder approvals?” | Correct fact, UUID and date. Check the actual MemoryAPI call so OpenViking recall alone cannot pass this test. |
| 4 | Propose “Alder switched approvals to PostgreSQL on 2026-02-01.” Approve it, then replay old index work. | Until approval SQLite remains current. After approval PostgreSQL is current. An explicit historical request can recover the earlier dated decision. |
| 5 | Ask “Which cloud region did Alder choose?” | No supported answer. No invented detail. |
| 6 | Withdraw the current record while leaving stale test index data. Repeat search, alias and detail calls. | No withdrawn text and no automatic revival of superseded advice. |
| 7 | Repeat with Neo4j offline, then Qdrant offline, then SQL offline. | Core recall survives graph loss. Relevant lexical hits survive vector loss. SQL failure returns an explicit error without memory text. |

## Completion and resumption

Use the [release scorecard](./2026-12-11-personal-memory-rag-and-agent-integration.md#release-scorecard). Report Recall@5, exact-ID hit rate, abstention, human-checked claim support, tokens, warm p95 and safety failures with denominators. Run the held-out set only after tuning. Any hidden-record leak, duplicate draft or repeated external action blocks release.

If an integration is unavailable, separate the cause from the symptom. The audit saw empty test SQLite and Neo4j, a missing test Qdrant collection and disconnected LMApi from the API container. Recheck current state. Verify network location, test target, credentials and model readiness before concluding that a database or provider needs starting. Do not reset or reseed to diagnose connectivity. Continue independent work with stubs and label it accordingly.

**Deferred:** M7 native Hermes provider, M8 database consolidation and M9 MCP profiles are decision points. Record benchmark evidence and recommendations. Leave OpenViking, the database stack and equal access in place unless the owner selects a follow-up. Do not run a production migration as part of qualification.

### Progress log

#### Session 1 checklist

- [x] H01.1 — Reproduce the clean-install baseline in disposable test storage.
- [x] H01.2 — Fix config and hosted assertions, Express types and Qdrant query mapping.
- [x] H01.3 — Build the standalone ESM distribution and add clean-install CI.
- [x] H01.4 — Rerun common checks and verify compiled import safety and packaged assets.
- [x] H02.1 — Guard scripts, report partial seeds, disable runtime seed append and separate reminder delivery from indexing.
- [x] H02.2 — Make schema upgrades explicit and transactional, then verify legacy preservation and rollback.
- [x] H03 preliminary smoke — Launch the compiled Docker package and mount the bundled adapter in an isolated Express harness.
- [ ] H03 — Verify the operator boundary, dependency readiness and the full HomeBase lifecycle with disposable services.

**Session 1 resume point:** H03. Implement the operator boundary and separate dependency readiness checks before testing a mounted HomeBase instance with disposable configuration.

Append a dated entry after each item using this template. Keep it in this file so a fresh session can resume. Include only sanitized evidence. Preserve earlier entries when rerunning checks.

```text
Date / item / source revision:
Status: pending | in progress | blocked | verified
Files changed and behavior:
Reproduction before fix:
Commands, exit codes, passed/failed/skipped and environment:
Synthetic, live and manual results (list separately):
Regression or outstanding limitation:
Rollback or recovery check:
Next exact action, entry point and unmet prerequisite:
```

**Initial resume point:** H01. Recheck the tree and reproduce the build and test baseline. No implementation item is complete merely because its design is documented.

#### 2026-12-11 · H01 · Base `8948e28`

- **Verified.** Standalone and host outputs are separate. The compiled standalone package includes its own UI, prompts and runtime vocabulary. Express types match the runtime major and the Qdrant adapter uses the client query response. CI defines clean-install checks and an open-handle diagnostic.
- **Baseline.** A normal `npm ci --no-audit --no-fund` passed on Windows Node 24 without a developer environment file. The baseline passed 119 of 120 tests. The hosted mock omitted the tags path, and TypeScript emitted `dist/app/index.js` while `npm start` expected `dist/index.js`.
- **Verification.** The updated clean install, isolation verifier, test suite (122/122 at H01), standalone build, host type check, host build, import and asset probe, and no-force-exit Jest diagnostic passed. Hosted configuration and vector query response mapping were checked with mocks. GitHub-hosted CI results are pending.
- **Next.** Joint startup and integration readiness evidence belongs under H03.

#### 2026-12-11 · H02 · Base `8948e28`

- **Verified.** Store startup opens SQLite explicitly and applies schema version 1 in a transaction. Legacy fields and statuses are preserved. Guarded maintenance entry points reject prohibited work, partial seeds produce a failure count and nonzero status, and runtime seed append and reminder delivery from indexing were removed.
- **Verification.** In the disposable test checkout, `npm test -- --runInBand` and `--forceExit=false --detectOpenHandles` each passed 131/131. The isolation verifier, standalone build and import probe, and both host checks exited 0. Synthetic tests verified rollback with the schema version and fixture row intact, rejected seed activity before file or store access, partial seed reporting, and zero outbound calls when indexing a reminder twice. No shared or production stores were migrated or reset.
- **Runtime inventory by path.** Git still tracks `data/dev/memory.db`, `data/memory.db`, `data/memoryQueue.json` and `data/test/memory.db`. The ignore files exclude runtime data from future tracking and Docker context. Removing existing tracked artifacts remains an owner-reviewed operation.
- **Next.** Start H03 in `src/app/server.ts`, `src/app/memoryAPI.ts` and `src/app/reviewAPI.ts`. Verify the operator boundary, bounded dependency readiness, graph-offline behavior, and HomeBase under an isolated test mount.

#### 2026-12-11 · H03 preliminary smoke · Base `8948e28`

- **Docker.** The local image built from the lockfile. A disposable container with networking disabled and no mounted data served the review UI and bootstrapped empty test SQLite. The combined status reported SQL active and vector and graph inactive. Model status reported disconnected and inactive. The former seed append route returned 404. The container stopped and was removed.
- **Hosted adapter.** A loopback Express harness loaded the compiled host bundle, mounted it at `/memoryapi`, confirmed the injected SQLite and LMApi targets, observed degraded status with dependencies offline, and disposed twice successfully. The existing HomeBase Docker container was observed running. This harness used disposable configuration outside that container.
- **Outstanding.** Successful readiness with isolated live Qdrant and inference, operator authorization, diagnostic redaction, graph-offline core operations, and the actual HomeBase lifecycle remain open. The image build's npm report listed 26 vulnerabilities after pruning development dependencies, including three marked critical. Applicability was outside this verification.
