# Seed memories, production import and backup

Use [TASKS](../TASKS.md) for progress. This guide covers the first backup and the proposed S1–S6 import and recovery work. It supersedes the seed-redesign documents preserved in git history.

## Production snapshot

- **2026-12-22.** The [deployment check](2026-12-22-standalone-bun-docker-tailscale-service.md#remaining-after-the-merge) recorded 26 production and 74 development memories. The earlier seed covered 3 categories and 25 tags.
- **2026-12-29.** A read-only check of `data/prod/memory.db` passed SQLite's quick check. All 26 rows were stored and undeleted. Content, description, category and case-normalized tags matched the earlier seed. SQLite contained 26 distinct vector IDs and 26 distinct graph IDs. The local Docker engine and API were unreachable during this check, so live index contents remain unverified.
- **Checkout on 2026-12-29.** The [seed](../../src/samples/seedMemories.json) has 128 rows across all 8 categories and 55 of 61 tags. None of the 128 texts matched those 26 rows verbatim. Preserve the existing records. Review possible semantic duplicates and changed preferences individually. Running `seed:prod` again would insert the file as stored records without that review.

## First production backup

1. On the service host, confirm the `memory` container's actual mount for `/app/data/prod`. Its default host file is `data/prod/memory.db`. Check `MEMORYAPI_DATA_PATH` for overrides. If the mounted database is missing or its identity is uncertain, stop and resolve the target before opening it.
2. Pick a new dated destination on encrypted storage outside the checkout. Pause approvals and other writers, stop `memory` with `docker compose stop memory`, and verify exclusive access. Record the source counts by status and deletion flag. Use a read-only SQLite connection and the [SQLite backup API](https://sqlite.org/backup.html) to capture a consistent snapshot including committed WAL data.
3. Open the snapshot read-only. Require `PRAGMA integrity_check` to return `ok`, `PRAGMA foreign_key_check` to return zero rows and the grouped counts and relationship totals to match the source. Record the timestamp, build revision, counts and checksum in the encrypted backup location. Protect failed copies from use as restore points.
4. Restart the existing container with `docker compose start memory` after releasing the source connection, including on backup failure. Check `/api/health` and `/api/status`. If verification failed, pause deployment and imports until a verified copy exists.
5. Schedule daily consistent snapshots using SQLite's online backup API with a read-only source. Store encrypted, versioned copies off-host with the recovery key held separately. Verify downloaded checksums and integrity, alert the owner on failure or a missed daily run and exercise the alert with a disposable destination. Keep the last verified copy through failures.

### Snapshot commands

For the first backup use the SQLite CLI on the host after step 2 stops writers. Replace the paths below with the verified source and a **new** destination. Run from the SQLite shell opened with `sqlite3 -readonly "<absolute source path>"`. A backup can overwrite an existing destination. Keep the source and snapshot on separate paths.

```sql
.bail on
SELECT Status, Deleted, COUNT(*) FROM Memories GROUP BY Status, Deleted;
SELECT COUNT(*), COUNT(DISTINCT VectorId), COUNT(DISTINCT GraphId) FROM MemoryDatabaseRelations;
.backup 'D:/REPLACE-WITH-ENCRYPTED-BACKUP-FOLDER/memory-YYYYMMDD-HHMM.db'
.quit
```

Reopen the destination with `sqlite3 -readonly "<absolute snapshot path>"`. Repeat the two SELECTs and run the integrity checks in step 3. Use `Get-FileHash -Algorithm SHA256 -LiteralPath "<snapshot-path>"` for the checksum. Always follow step 4 to resume service. [SQLite CLI reference](https://sqlite.org/cli.html)

### Reconcile the live stores

Inspect `active` and `count` for each store in `GET /api/status`. An inactive store can report zero. SQL counts all undeleted rows, Qdrant counts points and the graph field counts relationships. Use `MATCH (m:Memory) RETURN count(m)` for memory nodes. Compare a stable snapshot of non-deleted stored SQLite IDs through `MemoryDatabaseRelations` with point IDs in the production Qdrant collection and `Memory.id` values in production Neo4j. Use read-only access and page through all IDs. Check for missing, duplicate, orphaned and draft-only hits in each direction. Account for review status when comparing totals. Investigate mismatches before any repair or deployment. Keep the report to counts and opaque IDs outside the checkout.

**Goals:**

1. **Better seed memories.** Real but general, low-sensitivity facts about Matt, safe to keep in the repo and loaded in every environment.
2. **Production import.** A way to load private memories into production, with a review step that catches poor tag and category suggestions from local models.
3. **Recovery.** Preserve SQLite and prove a portable JSON round trip with rebuilt search indexes.

This is a single-owner personal system. Keep the mechanisms small.

## Files and roles

| File | Where | Content | Loaded into | Status |
|---|---|---|---|---|
| `src/samples/seedMemories.json` | repo | Real, general, low-sensitivity facts with broad coverage | dev, test, prod | `stored` |
| `src/samples/sampleMemories.json` | repo | Dev/test examples | dev, test | `draft` |
| Proposed private `memories.json` | outside the repo, path passed explicitly | Private production facts | prod only | `draft` |

The seed and sample rows match the current behavior of `src/scripts/seedEnvironment.ts`. The private file is the only new input. [The authoring guide](../evaluation/memory-authoring-guide.md) explains how to write rows and what belongs in which file.

## Planned production import

The current `seed:prod` reads the built-in seed. It does **not** implement private file selection. Passing a private path to it risks replaying the built-in file. Wait for S1–S4, the recovery rehearsal and tag review before importing.

- **Bulk import.** Require an explicit production write opt-in and an absolute `--file` path outside the checkout. Reject missing or invalid files before opening stores. Validate the entire file and preview counts with redacted errors. Keep paths and contents out of logs. All proposals enter the review UI as drafts. Reserve status preservation for isolated recovery.
- **Ongoing capture.** Hermes, MCP and other agents propose drafts, and Matt approves them in the review UI.

## Planned identity rules

Each row may carry an optional owner-chosen `id` slug, such as `"id": "pref-short-release-checklists"`. It's not a database ID. On import:

| Case | Action |
|---|---|
| Known `id`, same content | Skip |
| Known `id`, changed content | Queue a draft linked to the existing fact. Preserve the approved version until review |
| New `id` or missing `id` | Skip exact repeats. Flag conflicting source IDs for review. Insert new content as drafts |
| Row missing from file | Nothing. Omission never deletes |

S3 will store the slug in a nullable, unique `SourceId` column on `Memories`. The current seeder has no replay protection.

## Planned export and recovery rehearsal

SQLite is authoritative. Keep a full snapshot for database recovery. The planned read-only operator command `export:json` will export non-deleted records outside the repo with the authoring fields, optional source slug, stable memory ID, status and timestamps. Encrypt and verify it alongside the snapshot. Keep export off the agent tool list.

Rehearse both paths with synthetic records under `MEMORY_DATA_ENV=test`. Verify all three test targets first, disable reminder delivery and use fresh isolated destinations for each path. Keep production copies out of test.

1. Include stored, draft, rejected, archived and deleted examples. Capture a consistent test SQLite backup and a JSON export. Restore SQLite to an empty test directory. Separately, use a recovery-only importer into fresh test stores to preserve IDs and review states. The JSON path excludes deleted rows.
2. Rebuild Qdrant embeddings and Neo4j projections from undeleted records with `Status = stored`. Reconcile the new index IDs with SQLite. Compare memory IDs, source slugs, content, descriptions, categories, tags, tools, projects, timestamps and statuses. Verify SQLite-specific history and deleted rows on the full-copy path.
3. Search for each fixture by REST and MCP. Only stored, undeleted evidence should appear. Repeat the import and simulate interruption to check for duplicates or lost edits. Record pass/fail, store counts and discrepancies before enabling private import.

## Tag review before private import

Collect 20 questions Matt actually asks, with expected memory IDs or an explicit no-match outcome. Keep personal examples outside git. Compare the [current vocabulary](../../src/samples/allTags.json) with seed usage, read-only development usage, normalized tag suggestions and AgentVault frontmatter. Check where reviewers and the model disagree, including `Test` / `Testing`, `Prompt` / `Prompt Engineering` and the `Reminder` category and tag.

Record a sample decision for each confusing pair, usage counts, a proposed boundary or alias, and affected AgentVault labels and queries. Compare raw and recovered tag and category scores on isolated test data, then check recall on the same questions. Use synthetic equivalents for private cases. Bring merges and migration mappings to Matt for approval before editing vocabulary, prompts or vault labels. [Earlier hypotheses](2026-12-21-daily-value-roadmap.md)

## Implementation sequence

S1–S4 describe future commands and behavior. Track completion in [TASKS](../TASKS.md).

- **S1 · Validator.** Add an optional `id` to `SeedMemory` in `src/models/seedMemory.ts`. Add a pure Zod check (no storage or network) against `allCategories.json` and the flattened `allTags.json`. Report row, field and issue code. Never rewrite input. Add `npm run seed:validate -- --file=...` pinned to `MEMORY_DATA_ENV=test`.
  *Accept:* `seedValidation.test.ts` covers unknown category or tag, wrong case, blank content, duplicate ids, duplicate content, unknown fields and malformed JSON. The current seed passes.
- **S2 · Per-field entities and skipping supplied fields.** In `src/services/memoryRAGSystem.ts`, replace the single `hasExplicitEntities` flag with per-field handling. A missing field is inferred, an explicit `[]` is kept, and a populated field is normalized and kept. Skip classify, tag and summarize calls for fields the row already supplies. Embed from content.
  *Accept:* unit tests cover all 9 tools-by-projects combinations (missing, empty, populated) with model-call counts.
- **S3 · Repeat-safe private import.** Extend `seedEnvironment.ts` and `src/services/seedMemoryLoader.ts` with an explicit draft-only file mode and stable source IDs. Reject unknown flags. Validate before opening stores. Keep the operator entry point production-only and exercise the shared importer with synthetic test targets. Add the nullable unique `SourceId` column via SQLite migration.
  *Accept:* repeat imports leave counts unchanged, changed records require review, missing records survive and missing production authorization stops the command before it reads the file.
- **S4 · Export and recovery.** Add the read-only operator script `src/scripts/exportMemories.ts` and planned `npm run export:json -- --out=...`. Refuse paths inside the checkout. Implement the recovery-only path and complete both rehearsals above.
- **S5 · Validate the rewritten seed.** Check the 128 rows against the [authoring guide](../evaluation/memory-authoring-guide.md). The seed includes 29 rows with tools and 28 with projects, plus explicit empty arrays. After S1 validation, verify isolated test targets and disable reminder delivery. Run `npm run refresh:test`, then `npm run eval:category`, `npm run eval:tagging` and `npm run eval:entities`. Record a dated baseline.
- **S6 · Private file.** The December 29 search found no ready import file in the accessible folders. Review the two entries in the local legacy `data/memoryQueue.json` privately for prior publication, stale dates and duplicates. The SQL review queue is separate. Write only selected, current facts to an encrypted external `memories.json`. Preview redacted counts, import as drafts, approve individually, check recall and verify a fresh backup and export.

Take the SQLite backup first. Implement S1 → S2 → S3 → S4. Run S5 after validation is available. Complete recovery and tag review before S6.

## Out of scope

- **Gathering more production content:** recommendation-engine data (favorites for movies, shows and games), the personal graph, and context harvested from Codex and Hermes. These belong in a separate conversation.
- **Review UI improvements.** Separate conversation.
- **Vocabulary migration** follows the owner's review of the tag analysis above.
- **Retrieval evaluation** stays with H04.
- **LMEval snapshots** follow the [September ingestion plan](2026-09-03-ingestion-prompt-refinement.md).
- **A held-out eval set** separate from the seed can come later. Keep prompt few-shot examples out of both.

## Safety

Follow [AGENTS.md](../../AGENTS.md) and [data safety](../AI_AGENTS.md). Tests and evals use `MEMORY_DATA_ENV=test`, and imports call `assertCanWriteMemory` before reading sources. Reset and refresh keep `assertNotProduction`. Never copy rows from the private file into the repo, tests, prompts or commit messages.
