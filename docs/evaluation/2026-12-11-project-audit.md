# MemoryAPI project audit

**11 December 2026 · Baseline `444ffe5` · Windows, Node 24.22.1**

## Decision

Keep the existing service and prove one complete reviewed-memory round trip before adding agents. The first blockers are inconsistent approval, a broken compiled start, dependency drift and uncertainty about what leaves the service. A different vector engine alone will not resolve these. The [implementation roadmap](../plans/2026-12-11-personal-memory-rag-and-agent-integration.md) translates these findings into work and acceptance tests.

The intended product is personal, durable, shared context. Hermes, Copilot, Claude Code and Codex should initially see the same approved records. An agent must be able to cite a decision, detect its correction, forget withdrawn records and decline an unsupported answer. No client needs an unrestricted database export to do that.

## What was checked

**Reproduced** means observed in this checkout, an isolated copy or a read-only service check. **Inspected** means the code permits the behavior. It does not establish that personal data was lost, disclosed or changed. P0 blocks use with real personal records, P1 blocks a reliable pilot, P2 is follow-up work.

| Check | Observed result |
| --- | --- |
| Existing installation | `npm test -- --runInBand --silent` passed 118/120. The Neo4j default URI test inherited a local URI with a path suffix. The HomeBase mock omitted the injected tags path. Neither assertion requires a live database. |
| Existing build | Standalone compilation and host type checking failed on route ID types and the Qdrant search API. The host esbuild bundle succeeded because bundling is a different check. The installed Qdrant 1.19.0 client has `query` but no `search`. Express types were 5.0.6. |
| Lockfile control | Copied source, manifests and tsconfigs into an isolated directory without the project .env. Ran `npm ci --ignore-scripts`, reused the local sqlite3 5.1.7 native binding for tests. Qdrant 1.15.1 exposes both methods, Express types are 5.0.5. Build and host type checking passed. 119/120 tests passed. Only the adapter mock failed. This does not qualify a fresh native install. |
| Compiled entry | After the clean build, `npm start` could not find `dist/index.js`. Launching `dist/app/index.js` failed resolving the extensionless ESM import of `memoryAPI`. Changing the filename alone is insufficient. |
| Isolation | `npm run verify:data-isolation` passed mapping and opt-in checks. It checks distinct strings and a nonempty graph URI, not live storage or actual isolation under writes. Local SQLite 3.44.2 reported FTS5 enabled in memory. |
| Docker and test storage | Qdrant and three Neo4j instances were running with loopback port mappings. Test Neo4j accepted a read and returned zero Memory nodes. Test SQLite opened read-only and had zero memory rows. The configured test collection lookup returned HTTP 404. No fixture was loaded. |
| Running API | The separate API container published port 17107 on all host interfaces. Local `/api/status` returned HTTP 200 with SQL active, vector and graph inactive. `/api/status/model-provider` reported LMApi disconnected and inference inactive. This is the container's perspective, independent of the host test checks. External reachability was not tested. |
| Review probe | In isolated test storage with stub enrichment, queueing a synthetic record produced `New`, null Tools and Projects despite supplied extraction results, and inclusion in `getAllMemories`. After changing the test row to `draft`, it disappeared from the review queue. |
| Aggregation probe | Called the real aggregator with a synthetic lowercase graph-only hit, an embedding, a category filter, `format=both` and stub generation. The response retained the embedding and merge prompt. The prompt contained undefined fields and omitted the fact. Only the narrative was populated. |

No live seeding, reset, migration, production record inspection, external reminder, inference request or agent installation was performed. Live end-to-end ranking, authentication at any upstream proxy, deployed Hermes behavior, recovery, package advisory status and provider performance remain unverified. No ranking quality or speed claims follow from these tests.

## Findings by product intention

### P0 · A reviewed record must be trustworthy

**A1 — Approval and visibility. Reproduced and inspected.** [Review service](../../src/services/reviewMemoriesService.ts) reads and creates `New`. The [status migration](../../src/scripts/migrateMemoryStatuses.ts) converts that to `draft`. Queue edits and commit fetch generic nondeleted rows without verifying queue membership. [Vector payloads](../../src/services/vectorService.ts) omit status. Seeded drafts follow the ordinary indexing path. [SQL listing](../../src/services/sqlService.ts) excludes deletions but includes unapproved records. Neither similarity search nor export can be assumed to enforce approval.

**A2 — Integrity across writes. Inspected.** [MemoryRAGSystem](../../src/services/memoryRAGSystem.ts) mixes external UUIDs and numeric queue IDs and sets stored status before a distributed write completes. [Orchestrator](../../src/services/ragOrchestrator.ts) updates and deletes vector and graph records without corresponding SQL maintenance. SQL record and mapping inserts are separate writes. The current SQL schema updates rows in place without the advertised revision ledger. Blindly reindexing SQL risks restoring older or deleted information.

**A3 — Review UI. Inspected.** [The frontend](../../public/app.js) ignores the boolean save result before committing, so an earlier version can be approved after an edit fails. Review ingestion loses extracted projects and tools, undermining future filters. The seed checkbox can append a queued item to the curated source before approval. Keep curation out of the runtime workflow. Render suggestions as text instead of interpolating values into HTML.

