# Seed memories, production import and backup

**Status** — Proposed. Replaces the `docs/plans/seed-redesign/` set from `f4c5c1f`, which is still in git history.

## Context

The current seed (`src/samples/seedMemories.json`) has 26 rows covering 3 of 8 categories (17 Preference, 8 Note, 1 Event) and 25 of 61 tags. Ten rows have tools and none have projects. That is too narrow for useful dev data or for meaningful `eval:category`, `eval:tagging` and `eval:entities` runs.

**Goals:**

1. **Better seed memories.** Real but general, low-sensitivity facts about Matt, safe to keep in the repo and loaded in every environment.
2. **Production import.** A way to load private memories into production, with a review step that catches poor tag and category suggestions from local models.
3. **Backup.** A JSON export that round-trips through the import.

This is a single-owner personal system. Keep the mechanisms small.

## Files and roles

| File | Where | Content | Loaded into | Status |
|---|---|---|---|---|
| `src/samples/seedMemories.json` | repo | Real, general, low-sensitivity facts with broad coverage | dev, test, prod | `stored` |
| `src/samples/sampleMemories.json` | repo | Dev/test examples | dev, test | `draft` |
| private `memories.json` | outside the repo, path passed explicitly | Private production facts | prod only | `draft` by default |

The seed and sample rows match the current behavior of `src/scripts/seedEnvironment.ts`. The private file is the only new input. [The authoring guide](../evaluation/memory-authoring-guide.md) explains how to write rows and what belongs in which file.

## Production path

You'll use both a one-time bulk import and ongoing capture, and both land in the same review queue.

- **Bulk import.** `npm run seed:prod -- --file=/abs/path/memories.json`. The existing `seed:prod` script already requires `MEMORY_ALLOW_PRODUCTION_WRITES=true`. Private rows import as `draft` and go to the review UI. `--status=stored` is accepted only when every row supplies category, tags, tools and projects, because then there's no model output to review. The `--file` path must be absolute and outside the checkout, and it's never logged.
- **Ongoing capture.** Hermes, MCP and other agents propose drafts, and Matt approves them in the review UI.

## Identity

Each row may carry an optional owner-chosen `id` slug, such as `"id": "pref-short-release-checklists"`. It's not a database ID. On import:

| Case | Action |
|---|---|
| Known `id`, same content | Skip |
| Known `id`, changed content | Update (a new revision once H05/H06 land) |
| No `id` or new `id` | Insert. Reject an exact duplicate of existing content |
| Row missing from file | Nothing. Omission never deletes |

Re-running an import is safe. Store the slug in a nullable, unique `SourceId` column on `Memories`.

## Backup and export

- SQLite is the source of truth. Qdrant and Neo4j can be rebuilt from it.
- Add a read-only `export:json` script that writes every non-deleted memory to a path you choose outside the repo. It uses the seed file format plus `id`, `status`, `created` and `lastUpdated`.
- Back up with `export:json` plus a copy of the SQLite file. Restore by importing the export into empty stores, which re-embeds and re-projects.
- This is an operator CLI command. It doesn't conflict with H10.1, which removes bulk export from the MCP surface (`list_all_memories`).

## Work items

- [ ] **S1 · Validator.** Add an optional `id` to `SeedMemory` in `src/models/seedMemory.ts`. Add a pure Zod check (no storage or network) against `allCategories.json` and the flattened `allTags.json`. Report row, field and issue code. Never rewrite input. Add `npm run seed:validate -- --file=...` pinned to `MEMORY_DATA_ENV=test`.
  *Accept:* `seedValidation.test.ts` covers unknown category or tag, wrong case, blank content, duplicate ids, duplicate content, unknown fields and malformed JSON. The current seed passes.
- [ ] **S2 · Per-field entities and skipping supplied fields.** In `src/services/memoryRAGSystem.ts`, replace the single `hasExplicitEntities` flag with per-field handling. A missing field is inferred, an explicit `[]` is kept, and a populated field is normalized and kept. Skip classify, tag and summarize calls for fields the row already supplies. Embed from content.
  *Accept:* unit tests cover all 9 tools-by-projects combinations (missing, empty, populated) with model-call counts.
- [ ] **S3 · Import with `--file`, `--status` and `id`.** Extend `seedEnvironment.ts` and `src/services/seedMemoryLoader.ts`. Validate with S1 before opening any store. `--file` is allowed only in production. Add the `SourceId` column through the existing SQLite migration path.
  *Accept:* in test stores, importing the same file twice gives the same count; a changed row updates; a removed row survives; production without the opt-in refuses before reading the file.
- [ ] **S4 · Export.** Add `src/scripts/exportMemories.ts` and `npm run export:json -- --out=...`. It's read-only, refuses a path inside the repo, and works in any environment.
  *Accept:* in test stores, export then import into fresh stores reproduces content, labels, status and ids.
- [ ] **S5 · New seed content.** Owner task. Rewrite `seedMemories.json` using the authoring guide. Cover all 8 categories, most tags, tool and project positives and explicit `[]` negatives. Run `seed:validate`, then `npm run refresh:test` and `eval:category`, `eval:tagging` and `eval:entities` for a new baseline.
- [ ] **S6 · Private file.** Owner task, after S1–S4. Write `memories.json` outside the repo, import it as drafts, review it and keep a first `export:json` backup.

Order: S1 → S2 → S3 → S4. S5 can start now and only needs S1 for validation.

## Out of scope

- **Gathering more production content:** recommendation-engine data (favorites for movies, shows and games), the personal graph, and context harvested from Codex and Hermes. These belong in a separate conversation.
- **Review UI improvements.** Separate conversation.
- **Taxonomy consolidation** stays with R3 in the [daily-value roadmap](2026-12-21-daily-value-roadmap.md).
- **Retrieval evaluation** stays with H04.
- **LMEval snapshots** follow the [September ingestion plan](2026-09-03-ingestion-prompt-refinement.md).
- **A held-out eval set** separate from the seed can come later. Keep prompt few-shot examples out of both.

## Safety

Follow [AGENTS.md](../../AGENTS.md) and [data safety](../AI_AGENTS.md). Tests and evals use `MEMORY_DATA_ENV=test`, and imports call `assertCanWriteMemory` before reading sources. Reset and refresh keep `assertNotProduction`. Never copy rows from the private file into the repo, tests, prompts or commit messages.
