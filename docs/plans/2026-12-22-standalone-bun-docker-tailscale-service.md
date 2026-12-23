---
type: implementation-plan
title: "MemoryApi: retire HomeBase, move to Bun, run as its own containers behind Tailscale Services"
description: "Plan to remove the HomeBase adapter, switch the runtime and package manager to Bun, and deploy MemoryApi as two loopback-only Docker containers (production and development) advertised as svc:memory and svc:memory-dev."
tags: [Plan, Deployment, Software]
status: in-progress  # merged to main; see "Remaining after the merge"
owner: "Matt / Agent"
created: 2026-12-22
updated: 2026-12-22
---

# MemoryApi: standalone Bun container behind a Tailscale Service

## Objective

Apply the AgentVault decision note *Tailscale Services hosting standard* (2026-12-22) and the
handoff *retire HomeBase; MemoryApi and LMApi as standalone Tailscale Services* to this repo.
VaultView (`svc:vault`) is the reference implementation.

When this plan is done, MemoryApi:

1. has no HomeBase code, build output or docs that describe HomeBase as a current option;
2. runs on Bun (runtime and package manager), with no Bun-only APIs in `src/`, so moving back to
   Node stays cheap;
3. runs as its own Docker container (`restart: unless-stopped`), published on loopback only;
4. is reachable on the tailnet as `https://memory.<tailnet>.ts.net`, advertised by the host
   (`tag:dev-service-host`) with `tailscale serve`.

## Decisions

Decisions from the handoff are not re-decided here. The rows marked **default** are choices
this plan makes so the work can proceed. Each is a single setting and is easy to change.

