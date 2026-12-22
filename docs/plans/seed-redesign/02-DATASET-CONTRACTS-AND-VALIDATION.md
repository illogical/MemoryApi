# 02 · Dataset contracts and validation

**Prerequisites** — 01 and 03A

**Estimate** — 1–2 engineer-days

**Status** — Proposed. No implementation evidence yet.

## Contract

Use [the authoring guide](../../evaluation/memory-authoring-guide.md). Keep the `SeedMemoryFile` envelope and optional TypeScript fields for compatibility. Add a stricter curated schema using existing Zod in a pure module alongside `src/models/seedMemory.ts`. No config singleton, storage client, logging or network dependency.

- [ ] Expose `validateSeed(input, profile, vocabulary)` returning counts, issues and validated rows in memory. Select profile from trusted source policy. Curated public/private rows require nonblank content and description, exact canonical category and a tag array. Empty tags are valid. Require both entity arrays for gold and reviewed imports. Flag omissions as incomplete in authoring mode. Draft samples require nonblank content and validate any supplied metadata.
- [ ] Reject wrong types, unknown fields including status overrides, empty names, duplicate canonical entries and unknown labels. Compare against `Categories` and flattened `TagGroups[].Tags` from runtime JSON. Suggest canonical spelling without rewriting. Keep label validation separate from lossy singularization in `src/utils/normalization.ts`.
- [ ] Calculate SHA-256 of exact file bytes for approval and UTF-8 content for row linkage. For duplicate detection only, normalize whitespace and case. Reject exact duplicates within a curated batch, flag near matches for review. Never merge automatically.
- [ ] Add proposed `seed:validate` in `package.json` with test-pinned synthetic defaults. Share parser with 03 preview. Emit issue code, row index, field and counts only. Exit nonzero on any blocking error. Never echo JSON parse messages. Record dates, source IDs and approvals in the separate manifest described by 04 and 07.

## Compatibility

Test incomplete drafts and existing optional shapes without weakening import rules. Roll back the validator independently while leaving 03A denial in place.

## Verification and acceptance

Add `seedValidation.test.ts`. Run `npm test -- --runInBand seedValidation` and, after creation, `npm run seed:validate`. Cover malformed JSON, non-array envelope, missing fields, taxonomy drift, duplicates, hostile text and explicit negatives. Assert byte-identical inputs, no value leakage and zero clients. Both source profiles must pass synthetic positive and negative tests.

## Fresh-session prompt

> In MemoryAPI read `README.md`, `AGENTS.md`, `docs/AI_AGENTS.md`, [execution order](00-OVERVIEW-AND-EXECUTION-ORDER.md) and [test matrix](13-TEST-MATRIX-AND-ACCEPTANCE.md). Work on 02 only. Implement a pure validator and synthetic contract tests. Leave both owner files untouched. Use synthetic fixtures under `MEMORY_DATA_ENV=test`. Respect owner files and private boundaries. Report tests, gaps and next dependency in `docs/TASKS.md`.
