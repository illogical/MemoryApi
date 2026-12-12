# Memory API

[Task checklist](TASKS.md) · [Hermes pilot](docs/plans/2026-12-11-hermes-memoryapi-pilot.md) · [Implementation handoff](docs/plans/2026-12-11-memoryapi-implementation-handoff.md)

MemoryAPI is a personal memory service for retrieving preferences, project decisions and history across conversations. The goal is to approve a fact once and let Hermes and local coding agents recall the same current evidence.

**Start here** · [Project audit](docs/evaluation/2026-12-11-project-audit.md) · [Implementation roadmap](docs/plans/2026-12-11-personal-memory-rag-and-agent-integration.md) · [Data safety](docs/AI_AGENTS.md) · [Development setup](#getting-started)

## Current capabilities and limitations

| Component | Current behavior |
| --- | --- |
| Express and review UI | Direct CRUD and a separate human review queue. Use synthetic fixtures while approval and access controls are being corrected. |
| Qdrant | Embedding similarity, payload filters and direct record reads. Existing index creation assumes 768 dimensions. |
| SQLite | Memory rows, review state, index mappings, suggestions and search history. Updates across stores can diverge. Revision history and full-text recall are planned. |
| Neo4j | Relationship storage. The summary path uses a second embedding lookup. Graph reads can degrade gracefully, but startup and writes still depend on graph operations. |
| Inference | LM Studio, Ollama or LMApi for enrichment and summarization. Verify the embedding model separately. |
| MCP | Local stdio tools for search, review proposals and bulk listing. Authenticated HTTP and compact recall are planned. |

Keep the API behind a trusted local boundary. The standalone router includes administration and direct write endpoints without built-in client authentication. The review queue alone cannot enforce approved-only retrieval yet. Do not expose this router directly to agent clients or publish it to the internet.

## Running under HomeBase

MemoryApi can also run as a hosted application inside [HomeBase](https://home.bangus-city.ts.net)'s shared Express process, mounted at `/memoryapi/` (see `src/host/`). In that mode:
- `SQLITE_DB_PATH` and `PROMPT_TEMPLATE_BASE_PATH` are derived from HomeBase's injected `dataPath`/`repositoryRoot`, not `.env`.
- `LLM_HOST` is overridden to reach LMApi over loopback (`http://127.0.0.1:<HOMEBASE_PORT>/lmapi`) instead of the standalone `.env` value, since both apps share the same host process.
- `QDRANT_URL`/`NEO4J_*_URI` still come from `.env`/process env as usual.
- Standalone mode (`npm run dev` or `npm run api`) is unaffected — it keeps serving `/api/...` at the process root exactly as before.

### Core Services

#### MemoryRAGSystem (src/services/memoryRAGSystem.ts)
The central engine of the application. It orchestrates the interaction between the vector database (Qdrant) and the LLM provider.
-   **Lifecycle Management:** Handles the full pipeline of adding memories: text summarization, auto-classification, auto-tagging, embedding generation, and vector storage.
-   **Search Orchestration:** Manages semantic search queries, filtering by category or tags, and retrieving payload data.
-   **Model management** initializes the configured embedding and task clients.

#### MemoryPostSearchAggregator (src/services/memoryPostSearchAggregator.ts)
A specialized service responsible for **post-retrieval processing**. Raw search results from a vector database can be repetitive or fragmented. This aggregator transforms them into high-quality context.
-   **Strategies:** Supports multiple aggregation strategies:
    -   **Linear:** Summarizes top results into a single narrative or list.
    -   **Cluster (Category/Tag):** Groups memories by metadata and generates focused summaries for each cluster (e.g., "Project Updates", "Personal Preferences").
    -   **Hybrid:** Combines global summaries with detailed cluster breakdowns.
-   **Response size** can include full hits and internal prompts alongside summaries. The linear `both` option currently returns the narrative only. Hybrid combines summary styles and does not enable lexical retrieval.

### LMApi Provider (Ollama Pooling)
LMApi can route requests across Ollama servers. Verify model availability from the process running MemoryAPI.

**Benefits of LMApi over direct Ollama:**
- **Sticky Assignment:** Minimizes model loading overhead by prioritizing servers already running the requested model.
- **Idle Distribution:** Optimizes hardware utilization by distributing different models across idle servers first.
- **Capacity Overflow:** Maximizes throughput by utilizing available parallel slots on busy servers when necessary.
- **Priority Queueing:** Ensures reliable request handling during peak load by queueing requests until slots become available.
### Key Components
- [src/app/memoryAPI.ts](src/app/memoryAPI.ts): Express router implementing Memory API endpoints backed by `MemoryRAGSystem`.
- [src/services/memoryRAGSystem.ts](src/services/memoryRAGSystem.ts): Core business logic for memory storage, semantic search, categorization, tagging, and summary generation.
- [src/services/memoryPostSearchAggregator.ts](src/services/memoryPostSearchAggregator.ts): Clustering and summarization of search results for LLM consumption.
- [src/services/promptTemplateService.ts](src/services/promptTemplateService.ts): Loads and renders prompt templates for categorization and tagging tasks.
- [src/prompts/categorization.txt](src/prompts/categorization.txt), [src/prompts/tagging.txt](src/prompts/tagging.txt), [src/prompts/aggregation_summary.txt](src/prompts/aggregation_summary.txt): Prompt templates for memory processing.
- [src/app/server.ts](src/app/server.ts) starts standalone Express and serves the review UI. [src/app/index.ts](src/app/index.ts) builds the shared router for standalone and HomeBase.
- [Review router](src/app/reviewAPI.ts) and [MCP server](src/app/memoryMcpServer.ts) expose different interfaces to the same backend.

# Memory Data Environments

MemoryAPI supports three data environments: **production**, **development**, and **test**. Each environment has separate default storage targets. Verify the effective values before operations, especially under HomeBase.

## Storage Targets by Environment

The default Neo4j strategy is **Community Edition compatible**: run one Neo4j instance per environment and use the built-in `neo4j` database in each instance.

| Environment | SQLite | Qdrant Collection | Neo4j Target (Community default) |
|-------------|--------|-------------------|----------------------------------|
| `production`  | `data/prod/memory.db` | `memoryapi_prod_memories` | `bolt://localhost:7687` / `neo4j` |
| `development` | `data/dev/memory.db`  | `memoryapi_dev_memories`  | `bolt://localhost:7688` / `neo4j` |
| `test`        | `data/test/memory.db` | `memoryapi_test_memories` | `bolt://localhost:7689` / `neo4j` |

Set `MEMORY_DATA_ENV` in your `.env` to select an environment. `configService` derives SQLite, Qdrant, and Neo4j targets from that value. For Neo4j Community Edition, set `NEO4J_PROD_URI`, `NEO4J_DEV_URI`, and `NEO4J_TEST_URI`; `NEO4J_DATABASE` remains `neo4j` in each separate instance.

## Memory Status Lifecycle

| Status     | Meaning                              | Included in search? |
|------------|--------------------------------------|---------------------|
| `draft`    | Pending human review                 | No                  |
| `stored`   | Active, reviewed memory              | **Yes**             |
| `archived` | Retired/stale                        | No                  |
| `rejected` | Human-reviewed and excluded          | No                  |

**Required behavior** is stored-only recall. The current review queue uses legacy `New`. Migrating rows to `draft` before updating the queue hides those rows from review. Search and bulk listing do not consistently enforce the table above.

## Seeding Policy

| Environment | Sources | Initial status |
|-------------|---------|----------------|
| `production`  | `seedMemories.json` only | `stored` |
| `development` | `seedMemories.json` + `sampleMemories.json` | seed=`stored`, sample=`draft` |
| `test`        | `seedMemories.json` + `sampleMemories.json` | seed=`stored`, sample=`draft` |

`seedMemories.json` is curated ground-truth data. `sampleMemories.json` is non-production demo/eval data and must never be seeded into production.

## Production Write Safety

Production writes are blocked by default. The guard is controlled by two env vars:
- `MEMORY_DATA_ENV=production` — activates production storage targets.
- `MEMORY_ALLOW_PRODUCTION_WRITES=true` — required opt-in for seed/write operations.

Reset and refresh scripts refuse production. Production seeding requires an independent opt-in. Production SQLite opens read-only without that opt-in. An unversioned production database needs a separately scheduled schema upgrade before this build can use it.

## Development Refresh Workflow

These commands change data. Verify all three resolved targets first. Keep external reminder delivery disabled or mocked, including for test seeds. A placeholder token can still trigger a request. Do not use refresh to diagnose a missing collection.


```bash
npm run refresh:dev    # reset dev stores + reseed (seed + sample data)
npm run refresh:test   # reset test stores + reseed
```

Or in two steps:
```bash
npm run reset:dev      # wipe all dev stores (SQLite + Qdrant + Neo4j)
npm run seed:dev       # seed dev from seedMemories.json + sampleMemories.json
```

## Test / Eval Workflow

All eval scripts automatically target the `test` environment:
```bash
npm run eval:tagging      # MEMORY_DATA_ENV=test is set automatically
npm run eval:category
npm run eval:aggregation
npm run eval:entities
```

Running evals with `MEMORY_DATA_ENV=production` is blocked by a runtime guard.

## Starting MemoryApi's databases

MemoryApi runs infrequently (single-user, low-traffic), so this is easy to forget: bring up Qdrant + all three Neo4j Community instances with one command before starting the API.

```bash
npm run databases:up      # starts Qdrant + 3 Neo4j instances
npm run databases:ps      # check container status
npm run databases:down    # stop them
```

This uses [docker-compose.databases.yml](docker-compose.databases.yml), which publishes every port on `127.0.0.1` only (no LAN exposure — this is a personal service). `.env`'s `QDRANT_URL`/`NEO4J_*_URI` should point at `localhost` accordingly. A running container can still have an empty database or missing collection. Verify the selected environment before provisioning anything.

## Neo4j Isolation

Neo4j Community Edition does **not** support creating additional databases. Because of that constraint, the default isolation strategy is separate Community containers, started via `npm run databases:up` above.

This starts three Neo4j Community instances from [docker-compose.databases.yml](docker-compose.databases.yml):

| Environment | Browser | Bolt URI | Database |
|-------------|---------|----------|----------|
| `production` | `http://localhost:7474` | `bolt://localhost:7687` | `neo4j` |
| `development` | `http://localhost:7475` | `bolt://localhost:7688` | `neo4j` |
| `test` | `http://localhost:7476` | `bolt://localhost:7689` | `neo4j` |

Set these variables when using Community Edition:

```env
NEO4J_ISOLATION_MODE=community-instances
NEO4J_PROD_URI=bolt://localhost:7687
NEO4J_DEV_URI=bolt://localhost:7688
NEO4J_TEST_URI=bolt://localhost:7689
NEO4J_DATABASE=neo4j
```

Enterprise alternative: set `NEO4J_ISOLATION_MODE=enterprise-databases` and point `NEO4J_URI` at one Neo4j Enterprise server. In that mode, `configService` derives `NEO4J_DATABASE` as `memoryapi_prod`, `memoryapi_dev`, or `memoryapi_test`.

## Agent guidance

See [docs/AI_AGENTS.md](docs/AI_AGENTS.md) for rules that new tests, evals, and scripts must follow.

# Getting Started

Use the Windows host for the API and Docker for the databases during development. Work in a fresh checkout to avoid replacing an existing dependency tree. Install Node.js with npm and Docker Compose, then run the following from the repository root.

```pwsh
npm ci
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
npm run databases:up
npm run databases:ps
```

Review [the environment template](.env.example) before starting the API. Select development, keep production writes disabled and check provider URLs, model names, Neo4j credentials and port. SQLite paths and Qdrant collections are derived from the environment. Prompts live in `src/prompts`. Ingestion and indexing run without Todoist delivery.

```pwsh
npm run verify:data-isolation
npm test -- --runInBand
npm run dev
```

### Verify readiness

From another terminal, substitute the configured port (standalone default 3000). For HomeBase include the mount prefix.

```pwsh
$base = 'http://127.0.0.1:3000'
Invoke-RestMethod "$base/api/status" | ConvertTo-Json
Invoke-RestMethod "$base/api/status/model-provider" | Select-Object provider, providerConnected, active
```

Check the returned flags even when HTTP succeeds. Verify Qdrant collection existence, graph credentials and the configured inference endpoint independently. A graph count measures relationships. SQL and vector counts measure different populations.

For a compiled standalone package, run `npm run build` and `npm run verify:distribution`. The build places the ESM server and its assets under `dist`, and `npm start` launches the package. Test startup with disposable configuration before using real storage.

**Separate API container** — [development Compose](docker-compose.yml) mounts source and runs the dev command. Its default published port is 17107 unless overridden. It can publish on all host interfaces. Inside the container, localhost refers to the container itself. Use a private shared Docker network with service addresses or run the API on the host with the loopback database stack. Avoid opening the database ports on the LAN.

## Raycast Extension - Add Memory
The project includes a **Raycast extension** that allows you to quickly add memories to the review queue directly from your command bar, without switching to a browser or terminal.

### Features
-   **Quick Memory Entry:** Add memories instantly from Raycast with a simple command.
-   **Automatic Metadata Generation:** The API automatically generates a summary, category, and tags for your memory.
-   **Real-time Feedback:** View the generated metadata (category, description, tags) immediately after submission.
-   **Keyboard Shortcuts:** Copy JSON response, memory ID, or content with quick keyboard shortcuts.
-   **Error Handling:** Clear error messages if the API is unavailable or the request fails.

### Installation & Usage

Start the API from the repository root. Check the destination before submitting any text. The [add extension](raycast/add-memory/src/add-memory.tsx) reads `MEMORY_URL` as the complete review queue endpoint and defaults to a hardcoded LAN address. The [search extension](raycast/search-memories/src/search-memories.tsx) uses localhost port 3000. From the selected extension directory install its dependencies and run `npm run dev` in a separate terminal.

## Memory Review Frontend
The project includes a web-based frontend for reviewing memories before they are committed to the vector database. This allows you to inspect and modify the automatically generated summaries, categories, and tags.

1.  **Start the API server** (see "Run the API" above).
2.  **Open your browser** and navigate to:
    ```
    http://localhost:3000/
    ```
    Substitute your configured port. Verify saved changes before approval.
3.  **Use the interface** to:
    -   View memories currently in the review queue.
    -   Edit the content, description, category, or tags.
    -   Add new tags using the auto-complete feature.
    -   **Save Changes** to update the memory in the queue.
    -   **Add Memory** to commit the memory to the vector database and remove it from the queue.
    -   **Delete** to remove the memory from the queue entirely.

### API Endpoints
— Core memory endpoints
- `POST /api/memories`: Add a new memory. Automatically summarizes, categorizes, and tags content (missing fields are generated).
- `GET /api/memories/:id`: Retrieve a memory by ID.
- `GET /api/memories/category/:category`: Get memories by category with optional `limit`.
- `POST /api/memories/search`: Semantic search with optional category filter and `limit`.
- `GET /api/memories/tags?tags=tag1,tag2[&category=...]`: Search by tags with optional category filter.
- `PUT /api/memories/:id`: Update a memory (partial updates supported).
- `DELETE /api/memories/:id`: Delete a memory by ID.
- `GET /api/memories/stats`: Get category statistics.
- `POST /api/memories/search-and-summarize`: Semantic search with post-retrieval aggregation for MCP-style outputs. Accepts `query` (required) plus `category`, `limit`, `scoreThreshold`, `strategy` (`linear` | `cluster-category` | `cluster-tag` | `hybrid`), and `format` (`narrative` | `bullets` | `both`).

— Review queue endpoints
- `POST /api/review/queue`: Add a new memory to the review queue (generates summary, category, tags).
- `GET /api/review/queue`: Get all queued memories.
- `PUT /api/review/queue/:id`: Update a queued memory (validates `Category`).
- `DELETE /api/review/queue/:id`: Remove a memory from the queue.
- `POST /api/review/commit/:id`: Commit a queued memory to vector storage.
- `GET /api/review/categories`: List available categories.
- `GET /api/review/tags`: List all known tags (for auto-complete).

— Status endpoints
- `GET /api/status`: Overall status for vector and graph stores.
- `GET /api/status/vector`: Vector DB status and count.
- `GET /api/status/graph`: Graph DB status and count.

## Run the MCP Server

The [MCP server](src/app/memoryMcpServer.ts) runs as a separate stdio process with its own backend initialization. Run `npm run mcp` for development. A stdio client must launch its own process from this project root. There is no HTTP MCP route in the current build. Startup and diagnostic output can interfere with stdio framing. Verify initialization and tool discovery before relying on it.

| Current tool | Behavior |
| --- | --- |
| `search_memories` | Takes the search-and-summarize options above. Returns full hits and generated context. Use small limits. |
| `add_memory` | Accepts `Content` and returns a queue ID. Approval is still required. |
| `list_all_memories` | Administrative bulk read that can include unapproved records. Keep unavailable to ordinary agents. |

Hermes uses the existing REST search endpoint for explicit lookups in the [standalone pilot](docs/plans/2026-12-11-hermes-memoryapi-pilot.md).

## HTTP File Testing in VS Code
To easily test API endpoints using the provided `.http` files (such as `src/samples/memoryApiTest.http`), install the **REST Client** extension for VS Code:

- Extension: [REST Client](https://marketplace.visualstudio.com/items?itemName=humao.rest-client)
- After installation, open any `.http` file and click the `Send Request` link above each request to execute it directly in VS Code and view the response inline.

This is useful for quickly verifying your API endpoints during development.


## Tag and category evaluation

Use `npm run eval:tagging` and `npm run eval:category` with their configured models. These scripts select test storage. See the [prompt findings](docs/evaluation/prompt-refinement-findings.md) for known benchmark limitations.

## Reports and privacy

Search aggregation can write Markdown reports, search history and diagnostic logs containing personal text. Keep them out of shared artifacts. Use synthetic test fixtures for evaluation.

### Extending the Project
- Add new categories or metadata fields in the `MemoryCategory` enum and `Memory` interface.
- Create new prompt templates in `src/prompts/` and use `PromptTemplateService` for custom classification or tagging tasks.
- Expand API endpoints for additional features (e.g., user authentication, advanced analytics).
- Add custom auto-tagging, categorization, or sentiment analysis using LM Studio and prompt templates.
