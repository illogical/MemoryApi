# AGENTS.md

Guidance for AI coding agents working in this repo. Read this before making changes.

## What this project is

MemoryApi is a TypeScript backend (Bun runtime, Node-compatible code) that gives AI assistants long-term semantic memory. Memories are stored as vector embeddings in Qdrant, with SQLite for revisions/audit history and an optional Neo4j graph for relationships. On ingestion, an LLM summarizes, classifies, and tags each memory; on retrieval, a post-search aggregator clusters and condenses results into narratives or bullet lists sized for another LLM's context window (the MCP use case).

Read [README.md](README.md) first — it has the architecture, core services, data-environment tables, and provider setup. Don't duplicate that content here; this file is about how to work in the repo.

## Read these before touching related code

| If you are working on… | Read first |
|---|---|
| **Choosing what to work on** | [docs/TASKS.md](docs/TASKS.md) — current priorities and status. No time or duration estimates in plans. |
| **Anything that writes or resets data** | [docs/AI_AGENTS.md](docs/AI_AGENTS.md) — non-negotiable environment rules |
| Ingestion prompts, classification, tagging, summarization | [docs/plans/2026-09-03-ingestion-prompt-refinement.md](docs/plans/2026-09-03-ingestion-prompt-refinement.md) |
| Prompt quality problems, seed corpus questions | [docs/evaluation/prompt-refinement-findings.md](docs/evaluation/prompt-refinement-findings.md) |
| Comparing ingestion prompts or models (`eval:ingestion`) | [docs/plans/2026-12-29-ingestion-model-and-prompt-evaluation.md](docs/plans/2026-12-29-ingestion-model-and-prompt-evaluation.md) |
| Ingestion pipeline behavior end to end | [docs/ingestion/clean-slate-ingestion-plan.md](docs/ingestion/clean-slate-ingestion-plan.md) |
| LLM retry/validation/fallback logic | [docs/llm-response-validation-and-retry.md](docs/llm-response-validation-and-retry.md) |
| Choosing local models for ingestion, retrieval or evals | [docs/evaluation/2026-12-29-local-model-inventory-and-experiments.md](docs/evaluation/2026-12-29-local-model-inventory-and-experiments.md) |
| Search quality, reranking, merging | [docs/rag-improvement/](docs/rag-improvement/) — start at `00-OVERVIEW.md`, roadmap in `08-IMPROVEMENT-ROADMAP.md` |
| Post-search aggregation | [docs/graph post-search aggregation/](docs/graph%20post-search%20aggregation/) and [docs/rag-improvement/aggregation-refinement-plan.md](docs/rag-improvement/aggregation-refinement-plan.md) |
| Multi-source result quality | [docs/plans/multi-source-result-quality-plan.md](docs/plans/multi-source-result-quality-plan.md) |
| Deployment: Docker, Bun, the `svc:memory` and `svc:memory-dev` Tailscale Services, callers of the API | [docs/plans/2026-12-22-standalone-bun-docker-tailscale-service.md](docs/plans/2026-12-22-standalone-bun-docker-tailscale-service.md). HomeBase hosting is **retired**; the `homebase-*` plans are history only. |
| Data isolation between environments | [docs/data-isolation-implementation-spec.md](docs/data-isolation-implementation-spec.md) |
| Writing tests | [docs/unit-test-plan.md](docs/unit-test-plan.md) |

`docs/plans/` holds forward-looking design; `docs/evaluation/` holds review findings and (when created) the annotation guide. Both are markdown — keep planning artifacts as markdown files in the repo rather than any other format.

## The rule that matters most

**[docs/AI_AGENTS.md](docs/AI_AGENTS.md) governs every script, test, eval, and seed operation.** Three data environments (`production`, `development`, `test`) point at separate SQLite files, Qdrant collections, and Neo4j instances. Tests and evals run with `MEMORY_DATA_ENV=test`. Production writes need an explicit `MEMORY_ALLOW_PRODUCTION_WRITES=true` opt-in, and reset/destroy scripts refuse production unconditionally.

