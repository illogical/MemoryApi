# Memory API

[Tasks and roadmap](docs/TASKS.md) · [Hermes pilot](docs/plans/2026-12-11-hermes-memoryapi-pilot.md)

MemoryAPI is a personal memory service for retrieving preferences, project decisions and history across conversations. The goal is to approve a fact once and let Hermes and local coding agents recall the same current evidence.

**Start here** · [Project audit](docs/evaluation/2026-12-11-project-audit.md) · [Data safety](docs/AI_AGENTS.md) · [Development setup](#getting-started)

## Current capabilities and limitations

| Component | Current behavior |
| --- | --- |
| Express and review UI | Direct CRUD and a separate human review queue. Approving a draft indexes it, then marks it `stored`. |
| Qdrant | Embedding similarity, payload filters and direct record reads. Existing index creation assumes 768 dimensions. |
| SQLite | Memory rows, review state, index mappings, suggestions and search history. Updates across stores can diverge. Revision history and full-text recall are planned. |
| Neo4j | Relationship storage. The summary path uses a second embedding lookup. Graph reads can degrade gracefully, but startup and writes still depend on graph operations. |
| Inference | LM Studio, Ollama or LMApi for enrichment and summarization. Verify the embedding model separately. |
| MCP | The current stdio server opens its own stores. The [private desktop plan](#private-mcp-for-hermes-and-chatgpt-desktop) starts with search over the running API. |

Keep the API behind a trusted local boundary. The standalone router includes administration and direct write endpoints without built-in client authentication. Search returns approved memories only, but anyone who can reach the API can write or approve. Do not expose this router directly to agent clients or publish it to the internet.

## Running as a container behind a Tailscale Service

MemoryApi runs as two Docker containers on Bun ([docker-compose.yml](docker-compose.yml)). Production runs the built bundle. Development runs the source.

For live changes in development, leave `bun run docker:dev` running. It copies saved files into `memory-dev`: refresh the browser for `public/`, while `src/` changes restart the server and dependency changes rebuild the image. Production changes only when you run `docker compose up -d --build memory`.

Each is published on loopback only and exposed as its own Tailscale Service, advertised by the host, which is tagged `tag:dev-service-host`. The containers hold no Tailscale credentials. Details, decisions and the caller inventory are in [the standalone deployment plan](docs/plans/2026-12-22-standalone-bun-docker-tailscale-service.md). HomeBase hosting was retired on 2026-12-22.

| Container | Data environment | Loopback port | Tailscale Service |
|---|---|---|---|
| `memory` | `production` | `127.0.0.1:17112` (`MEMORYAPI_HOST_PORT`) | `svc:memory` → `https://memory.<tailnet>.ts.net` |
| `memory-dev` | `development` | `127.0.0.1:17113` (`MEMORYAPI_DEV_HOST_PORT`) | `svc:memory-dev` → `https://memory-dev.<tailnet>.ts.net` |

The `test` environment has no container. Tests, evals and `refresh:test` run on the host, so reseeding test data never touches a running service.

```pwsh
bun run databases:up         # Qdrant + Neo4j; also creates the `memoryapi` Docker network
bun run docker:up            # build and start both API containers
bun run docker:ps            # expect (healthy)
Invoke-RestMethod http://127.0.0.1:17112/api/health
Invoke-RestMethod http://127.0.0.1:17113/api/health
# once, on the host, after the tailnet policy allows the services:
tailscale serve --service=svc:memory --https=443 http://127.0.0.1:17112
tailscale serve --service=svc:memory-dev --https=443 http://127.0.0.1:17113
```

- The containers join the `memoryapi` Docker network, which the database compose project owns, and reach Qdrant and Neo4j by container name. Start the databases first. Inference goes through `host.docker.internal` and defaults to Ollama on the host until LMApi runs as `svc:lmapi`. Settings come from the `MEMORYAPI_DOCKER_*` variables in the compose file, not from the host-oriented `.env` values.
- Each container mounts only its own SQLite folder (`./data/prod` or `./data/dev`). Don't run host scripts against an environment while its container is up. Stop `memory-dev` before `seed:dev`, `reset:dev` or `refresh:dev`.
- Production writes still need the opt-in. Without `MEMORYAPI_DOCKER_ALLOW_PRODUCTION_WRITES=true` in `.env`, the `memory` container opens production read-only. It can't create an empty production store, so it reports 503 until production exists.
- `GET /api/health` returns 200 when SQL and Qdrant answer, and 503 otherwise. Graph and inference status are reported, but they don't fail the check. It backs the Docker `HEALTHCHECK`.
- **Access is admin-only.** The API has no client authentication, so `svc:memory` and `svc:memory-dev` must not be granted to `tag:client` or other headless tags until access controls exist.

### First-time setup: create and seed production

**Existing installation?** [Back up SQLite](docs/production-sqlite-backup.md) and [reconcile the live stores](docs/plans/2026-12-22-seed-memories.md#reconcile-the-live-stores) before upgrades. The December 22 installation used an earlier seed. Replaying `seed:prod` adds rows again, even if the file changed. A 503 can also indicate an unreachable store.

Only use the following procedure when you have verified all three production targets are empty and reviewed every seed row for automatic approval. Confirm the host and container resolve the same storage targets. The container needs write access to create an empty database. Use a fresh PowerShell session in the checkout. The status example uses the default production port. Substitute the configured host port if it differs.

```pwsh
# 1. Opt in to production writes for the memory container. Add to .env:
#      MEMORYAPI_DOCKER_ALLOW_PRODUCTION_WRITES=true

# 2. Stop the production container, so SQLite has one writer while seeding.
docker compose stop memory
if ($LASTEXITCODE -ne 0) { throw 'Verify the production writer has stopped' }
$expected = (Get-Content -Raw -Encoding UTF8 src/samples/seedMemories.json | ConvertFrom-Json).memories.Count
if (!$expected) { throw 'Empty or invalid seed' }

# 3. Seed production with src/samples/seedMemories.json only, inserted as `stored`
#    (never sampleMemories.json). The opt-in and inference are set for this
#    command only. Point inference at whatever is running: Ollama on the host
#    below, or LMApi once it runs as svc:lmapi.
$env:MEMORY_ALLOW_PRODUCTION_WRITES = 'true'
$env:LLM_PROVIDER = 'ollama'; $env:LLM_HOST = 'http://127.0.0.1:11434'; $env:LLM_MODEL = 'granite4.1:8b'
try {
    bun run seed:prod
    if ($LASTEXITCODE -ne 0) { throw 'Inspect partial writes before retrying' }
} finally {
    Remove-Item Env:MEMORY_ALLOW_PRODUCTION_WRITES, Env:LLM_PROVIDER, Env:LLM_HOST, Env:LLM_MODEL
}
# Check the final log for "Loaded: $expected. Failed: 0." using the numeric value.

# 4. Rebuild and start both containers again and check that both are healthy.
bun run docker:up
bun run docker:ps              # memory and memory-dev: (healthy)
$status = Invoke-RestMethod http://127.0.0.1:17112/api/status
foreach ($store in 'sql', 'vector') {
    if (!$status.$store.active -or $status.$store.count -ne $expected) {
        throw "Check $store against the $expected input rows before continuing"
    }
}
if (!$status.graph.active) { throw 'Check Neo4j connectivity' }
# On the production Neo4j instance, compare MATCH (m:Memory) RETURN count(m)
# with $expected. The graph count in /api/status measures relationships.
```

Only an operator may run `seed:prod`. Reset scripts refuse production. To start development over, stop `memory-dev` first, then run `bun run refresh:dev` and `bun run docker:up`.

### Bringing everything back after a reboot

Every container uses `restart: unless-stopped`, so they come back by themselves once Docker Desktop starts. Turn on **Start when you sign in** in Docker Desktop, because Docker only starts after someone signs in. If something is down, start it in order, databases first, because they own the `memoryapi` network:

```pwsh
bun run databases:up           # memoryapi-qdrant, memoryapi-neo4j-prod, memoryapi-neo4j-dev (+ neo4j-test)
bun run docker:up              # memory (17112) and memory-dev (17113)
Invoke-RestMethod http://127.0.0.1:17112/api/health
Invoke-RestMethod http://127.0.0.1:17113/api/health
```

If an API container reports `Unreachable: sql, vector`, check that the databases are up (`bun run databases:ps`) and, for production, that the opt-in and seed above were done.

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
- [src/app/server.ts](src/app/server.ts) starts standalone Express and serves the review UI. [src/app/index.ts](src/app/index.ts) builds the router, including `GET /api/health`.
- [Review router](src/app/reviewAPI.ts) and [MCP server](src/app/memoryMcpServer.ts) expose different interfaces to the same backend.

# Memory Data Environments

MemoryAPI supports three data environments: **production**, **development**, and **test**. Each environment has separate default storage targets. Verify the effective values before operations, especially in the containers, which each pin their own `MEMORY_DATA_ENV` (`production` for `memory`, `development` for `memory-dev`).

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

Recall is stored-only. SQLite supplies the IDs that search, lookup by ID, summaries and the MCP tools may return, so an indexed draft stays hidden. `GET /api/admin/memories` lists every status. The review queue shows `draft` rows. For a database that still has legacy `New` or `Reviewed` rows, run `migrate:statuses`.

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
bun run refresh:dev    # reset dev stores + reseed (seed + sample data)
bun run refresh:test   # reset test stores + reseed
```

Or in two steps:
```bash
bun run reset:dev      # wipe all dev stores (SQLite + Qdrant + Neo4j)
bun run seed:dev       # seed dev from seedMemories.json + sampleMemories.json
```

## Test / Eval Workflow

All eval scripts automatically target the `test` environment:
```bash
bun run eval:tagging      # MEMORY_DATA_ENV=test is set automatically
bun run eval:category
bun run eval:aggregation
bun run eval:entities
```

Running evals with `MEMORY_DATA_ENV=production` is blocked by a runtime guard.

## Starting MemoryApi's databases

MemoryApi runs infrequently (single-user, low-traffic), so this is easy to forget: bring up Qdrant + all three Neo4j Community instances with one command before starting the API.

```bash
bun run databases:up      # starts Qdrant + 3 Neo4j instances
bun run databases:ps      # check container status
bun run databases:down    # stop them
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

Use the Windows host for the API and Docker for the databases during development. Work in a fresh checkout to avoid replacing an existing dependency tree. Install Bun 1.5+ (Node.js 24 is optional, for the `test:node` and `verify:distribution` portability checks) and Docker Compose, then run the following from the repository root.

```pwsh
bun install --frozen-lockfile
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
bun run databases:up
bun run databases:ps
```

Review [the environment template](.env.example) before starting the API. Select development, keep production writes disabled and check provider URLs, model names, Neo4j credentials and port. SQLite paths and Qdrant collections are derived from the environment. Prompts live in `src/prompts`. Ingestion and indexing run without Todoist delivery.

```pwsh
bun run verify:data-isolation
bun run test          # Bun test runner
bun run test:node     # the same suites on Node + Jest
bun run dev
```

### Verify readiness

From another terminal, substitute the configured port (`PORT` in `.env`; the containers are on 17112 for production and 17113 for development).

```pwsh
$base = 'http://127.0.0.1:3000'
Invoke-RestMethod "$base/api/status" | ConvertTo-Json
Invoke-RestMethod "$base/api/status/model-provider" | Select-Object provider, providerConnected, active
```

Check the returned flags even when HTTP succeeds. Verify Qdrant collection existence, graph credentials and the configured inference endpoint independently. A graph count measures relationships. SQL and vector counts measure different populations.

For a compiled standalone package, run `bun run build` and `bun run verify:distribution`. The build places the ESM server and its assets under `dist`. `bun run start` launches it on Bun, and `bun run start:node` launches the same build on Node. Test startup with disposable configuration before using real storage.

**API container**: see [Running as a container behind a Tailscale Service](#running-as-a-container-behind-a-tailscale-service). The databases stay in [docker-compose.databases.yml](docker-compose.databases.yml), published on loopback only. Avoid opening the database ports on the LAN.

## Raycast Extension - Add Memory
The project includes a **Raycast extension** that allows you to quickly add memories to the review queue directly from your command bar, without switching to a browser or terminal.

### Features
-   **Quick Memory Entry:** Add memories instantly from Raycast with a simple command.
-   **Automatic Metadata Generation:** The API automatically generates a summary, category, and tags for your memory.
-   **Real-time Feedback:** View the generated metadata (category, description, tags) immediately after submission.
-   **Keyboard Shortcuts:** Copy JSON response, memory ID, or content with quick keyboard shortcuts.
-   **Error Handling:** Clear error messages if the API is unavailable or the request fails.

### Installation & Usage

Start the API from the repository root. Check the destination before submitting any text. Both the [add extension](raycast/add-memory/src/add-memory.tsx) and the [search extension](raycast/search-memories/src/search-memories.tsx) read the Raycast preference **MemoryAPI base URL** (default `http://127.0.0.1:17112`, the container). On another tailnet device, set it to `https://memory.<tailnet>.ts.net`. `MEMORY_URL`, a complete review-queue endpoint, still overrides it for the add extension. From the selected extension directory install its dependencies and run `npm run dev` in a separate terminal.

## Memory Review Frontend
The project includes a web-based frontend for reviewing memories before they are committed to the vector database. This allows you to inspect and modify the automatically generated summaries, categories, and tags.

1.  **Start the API server** (see "Run the API" above).
2.  **Open your browser** and navigate to:
    ```
    http://127.0.0.1:17112/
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

The [MCP server](src/app/memoryMcpServer.ts) runs as a separate stdio process with its own backend initialization. Run `bun run mcp` for development. A stdio client must launch its own process from this project root. There is no HTTP MCP route in the current build. Startup and diagnostic output can interfere with stdio framing. Verify initialization and tool discovery before relying on it.

| Current tool | Behavior |
| --- | --- |
| `search_memories` | Takes the search-and-summarize options above. Returns full hits and generated context. Use small limits. |
| `add_memory` | Accepts `Content` and returns a queue ID. Approval is still required. |
| `list_all_memories` | Bulk read of stored memories. Keep this administrative tool out of the desktop pilot. |

### Private MCP for Hermes and ChatGPT Desktop

**First prove REST search** with the [Hermes pilot](docs/plans/2026-12-11-hermes-memoryapi-pilot.md). Both Tailscale services remain admin-only. A separate agent host needs a search-only proxy or a tunnel to an isolated test service before it can participate.

**Planned connection.** Hermes and ChatGPT Desktop each launch a local copy of the same stdio MCP server. It acts as a REST client. It reads a fixed service origin from `MEMORYAPI_URL` and calls only `POST /api/memories/search` over loopback or private HTTPS. Start with `search_memories` taking a query and returning up to three stored hits with IDs. Keep database credentials on the API host. Reserve stdout for MCP frames. Redact queries, content and credentials from diagnostics, including server logs, before using private facts. The current `bun run mcp` process logs inputs and opens databases directly.

1. Configure Hermes to launch the local command. In ChatGPT Desktop, verify the installed build and account allow a private plugin with a local stdio command. Use a local thread and confirm the desktop host can reach the private origin. [Hermes MCP](https://hermesagent.com/docs/user-guide/features/mcp) · [ChatGPT plugins](https://help.openai.com/en/articles/20001256-plugins-in-chatgpt) · [Desktop stdio configuration](https://developers.openai.com/plugins/deploy/desktop-only)
2. On each client, check initialization and tool discovery. Expect only `search_memories`. Repeat the pilot's known fact, no evidence and outage checks. Confirm drafts stay hidden and inspect stdout and logs using synthetic inputs. A private connection still sends returned facts to the calling assistant.
3. After the backup and review checks pass, add explicit `add_memory` proposals via `POST /api/review/queue`. Require human approval in the UI. Keep bulk listing and administrative operations out of the client.

Desktop-local tools apply to local sessions. For future web or mobile access, check workspace eligibility for [Secure MCP Tunnel](https://developers.openai.com/api/docs/guides/secure-mcp-tunnels) and a private HTTP MCP endpoint. Keep the REST service private and limit the tunnel to authenticated, approved tools. [OpenAI connection options](https://help.openai.com/en/articles/12584461-connecting-custom-mcp-servers-in-chatgpt)

## HTTP File Testing in VS Code
To easily test API endpoints using the provided `.http` files (such as `src/samples/memoryApiTest.http`), install the **REST Client** extension for VS Code:

- Extension: [REST Client](https://marketplace.visualstudio.com/items?itemName=humao.rest-client)
- After installation, open any `.http` file and click the `Send Request` link above each request to execute it directly in VS Code and view the response inline.

This is useful for quickly verifying your API endpoints during development.


## Tag and category evaluation

Use `bun run eval:tagging` and `bun run eval:category` with their configured models. These scripts select test storage. See the [prompt findings](docs/evaluation/prompt-refinement-findings.md) for known benchmark limitations.

## Reports and privacy

Search aggregation can write Markdown reports, search history and diagnostic logs containing personal text. Keep them out of shared artifacts. Use synthetic test fixtures for evaluation.

### Extending the Project
- Add new categories or metadata fields in the `MemoryCategory` enum and `Memory` interface.
- Create new prompt templates in `src/prompts/` and use `PromptTemplateService` for custom classification or tagging tasks.
- Expand API endpoints for additional features (e.g., user authentication, advanced analytics).
- Add custom auto-tagging, categorization, or sentiment analysis using LM Studio and prompt templates.
