# 06 · Taxonomy analysis and versioning

**Prerequisites** — 02 for research. 08–10 for adoption evidence

**Estimate** — 1–2 engineer-days

**Status** — Proposed. No implementation evidence yet.

## R3 research

Use [the comparison worksheet](../../evaluation/taxonomy-consolidation.md) and [R3](../2026-12-21-daily-value-roadmap.md). Keep the eight categories and 61 tags in `src/samples/allCategories.json` and `allTags.json` authoritative. Build the candidate beside them under `src/evals`. No production prompt edits.

- [ ] Count distinct rows and assignments, pairwise co-occurrence, category overlap and per-group errors. Separate public, draft and benchmark denominators. Use small synthetic fixtures before 11. Mark missing evidence unavailable. Any owner-approved private analysis of development data, suggestions or external metadata is a separate read-only activity. Use aggregate evidence only and suppress identifying combinations.
- [ ] Audit `normalization.ts` for collisions from lowercasing, title casing and singularization. Test exact vocabulary first, then unambiguous alias lookup. Preserve raw labels in restricted source records for reversal.
- [ ] Create a mapping with version pair, source, action (keep, alias, merge, remove, review), target when applicable, rationale and affected filter intents. Validate full source coverage, target membership, no cycles and no unresolved automatic conversions. Many-to-one mappings need original labels for undo.
- [ ] Compare v1 to the candidate using the same held-out families, models, settings and intent-level relevance judgments. Report gains and lost filters by slice. Keep changes to group descriptions or examples traceable. Never infer a gain solely from a smaller label space.

## Adoption boundary

After owner approval and 10, schedule coordinated vocabulary, renderer, example, filter, validator, UI and reporting changes. Preserve old query aliases and versioned record labels. Coordinate shared vocabulary separately by human review. Reindex only after reversible rehearsal. If filters or recall regress, restore v1 and reproject from saved labels.

## Verification and acceptance

Add taxonomyMapping tests. Run `npm test -- --runInBand taxonomyMapping normalization`. Require deterministic counts, complete mapping and exact round trip using retained originals. Block adoption on lost meaningful recall, unresolved mappings or missing local reproduction. No private access is needed to pass tooling tests.

## Fresh-session prompt

> In MemoryAPI read `README.md`, `AGENTS.md`, `docs/AI_AGENTS.md`, [execution order](00-OVERVIEW-AND-EXECUTION-ORDER.md) and [test matrix](13-TEST-MATRIX-AND-ACCEPTANCE.md). Work on 06 only. Build reversible analysis and comparison tools. Keep the active vocabulary unchanged. Use synthetic fixtures under `MEMORY_DATA_ENV=test`. Respect owner files and private boundaries. Report tests, gaps and next dependency in `docs/TASKS.md`.
