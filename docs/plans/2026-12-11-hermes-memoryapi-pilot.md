# Standalone MemoryAPI and Hermes pilot

OpenViking continues as Hermes's memory provider. Hermes uses MemoryAPI for explicit searches and helps you draft candidate memories for review. Start with standalone MemoryAPI. HomeBase hosting was retired on 2026-12-22. The service now runs as its own container behind `svc:memory` ([deployment plan](./2026-12-22-standalone-bun-docker-tailscale-service.md)).

## Start with the skill

On the Hermes host, copy the [memoryapi skill directory](../../integrations/hermes/skills/memoryapi/) from this checkout into the active profile's `skills/` directory. Copy the whole folder so `search.py` is available when you connect MemoryAPI. The default profile uses `~/.hermes/skills/`. Use the actual profile home for named profiles. Open a fresh private session and try this prompt. [Hermes skills guide](https://hermesagent.com/docs/user-guide/features/skills)

> /memoryapi Draft up to five memories worth keeping from our work on OWNER/REPO. Focus on durable decisions, my working preferences and lessons that would help next time. Give me the exact text and evidence for each so I can edit or select it.

Replace `OWNER/REPO` with one repository you have worked on with Hermes. You can draft the first list today while MemoryAPI is offline. For a Hermes-authored variant, share the starter skill with Hermes and ask it to create or update the local `memoryapi` skill using `skill_manage`. Keep the procedure in the skill and the candidate facts in chat for review.

## P1 · Verify standalone MemoryAPI

Use a disposable checkout and isolated test targets. Confirm the effective SQLite file, Qdrant collection and Neo4j target before starting. Keep inference available independently of MemoryAPI. If using LMApi, check its health and upstream model availability first.

```powershell
$env:MEMORY_DATA_ENV = 'test'
$env:MEMORY_ALLOW_PRODUCTION_WRITES = 'false'
$env:MEMORYAPI_BIND_HOST = '127.0.0.1'
$env:PORT = '17108'
npm run api
```

From another terminal, inspect `/api/status` and `/api/status/model-provider` at `http://127.0.0.1:17108`. Require active stores and inference. Check the review UI at the same base address. Create and approve a synthetic fact in the test review UI, such as “Project Alder chose SQLite for local review.” Search for it with `POST /api/memories/search` and JSON `{"query":"Project Alder local review database","limit":3}`. Require the expected content and record ID. [Data environment rules](../AI_AGENTS.md)

## P2 · Ask Hermes to search

Make `MEMORYAPI_URL` available to the Hermes process and restart the session. Use a loopback URL when Hermes and MemoryAPI share a host. For a separate Hermes machine, use a private HTTPS proxy that allows only `POST /api/memories/search`, or a loopback tunnel to a disposable test service. The helper can send a proxy bearer credential from `MEMORYAPI_SEARCH_TOKEN`. MemoryAPI's existing REST router includes write and administrative routes. Before using personal data, verify route-level access control and server-side approval filtering, including stale index entries.

Ask “Search MemoryAPI for the Project Alder local review database.” Check that Hermes actually ran the helper and that the answer matches the returned record ID. Try a query without a supported answer and then disconnect the endpoint. Hermes should distinguish lack of evidence from service failure. Roll back by removing the skill from the profile and clearing its connection settings.

## P3 · Prepare candidate memories

Ask “Use what you know about me and the projects we've worked on to draft a list of memories I might add to MemoryAPI. Check for possible duplicates.” Review the proposed text, supporting context and who or what each memory applies to. Hermes should flag uncertainty, stale information, conflicts and potential duplicates. The output is a list in chat for you to keep, edit or reject. Use synthetic context when qualifying this workflow.

## P4 · Submit selected memories

Add explicitly selected and edited text through the existing MemoryAPI review UI. Check that the pending record is absent from search, approve it in the UI, then ask Hermes to retrieve it in a fresh session. Verify the record ID. If a pending item appears in search, stop and fix server-side visibility before using personal data.

The helper and skill are available in this checkout. Record live Hermes acceptance and personal-data readiness separately in the [task checklist](../TASKS.md).

## Optional cue after the skill works

The [cue plugin](../../integrations/hermes/plugins/memoryapi-cue/) adds a fixed suggestion to load the skill when a short, top-level CLI request resembles recall or explicitly mentions saving to MemoryAPI. Hermes decides how to respond. The hook uses no service credentials and performs no lookup or write.

From the MemoryAPI checkout on the Hermes host, run the following for the default profile. For a named profile, copy into its actual home and run the plugin commands with that same profile selected. [Hermes plugin guide](https://hermesagent.com/docs/user-guide/features/plugins)

```bash
(
  set -eu
  profile_home="$HOME/.hermes"
  test -f "$profile_home/skills/memoryapi/SKILL.md"
  mkdir -p "$profile_home/plugins"
  test ! -e "$profile_home/plugins/memoryapi-cue"
  cp -R integrations/hermes/plugins/memoryapi-cue "$profile_home/plugins/"
  hermes plugins enable memoryapi-cue
  hermes plugins list
)
```

Start a fresh private CLI session. Try “What did we decide about the Alder review database?” and check whether Hermes consults the skill. Try “Explain SQLite joins” and “What did we decide? Don't use memory” as comparisons. To turn the cue off, run `hermes plugins disable memoryapi-cue` in that profile and start a fresh session. Explicit `/memoryapi` use remains available. Run the optional hook's offline tests with `python3 -B -m unittest discover -s integrations/hermes/tests -v`.