| Question | Decision | Why |
|---|---|---|
| HomeBase | **Retired.** Delete `src/host/`, `tsconfig.host.json`, `build:host`, `typecheck:host` and the CI steps. Mark the two `homebase-*` plan docs as retired, without deleting them. | Handoff §1. |
| Runtime | Bun 1.5 (`oven/bun:1.5` images). Express 4, Zod 3, the MCP SDK, esbuild and `sqlite3` stay. | Handoff §1. The library stack is unchanged, so going back to Node only means swapping scripts. |
| Portability rule | No `Bun.serve`, `Bun.file`, `bun:sqlite` or `Bun.$` in `src/`. Tests may use `bun test`'s Jest-compatible API, but nothing from `bun:test`. | Keeps `npm test` on Node working as `test:node`. |
| Containers | **Two containers from one image** (Matt, 2026-12-22): `memory` runs `production`, and `memory-dev` runs `development`. `test` has no container. | Matt wants a running dev instance next to production, so reseeding dev never touches prod. One process can't serve both. `config` (`configService.ts`) and `MemoryRAGSystem` (`memoryAPI.ts`) are import-time singletons, and the environment guards depend on that. Each container uses about 70 MB idle on Bun. |
| Service names | `svc:memory` (production) and `svc:memory-dev` (development) (Matt, 2026-12-22) | A service name is one DNS label, so `memory.dev.<tailnet>` isn't possible. |
| Host ports | `127.0.0.1:17112` (`MEMORYAPI_HOST_PORT`) and `127.0.0.1:17113` (`MEMORYAPI_DEV_HOST_PORT`), confirmed by Matt. Both map to container port `17107`. | `17107` stays the in-container port, so `PORT=17107` in `.env` and the Dockerfile keep their meaning. |
| Databases | **Stay in `docker-compose.databases.yml`, as their own compose project.** Add `restart: unless-stopped` to Qdrant and the prod and dev Neo4j instances. | Host scripts, seeds, evals and tests use the same databases across three data environments, so they have a different lifecycle from the API. Renaming that compose project would orphan its existing named volumes. |
| App compose project | `name: memoryapi-api` | Both compose files live in this folder. Without an explicit name, both default to the project `memoryapi`, and each `up`/`down` would treat the other's containers as orphans. |
| Container → databases | **Shared Docker network `memoryapi`** (Matt, 2026-12-22). The database compose project names its default network `memoryapi`. The API compose joins it as `external` and uses container names (`memoryapi-qdrant:6333`, `memoryapi-neo4j-prod:7687`, `memoryapi-neo4j-dev:7687`). | This doesn't depend on Docker Desktop's loopback forwarding. Host-side tests keep using the loopback ports. Start the databases before the API. Switching to the named network meant recreating the database containers once; the named volumes were kept. |
| Container → inference | `host.docker.internal` (Docker Desktop), set in the compose `environment`, not in `.env` | Ollama and LMApi run on the host. In a container, `localhost` is the container itself. |
| Inference provider | **default** Ollama on the host (`http://host.docker.internal:11434`), until LMApi ships as `svc:lmapi`. Then use `LLM_PROVIDER=lmapi` and `LLM_HOST=http://host.docker.internal:17100`. | LMApi is not running today, so the old HomeBase route (`/lmapi` on HomeBase's port) is gone. Ollama is running. Both values are compose variables. |
| Production writes | `MEMORY_ALLOW_PRODUCTION_WRITES` for `memory` comes from `MEMORYAPI_DOCKER_ALLOW_PRODUCTION_WRITES` in `.env` and defaults to `false`. It is hard-coded to `false` for `memory-dev`. | Without the opt-in, `sqlService` opens production read-only and won't create it. Production didn't exist on 2026-12-22 (no `data/prod/`, no `memoryapi_prod_memories` collection), so `memory` reports 503 until Matt opts in and creates or seeds it. HomeBase never set `MEMORY_DATA_ENV`, so its SQLite file holds development data. |
| SQLite location | Each container bind-mounts only its own folder: `./data/prod` → `/app/data/prod`, `./data/dev` → `/app/data/dev`. | Host scripts use the same files, so the SQLite history and the Qdrant collection stay in step. A container can't touch another environment's file. Rule: don't run host scripts against an environment while its container is up (stop `memory-dev` before `seed:dev`, `reset:dev` or `refresh:dev`), so SQLite has one writer. |
| Health | New `GET /api/health`: **200** when SQL and vector are reachable (`ok`, or `degraded` if graph or inference is down); **503** otherwise. Each check has a 3 s limit. This route backs the Dockerfile `HEALTHCHECK`. | AGENTS.md: Neo4j is optional and must never become a hard dependency, and the old `getHealth()` treated a missing graph as not ready. Search needs embeddings and Qdrant, not the ingestion models. Inference readiness is also a flag set once at startup, so it can't recover by itself. A permanent 503 would only make the container look broken. That non-recovering flag is a follow-up. |
| Unknown `/api/*` routes | JSON 404 | Handoff §3. The review UI is a static page with no client routes, so no SPA fallback is needed. |
| Tailnet access | **Admin-only.** `svc:memory` and `svc:memory-dev` go only into the `autogroup:admin` grant. No `tag:client`. | **MemoryApi has no server-side authentication.** The service exposes `POST`/`PUT`/`DELETE /api/memories*` and the review commit route. The Hermes pilot plan asks for a search-only proxy before a remote Hermes gets access. That needs its own decision, so it is not part of this plan. |

## Callers of this API (inventory, 2026-12-22, before any URL change)

Searched every repo under `C:\LocalDev\Projects`, plus `~/.claude/{skills,agents}`, `~/.codex`,
`~/.agents` and `~/.cursor`, for MemoryApi base URLs, `17107`, `/memoryapi` paths and
`MEMORYAPI_*` settings. LMEval has no runtime calls, which matches the boundary in AGENTS.md. No
Open WebUI config and no agent MCP config point at MemoryApi over HTTP. The MCP server
(`src/app/memoryMcpServer.ts`) is stdio and calls the services in-process.

| Caller | Where | Current target | Action |
|---|---|---|---|
| Hermes `memoryapi` skill | `integrations/hermes/skills/memoryapi/search.py` | `MEMORYAPI_URL` env var. It accepts an empty path or `/memoryapi` (the HomeBase mount). | Only an empty path is accepted from now on, because the `/memoryapi` prefix no longer exists. The URL stays in config. The Hermes host's `MEMORYAPI_URL` is set outside this repo, and Hermes on a `tag:hermes` host also needs a policy grant (see **Access** below). |
| Raycast `add-memory` | `raycast/add-memory/src/add-memory.tsx` | `MEMORY_URL`. Its fallback is a hard-coded LAN IP on port 3000. | Read a Raycast preference `apiBaseUrl` (default `http://127.0.0.1:17112`), with `MEMORY_URL` kept as an override. |
| Raycast `search-memories` | `raycast/search-memories/src/search-memories.tsx` | Hard-coded `http://localhost:3000` | The same preference. |
| SourceManager project registry | `SourceManager/data/projects.json` (and its backups and examples) | Dev service on `17107`, `tailscaleServiceName: memory`, disabled, target `127.0.0.1:17107` | **Other repo, not changed here.** Point it at the container (`127.0.0.1:17112`, health `/api/health`), or drop the managed dev service. |
| SourceManager hosted-module map | `SourceManager/src/config.ts:126` | HomeBase host module `dist/host/index.js`, mounted at `/MemoryApi` | **Other repo.** Remove it together with the rest of SourceManager's HomeBase support. |
| HomeBase registry | `HomeBase/config/homebase.json`, `homebase.docker.json`, `.env*` | `memoryapi` app enabled, loading `dist/host/index.js` | **Other repo.** Disable or remove the entry, because that bundle no longer exists. HomeBase's own SQLite file for MemoryApi (`HomeBase/data/apps/memoryapi/memory.db`, last written 2026-12-11) is not migrated. Its vectors went into the shared dev Qdrant collection. |
| VaultView, DevPlanner, ClawSessionScrubber, promptfoo-poc, AgentVault | docs, fixtures, session samples | Prose mentions and old plans only | None. |

## Phases

### 1 — Remove HomeBase
- Delete `src/host/` (adapter, config, contracts, index, tests) and `tsconfig.host.json`.
- `package.json`: drop `build:host` and `typecheck:host`. CI: drop the two host steps.
  Dockerfile and `.dockerignore`: drop `tsconfig.host.json`.
- `src/app/index.ts`: remove the HomeBase wording from the comments. The router stays
  base-path-unaware.
- README: replace "Running under HomeBase" with "Running as a container / Tailscale Service".
  This also removes the real tailnet hostname that the README had committed. AGENTS.md: update
  the code layout and the reading table. `docs/plans/homebase-*.md`: add a "Retired 2026-12-22"
  banner at the top.

### 2 — Bun
- `bun install` creates `bun.lock`. Delete `package-lock.json`. Drop `tsx` and `nodemon`
  (`bun --watch`). Keep `cross-env`, since Bun runs it fine and it keeps `test:node` unchanged.
- Scripts: `dev` = `bun --watch src/app/server.ts`; `api` / `mcp` / scripts = `bun <file>`;
  `start` = `bun dist/index.js`; `build` = `tsc --noEmit && bun scripts/build-standalone.mjs`.
- Tests: `test` = `bun test src`, pinned to `MEMORY_DATA_ENV=test`. `test:node` = the current
  Jest command, unchanged.
- The probe on 2026-12-22 (details under **Results**) showed that `bun test` runs the
  Jest suites, except for `jest.unstable_mockModule`, which Bun doesn't provide. Four suites use it
  (`modelClients`, `ragOrchestrator`, `seedEnvironment`, `vectorService`). They get a one-line
  fallback (`jest.unstable_mockModule ?? jest.mock`), which keeps the same factory semantics on
  both runners.
- Verify that the native `sqlite3` addon loads under Bun, on Windows and in the Linux image.

### 3 — Container
- `Dockerfile`: build, production-dependencies and runtime stages on `oven/bun:1.5`. It installs
  `curl` and adds a `HEALTHCHECK` against `/api/health`. It keeps the `src → dist/src` symlink,
  so relative prompt and vocabulary paths still resolve.
- `docker-compose.yml` becomes the production compose (the VaultView pattern): `name:
  memoryapi-api`, and two services from one image. `memory` runs `production` on
  `127.0.0.1:${MEMORYAPI_HOST_PORT:-17112}:17107` and mounts `./data/prod`. `memory-dev` runs
  `development` on `127.0.0.1:${MEMORYAPI_DEV_HOST_PORT:-17113}:17107` and mounts `./data/dev`.
  Both have `restart: unless-stopped`, join the external network `memoryapi`, add
  `extra_hosts: host.docker.internal:host-gateway` for inference, and set explicit `environment`.
  The old bind-mounted dev compose is removed. Day-to-day code work is `bun run dev` on the host.
- `docker-compose.databases.yml`: add `restart: unless-stopped` to `qdrant`, `neo4j-prod` and
  `neo4j-dev`. `neo4j-test` stays manual. Name the default network `memoryapi`.
- Add `/api/health` and a JSON 404 for unknown `/api/*` routes.

### 4 — Tailscale Services (Matt applies the policy; the host commands can run once the policy is in)
- Policy additions: see **Access**.
- Admin console → Services → define `svc:memory` and `svc:memory-dev`, each with endpoint `tcp:443`.
- On tiny-tower:
  `tailscale serve --service=svc:memory --https=443 http://127.0.0.1:17112` and
  `tailscale serve --service=svc:memory-dev --https=443 http://127.0.0.1:17113`.
- Add both rows to the registry table in the AgentVault hosting standard:
  `svc:memory` → `127.0.0.1:17112` and `svc:memory-dev` → `127.0.0.1:17113`, both `tag:dev-service-host`.

### 5 — Callers
- Update the Hermes helper and the Raycast extensions as in the inventory. The other repos are
  follow-ups for Matt.

## Access (tailnet policy additions, for Matt to apply)

1. Header comments: `// svc:memory -> http://127.0.0.1:17112` and `// svc:memory-dev -> http://127.0.0.1:17113`.
2. Add `"svc:memory"` and `"svc:memory-dev"` to the `dst` of the `autogroup:admin` grant on port 443. **Not** to `tag:client`.
3. `"svc:memory": ["tag:dev-service-host"]` and `"svc:memory-dev": ["tag:dev-service-host"]` under `autoApprovers.services`.
4. Optional, and only after the auth decision: Hermes on a `tag:hermes` host →
   `{"src": ["tag:hermes"], "dst": ["svc:memory"], "ip": ["443"]}`. Same-host callers on tiny-tower
   use `http://127.0.0.1:17112` instead of a `tag:dev-service-host` self-grant.

## Done when
- `docker compose ps` shows `memory` and `memory-dev` as `(healthy)`, and `/api/health` returns 200 on `127.0.0.1:17112` and `127.0.0.1:17113`.
- `https://memory.<tailnet>.ts.net/api/health` and `https://memory-dev.<tailnet>.ts.net/api/health` answer from another tailnet device.
- No HomeBase references remain in code. The docs mark HomeBase as retired.
- `bun run test` and `npm run test:node` both pass. The memory comparison is recorded below.

## Remaining after the merge

- [x] Phase 4: `svc:memory` and `svc:memory-dev` are served. On 2026-12-22 Matt opened both review UIs over HTTPS at their tailnet addresses, with every database and the model provider showing as up (production 26 memories, development 74).
- [ ] Add both services to the AgentVault registry table.
- [ ] Follow up on the SourceManager and HomeBase entries in the caller inventory.
- [ ] Pin the Qdrant image or upgrade `@qdrant/js-client-rest`.
- [ ] Make the inference readiness flag recover without a restart.

Production was created on 2026-12-22, after the checks recorded below, and holds 26 memories.
`/api/health` on `127.0.0.1:17112` now returns 200. LMApi runs on port 17100; VaultView uses 17114.

## Results

### Baseline (before any change, 2026-12-22)
- Node 24.22.1, `npm test` (Jest 30, ESM): **15/15 suites, 131/131 tests pass**.
- Probe, unchanged suites under `bun test src` (Bun 1.5.0): 102 pass, 5 fail, 107 tests run.
  The five failing files all fail at `jest.unstable_mockModule is not a function`. One of them is
  the HomeBase adapter test, which this plan deletes.
- At the time, Qdrant and Neo4j were not running, nothing listened on LMApi or HomeBase ports, and
  Ollama was on `:11434`.

### After migration (2026-12-22)
- `bun run test` (Bun 1.5.0): **126/126 pass**, 15 files. `bun run test:node` (Node 24.22.1, Jest):
  **126/126 pass**, 15 suites. The count drops from 131 to 126 because the 9 HomeBase adapter tests
  were removed and 4 `/api/health` tests were added.
- Bun changes in the tests: a per-file `mockModule` shim (`jest.unstable_mockModule ?? jest.mock`),
  and an explicit `mockReset` in `seedEnvironment.test.ts`. Under Node, Jest's `resetMocks` config
  did that implicitly. Bun's runner doesn't read the Jest config in `package.json`.
- `bun run build` and `bun run verify:distribution` (the built `dist/index.js` imported on Node)
  pass. `verify:data-isolation` passes. No Bun-only APIs in `src/`.
- The native `sqlite3` addon loads under Bun on Windows (the `sqlService` integration suite) and in
  the `oven/bun:1.5` image (SQLite 3.44.2). No `trustedDependencies` entry was needed.
- Single-container check (superseded the same day by the two-container layout): `memoryapi-api-api-1` was `(healthy)` on `127.0.0.1:17112`, on development data.
- Two containers on the shared `memoryapi` network (2026-12-22). Starting point: the HEAD baseline
  (`393551a`) was re-run in a clean export, with 15/15 suites and 131/131 tests passing on Node,
  and `build`, `verify:distribution`, `typecheck:host` and `build:host` all passing.
  - `memoryapi-api-memory-dev-1` is `(healthy)` on `127.0.0.1:17113`. `/api/health` returns 200 with
    SQL, vector, graph and inference `up`. `/api/status` reports 74 vectors, 354 graph nodes and 74
    SQL rows (`memoryapi_dev_memories`). `/api/nope` returns a JSON 404.
  - `memoryapi-api-memory-1` (production, `127.0.0.1:17112`) returns **503** `Unreachable: sql,
    vector`, with graph and inference `up`. This is expected: production doesn't exist yet (no
    `data/prod/memory.db`, no `memoryapi_prod_memories` collection), and without the write opt-in
    `sqlService` opens production read-only and won't create it. Next step for Matt: set
    `MEMORYAPI_DOCKER_ALLOW_PRODUCTION_WRITES=true` in `.env`, then either restart `memory`, which
    creates an empty store, or stop it and run `seed:prod` from the host to load the curated seeds.
  - After the change, `bun run test` and `bun run test:node` both pass 126/126, and `build`,
    `verify:distribution` and `verify:data-isolation` pass.