### P0 · Personal data must stay under the owner's control

**A4 — Access and retention. Inspected.** The [app router](../../src/app/index.ts) mounts [direct CRUD, seed append and admin listing](../../src/app/memoryAPI.ts) alongside review endpoints without in-app authentication. The direct creation path can bypass review. The [MCP server](../../src/app/memoryMcpServer.ts) exposes bulk listing and logs raw content. Aggregation saves search text, prompt and summary in SQL, emits reports by default and returns the internal prompt through object spreading. Withdrawal must account for these copies. Git tracks three SQLite files and a legacy queue under data/. Their sensitivity was not assessed. The Docker build context also includes runtime data and logs. Inventory, back up and review before untracking anything.

**A5 — Isolation and side effects. Inspected.** The [SQL singleton](../../src/services/sqlService.ts) opens on import, runs schema changes including column drops and catches broad ALTER errors. [Timestamp migration](../../src/scripts/migrateCreatedTimestamp.ts), status migration and [graph example](../../src/scripts/populateGraphExample.ts) lack entry guards. The production seed command sets its own approval flag. The [seed loader](../../src/services/seedMemoryLoader.ts) catches record failures without failing the run. A Reminder can reach [Todoist](../../src/services/reminderService.ts) from ordinary indexing, including fixtures. Configuration supplies a truthy placeholder and the sender checks only for a falsey token. An attempted delivery can send content even if authorization fails. No actual delivery was tested.

### P1 · The service must run reliably

**A6 — Reproducibility. Reproduced.** See the control runs above. [Dockerfile](../../Dockerfile) installs with npm install, skips compilation and expects an excluded dist file. [Development Compose](../../docker-compose.yml) overrides this with a source mount and dev command. A running development container does not prove the image starts standalone. The host checkout uses loopback for Qdrant and Neo4j. In a separate API container those addresses point back to the API container. Verify the effective network and credentials before attributing all failures to networking. Missing collections also affect vector status.

**A7 — Health and availability. Inspected.** Initialization catches errors and still listens. Health counts graph relationships, SQL rows and vector points, which are different units. Graph setup and mutations share promises with required work. Embedding and chat requests in [model clients](../../src/services/modelClients.ts) lack consistent deadlines. Both index implementations assume 768 dimensions. Validate the embedding model and index signature at startup and distinguish model discovery from successful embedding and inference.

**A8 — Protocol and contracts. Inspected.** Stdio startup can emit dotenv, SQLite and logger output before tool calls. The server connects before initialization and opens another SQL handle. Runtime argument bounds and error shapes vary. REST accepts loosely typed bodies. MCP, REST, the review UI and compatibility clients should share validation and an explicit read projection. The shipped MCP transport is stdio. There is no remote MCP endpoint yet.

### P1 · An agent should get concise, grounded evidence

**A9 — Retrieval. Reproduced and inspected.** [Graph search](../../src/services/graphService.ts) and Qdrant both use the same embedding. The graph lookup does not apply the category restriction or hydrate relationship metadata. [Aggregation](../../src/services/memoryPostSearchAggregator.ts) averages overlapping scores and omits provenance. Its linear path treats both as narrative. The overflow and batch settings are assigned without enforcing a whole-response budget. Existing [merge tests](../../src/__tests__/unit/resultMerge.test.ts) exercise a different utility from the private production merge. Use the production path as the regression boundary.

**A10 — Ingestion. Inspected.** [Text processing](../../src/services/memoryTextProcessor.ts) fans out to summary, classification, tagging, suggestions and optional entity extraction. Validation and fallback are useful but recovered outputs conceal raw errors. [Prompt caching](../../src/services/promptTemplateService.ts) retains user content in unbounded input-keyed maps and caches vocabulary. Keep structured LMApi messages, task-specific parameters and the [existing evaluation boundary](../plans/2026-09-03-ingestion-prompt-refinement.md). Measure first attempt, recovery and latency separately before changing prompts.

### P2 · Maintenance and clients

**A11 — Drift. Inspected.** Raycast add and search use different default hosts. The [existing agent skill](../../.github/skills/semantic-memory/SKILL.md) previously advised hybrid by default and conflated queued with saved. The old README linked missing scripts and described capabilities as complete. No tracked GitHub Actions workflow was found. Jest coverage excludes app and scripts and force-exits. Add client contract checks, lifecycle tests and a clean-install build in CI.

## Release order

1. Resolve A4–A6 before loading personal data. Test guards against disposable targets, isolate runtime files and establish a reproducible start.
2. Resolve A1–A3 and A7 before trusting a write. Rehearse reconciliation and recovery with synthetic records.
3. Resolve A8–A10 before evaluating retrieval. Reproduce the two probes as automated tests and compare against the same held-out questions.
4. Resolve A11 as clients are enabled. Demonstrate equal access, correction and withdrawal across fresh sessions. Use the [roadmap scorecard](../plans/2026-12-11-personal-memory-rag-and-agent-integration.md#release-scorecard) for release decisions.