Call the guards at the top of any script that writes or destroys data — `assertNotProduction()` for anything that could wipe data, `assertCanWriteMemory()` for normal writes. Never hardcode a collection name; always use `config.QDRANT_COLLECTION_NAME`.

Only memories with `Status = 'stored'` appear in search results. SQLite decides this through `SqlService.getRecallableIds()`; any new read path that returns memory content must use it. New memories from the review UI start as `draft`.

## Code layout

- `src/app/` — entry points. `server.ts` (standalone Express server), `index.ts` (router, `/api/health`), `health.ts` (readiness rules), `memoryAPI.ts` and `reviewAPI.ts` (routers), `memoryMcpServer.ts` (MCP server).
- `src/services/` — all business logic. `memoryRAGSystem.ts` is the orchestrator; `memoryTextProcessor.ts` owns the three ingestion LLM calls; `promptTemplateService.ts` renders prompts; `modelClients.ts` abstracts LM Studio / Ollama / LMApi; `memoryPostSearchAggregator.ts` handles retrieval-side condensation; `vectorService.ts`, `sqlService.ts`, `graphService.ts` are the three stores.
- `src/prompts/` — prompt templates as `.txt`/`.md`, rendered by `promptTemplateService`. Changing one changes production behavior; see the ingestion plan before editing.
- `src/samples/` — `allCategories.json` and `allTags.json` are the **runtime vocabulary source of truth** (8 categories, 61 tags in 4 described groups). `seedMemories.json` holds real but general, low-sensitivity facts loaded into every environment as `stored`; `sampleMemories.json` is dev/test only. Private production memories live in a file outside the repo and are never committed — see [docs/plans/2026-12-22-seed-memories.md](docs/plans/2026-12-22-seed-memories.md), which also covers the `export:json` backup.
- `src/models/` — typed domain objects and enums (`memoryCategory.ts`, `memoryStatus.ts`).
- `src/scripts/` — CLI entry points for seeding, resetting, evaluating, and migrating. All of them must call an environment guard.
- `src/__tests__/` — Jest-API tests. They run on Bun (`bun test`) and on Node (Jest, ESM, ts-jest) unchanged; keep both passing. Mock ESM modules through the per-file `mockModule` shim (`jest.unstable_mockModule ?? jest.mock`), and reset mocks explicitly where a test depends on it, because Bun ignores the Jest config in `package.json`.

Configuration flows through `src/services/configService.ts`. Read it before adding a setting; it derives storage targets from `MEMORY_DATA_ENV` and validates required values at construction.

## The LMEval relationship

