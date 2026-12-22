# 11 · Dataset onboarding and release

**Prerequisites** — 02–05, 07–09A and owner-supplied public file. 10 for promotion only

**Estimate** — 1–2 engineer-days

**Status** — Proposed. No implementation evidence yet.

## Gate on owner delivery

Until Matt supplies a reviewed synthetic replacement, keep the legacy file disabled and use independent fixtures. Never create substitute owner content. An onboarding pass is read-only. A separate reviewed change activates the exact approved bytes.

- [ ] Validate the proposed public file with 02. Record byte hash, schema, category and tag coverage, duplicate groups, missing entities and unresolved labels. Return indexed issues to the owner. Do not repair source rows or set quotas. Require all eight categories for public release. Keep pilot and promotion coverage checks separate.
- [ ] Review public combinations for reidentification. Exclude real people, employers, private infrastructure, paths, transcripts, secrets and copied personal rows. Review prompt examples, docs and test snapshots. Audit the 48 draft samples independently. Quarantine unsafe examples and request corrections. Confirm draft-only loading.
- [ ] Inspect `feedbackQueries.json`, `memoryApiTest.http`, `semanticSearchQueries.json` and `src/prompts/tagging.txt` for unsupported Personal/Archive usage and overlap. Keep deliberate negative tests explicitly labeled. Route production prompt changes through 10. Never copy a sensitive example into a defect report. Block release while unsafe examples remain.
- [ ] Generate pending 07 candidates. After owner approval bind the public file hash to 03's source policy. Test the exact release candidate twice in disposable test stores. Compare counts by source and status, stable IDs and approved-only visibility. Verify preview would reject the public file for production using mocks.
- [ ] Review `.gitignore`, `.dockerignore`, `scripts/build-standalone.mjs`, `scripts/verify-distribution.mjs`, hosted bundle and CI artifact filters. Keep runtime vocabulary assets available. Scan tracked tree, release archive, generated reports and images for prohibited material. Verify backups and owner review for H03.5's tracked runtime artifacts. Replacing a file does not remove old commits. Record separate historical review before publication.

If validation or disclosure checks fail, disable the source. Only an earlier approved synthetic version can be restored. No publication, deletion or history edit is included.

## Verification and acceptance

Use the synthetic onboarding suite in 13 first. After the reviewed switch, run `npm run seed:test` twice only against verified disposable test targets, plus distribution and privacy checks. Require unchanged owner file hash, identical counts on replay, no draft recall, no private material and signed-off history disposition before release. Record outstanding blockers without marking publication complete.

## Fresh-session prompt

> In MemoryAPI read `README.md`, `AGENTS.md`, `docs/AI_AGENTS.md`, [execution order](00-OVERVIEW-AND-EXECUTION-ORDER.md) and [test matrix](13-TEST-MATRIX-AND-ACCEPTANCE.md). Work on 11 only. Validate the supplied public file unchanged and report blockers to the owner. Do not publish. Use synthetic fixtures under `MEMORY_DATA_ENV=test`. Respect owner files and private boundaries. Report tests, gaps and next dependency in `docs/TASKS.md`.