- The Qdrant server (`qdrant/qdrant:latest`, now 1.19.0) warns that the 1.15.1 JS client is out
  of its compatibility window. This existed before the migration. Follow-up: pin the image or
  upgrade `@qdrant/js-client-rest`.

### Memory, Node 24.22.1 vs Bun 1.5.0
Windows 11 (tiny-tower). The same `dist/index.js` build, `MEMORY_DATA_ENV=test`, on loopback port
17190, with Qdrant up and Neo4j-test down (graph degraded in both runs). The load was 2,000 GETs at
concurrency 20, cycling `/api/review/tags`, `/api/review/categories`, `/api/memories/stats` and `/`.
All 2,000 returned 2xx in every round. The load client is a Bun script, the same in all runs.
Memory is the process Working Set. Idle is measured 5 s after startup, and the peak is sampled
every 100 ms. Scripts: `measure.ps1` and `load.mjs`, the same method as VaultView.

| | Node | Bun | Δ |
|---|---|---|---|
| Idle | 91.1 / 91.1 MB | 68.9 / 70.0 MB | ≈ −24% |
| Peak under load | 266.9 / 248.3 MB | 115.2 / 110.9 MB | ≈ −55% |
| 5 s after load | 247.2 / 249.4 MB | 85.3 / 86.4 MB | ≈ −65% |
| Throughput | 1,020 / 961 rps | 3,318 / 3,109 rps | ≈ 3.2× |

Unlike VaultView, throughput differs here. These routes are light and asynchronous (a JSON
vocabulary read, one SQLite count, static files), so the runtime itself is the bottleneck.
Ingestion and search are dominated by model latency, so expect much smaller end-to-end gains there.