[LMEval](https://github.com/illogical/LMEval) (local checkout: `C:\LocalDev\Projects\LMEval`) is a separate app for systematic prompt and model evaluation. It is how ingestion prompt quality gets measured and how the best local model for each task gets chosen. Both projects front-run this work with paired plans:

- MemoryApi: [docs/plans/2026-09-03-ingestion-prompt-refinement.md](docs/plans/2026-09-03-ingestion-prompt-refinement.md)
- LMEval: `docs/plans/2026-09-03-professional-memory-evaluations.md`
- Cross-project review: LMEval `docs/plans/2026-09-04-ingestion-eval-alignment-review.md`

**The boundary is strict and both directions matter:**

- MemoryApi owns the taxonomy, the annotation guide, and the benchmark datasets. It exports versioned, hash-stamped snapshots to LMEval for evaluation.
- LMEval owns measurement. It returns advisory promotion records and per-task model recommendations.
- **Neither project writes into the other's repository or calls it at runtime.** Snapshots and promotion records move by human review and commit. A good LMEval result never auto-updates a prompt here.
- A recommendation is not adopted until it is reproduced locally with MemoryApi's own evaluator under `MEMORY_DATA_ENV=test`, and end-to-end ingestion latency has been measured.

Two parity requirements exist because of this relationship. If you touch either, check the other project:

1. **Message shape.** LMEval sends structured `[system, user]` chat messages. `LMApiClient` must do the same rather than flattening messages into one prompt string, or evaluation results describe a call this project doesn't make.
2. **Inference parameters.** Temperature and token ceilings per task are part of the evaluated configuration, not incidental constants. Keep them in one place and include them in exported snapshots.

## Working with prompts

The three ingestion prompts (`categorization.txt`, `tagging.txt`, `memory_summary.txt`) are production behavior. Before editing:

- `allTags.json` and `allCategories.json` are the vocabulary. A tag or category used in a prompt example that isn't in those files is a bug — this has happened (`Archive`, `Personal`), see the findings doc.
- Prompt few-shot examples must not appear verbatim in any evaluation dataset. Several currently do.
- Classification and tagging outputs are validated and retried, with a `Note` fallback for classification and unknown-tag filtering for tagging. That protects stored data but hides poor raw prompt adherence — when evaluating, score the raw first response separately from the recovered pipeline result.
- `tag_suggestion.md` and `aggregation_summary.txt` solve different problems (open-vocabulary suggestion, post-retrieval condensation) and are not part of the LMEval ingestion work. `eval:ingestion` covers them as the `suggestion` and `aggregation` tasks.
- Never edit a versioned file in `src/evaluation/prompts/` once a run has used it. Add a new version, so saved answers stay comparable.

## Running things

```bash
bun run dev            # bun --watch, standalone API
bun run api            # one-shot standalone API
bun run mcp            # MCP server (stdio)
bun run test           # bun test, forced to MEMORY_DATA_ENV=test
bun run test:node      # the same suites on Node + Jest (portability check)
bun run build          # tsc --noEmit + esbuild bundle to dist/

bun run databases:up   # Qdrant + Neo4j via docker compose (separate project)
bun run docker:up      # build + start both API containers: production 127.0.0.1:17112, development 127.0.0.1:17113
bun run docker:dev     # hot reload for the development container; leave it running
bun run seed:dev       # seed development
bun run refresh:test   # reset + reseed test
bun run verify:data-isolation

bun run eval:category  # existing single-metric evaluators
bun run eval:tagging
```

`eval:ingestion` and the chat calls in `eval:facts` and `eval:retrieval` go through LMApi so their activity is visible. Keep new model calls on that path, and target a machine by name.

Every eval and test script is pinned to `MEMORY_DATA_ENV=test` through its package script. Keep it that way when adding one.

**Runtime portability:** Bun is the runtime and package manager, but `src/` must not use Bun-only APIs (`Bun.serve`, `Bun.file`, `bun:sqlite`, `Bun.$`, imports from `bun:test`), so the built `dist/` still runs on Node (`bun run verify:distribution` checks this).

**Deployment:** the API runs as two containers. Production runs the built bundle and needs a rebuild to change; development runs the source and hot-reloads while `docker:dev` is running. They are `memory` (production, `svc:memory`, 17112) and `memory-dev` (development, `svc:memory-dev`, 17113). The test environment has no container. Stop `memory-dev` before running host scripts that write development data. Never commit the tailnet name, Tailscale IPs or the tailnet policy file; write `<tailnet>`. Base URLs of this API belong in each caller's config, never hard-coded.

## Things to be careful about

- Don't modify `seedMemories.json` for testing. It is curated seed data loaded into production, and it doubles as the closest thing to ground truth this project has.
- Don't add `sampleMemories.json` content to production seed.
- Don't instantiate `VectorService` without `config.QDRANT_COLLECTION_NAME`, or `GraphService` without `config.NEO4J_URI` and `config.NEO4J_DATABASE`.
- Neo4j Community can't create per-environment databases — the default is one instance per environment on ports 7687/7688/7689.
- Neo4j is optional; the API degrades gracefully when it's unavailable. Don't make graph features hard dependencies of core retrieval.
- Changing a prompt or the tag/category vocabulary should invalidate rendered-prompt caches. They're currently keyed only by input.
- The API has no client authentication. Don't widen tailnet access to `svc:memory` or `svc:memory-dev` beyond admins without adding it.
