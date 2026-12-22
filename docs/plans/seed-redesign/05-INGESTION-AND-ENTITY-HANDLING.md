# 05 · Ingestion and entity handling

**Prerequisites** — 02 and 03B. Capture incumbent behavior before changing it

**Estimate** — 1–2 engineer-days

**Status** — Proposed. No implementation evidence yet.

## Processing contract

Capture characterization tests for `memoryRAGSystem.ts` before editing. Currently either nonempty entity array suppresses extraction for both, empty tags can trigger replacement, supplied labels still invoke inference and logs suggest description while embedding uses content.

- [ ] In `seedMemoryLoader.ts` preserve omission through mapping. Check `memory.ts`, review forms, routers and host adapters for defaults that collapse missing into empty. Do not expose a client-selectable approval or bypass flag.
- [ ] Ordinary ingestion infers missing fields only. Preserve explicit arrays including empty. Reject null and invalid values. If one entity field is missing, call the extractor once and consume only that field. If both are present skip extraction. Keep explicit spellings through canonical alias lookup. Do not invent project links.
- [ ] Reviewed imports require complete validated annotations. Skip generative enrichment and suggestion calls, including unnecessary model initialization. Embed content through the configured embedding provider. Assert description changes alone cannot change embedding input.
- [ ] Raw evaluation sends content only through production rendering. Pipeline evaluation starts from identical content and records first response, retries, invalid labels, discarded values, fallback and final output. Never invoke publication from an evaluator.
- [ ] In `memoryTextProcessor.ts`, `promptTemplateService.ts` and `taskModelRuntime.ts` share task settings and validation with 08. Prefer bounded template caches without rendered personal content. Invalidate templates and parsed vocabularies on prompt or taxonomy version change, including hosted paths. Retain existing recovery contracts documented in [retry guidance](../../llm-response-validation-and-retry.md).

Roll back via the prior ordinary processing path only. Keep reviewed imports disabled if explicit fields cannot be guaranteed.

## Verification and acceptance

Run `npm test -- --runInBand memoryTextProcessor promptTemplateService taskModelRuntime` plus new ingestionMode tests. Cross missing, empty and populated tools with all three project states. Assert extractor call counts, preserved positives and negatives through SQL and projections, malformed-response recovery, cache reload in-process and zero generative calls for reviewed imports. Run host checks in 13.

## Fresh-session prompt

> In MemoryAPI read `README.md`, `AGENTS.md`, `docs/AI_AGENTS.md`, [execution order](00-OVERVIEW-AND-EXECUTION-ORDER.md) and [test matrix](13-TEST-MATRIX-AND-ACCEPTANCE.md). Work on 05 only. Separate reviewed import from inference and test every field-presence combination. Use synthetic fixtures under `MEMORY_DATA_ENV=test`. Respect owner files and private boundaries. Report tests, gaps and next dependency in `docs/TASKS.md`.
