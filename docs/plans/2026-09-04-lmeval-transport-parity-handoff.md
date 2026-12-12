# LMEval Transport Parity — Handoff Notes

**Status:** Addendum, 2026-09-04. Updated 2026-09-04 — items 1–3 below shipped in MemoryApi
commit `c7ecb9e` ("Refactor memory handling and model evaluation"): `LMApiClient` now posts
structured `messages` to `/api/chat/completions/any`, per-task `temperature`/`maxTokens` are
sourced from `config.TASK_MODELS` (`src/services/configService.ts`) instead of hardcoded literals
in `memoryTextProcessor.ts`, and the `<memory>` delimiter with closing-tag escaping is applied by
`wrapMemoryContent()` (`src/services/promptTemplateService.ts`). **Item 4 (the
`memory-eval-snapshot.v1` export and its declared `messageShape`) is not yet implemented** —
`ModelClient.transport` exists as groundwork (`'chat-messages'` / `'flattened-prompt'`) but no
export command or schema files under `docs/evaluation/schemas/` exist yet. See
`docs/plans/2026-09-03-ingestion-prompt-refinement.md` in this repo for the actual proposed fix
(TaskModelConfig per task, `LMApiClient` moving to structured chat messages, snapshot export).
This doc exists only to record precisely what LMEval needs from that plan so the two don't drift
apart when someone implements it.

**Target repository:** MemoryApi (this repository)
**Requested by:** LMEval — see `C:\LocalDev\Projects\LMEval\docs\TASK.md` Track A2 and the
cross-project review at
`C:\LocalDev\Projects\LMEval\docs\plans\2026-09-04-ingestion-eval-alignment-review.md`.

## The gap this addresses (closed for items 1–3, see status above)

LMEval measures prompts by posting structured `messages: [{role:'system',...},
{role:'user',...}]` to a chat-completions-shaped endpoint
(`PromptfooAdapter.buildLmapiProvider()`). MemoryApi's `LMApiClient.respond()` used to flatten the
same two messages into one `ROLE: content\n\nROLE: content` string and post it as `prompt` to
`/api/generate/any`, so a prompt that won in LMEval was not the prompt MemoryApi actually executed
in production. As of `c7ecb9e`, `LMApiClient.respond()` (`src/services/modelClients.ts`) posts
`{ model, messages, stream: false, temperature, max_tokens }` to `/api/chat/completions/any`
instead, matching LMEval's shape.

## What LMEval needs from the eventual fix

1. **Message shape — shipped.** `LMApiClient` posts the same `messages: [system, user]` structure
   LMEval already sends — no reordering, no additional messages, no re-flattening at a different
   layer (`src/services/modelClients.ts`, `LMApiClient.respond()`).

2. **Production parameter values, preserved exactly — shipped.** Now centralized in
   `config.TASK_MODELS` (`src/services/configService.ts`), overridable per task via
   `LLM_MODEL_CLASSIFICATION`/`LLM_MODEL_TAGGING`/`LLM_MODEL_SUMMARY`, and consumed by
   `MemoryTextProcessor` (`src/services/memoryTextProcessor.ts`) instead of hardcoded literals:
   - `summary`: `temperature: 0.3, maxTokens: 150`
   - `classification`: `temperature: 0.3, maxTokens: 50`
   - `tagging`: `temperature: 0.3, maxTokens: 100`
   - `extractEntities` (`memoryTextProcessor.ts:217`, unrelated to the three ingestion tasks,
     intentionally kept off `TASK_MODELS`): `temperature: 0.1, maxTokens: 200`

   These are the values a strict LMEval production-parity run should pass in per-run to override
   its own generous defaults (LMEval's built-in purpose templates default to `temperature 0.3` /
   `maxTokens 1000` — the temperature matches production deliberately, but `maxTokens` is
   intentionally *not* mirrored, since a thin default ceiling turns an ordinary LMEval tuning run
   into a silent-truncation false failure).

3. **The `<memory>` delimiter wrapper convention — shipped.** `wrapMemoryContent()`
   (`src/services/promptTemplateService.ts`) applies `<memory>\n...\n</memory>` and escapes a
   literal closing delimiter inside memory content (`</memory\s*>` → `&lt;/memory&gt;`, case
   insensitive). Any imported/exported test case that round-trips between MemoryApi and LMEval
   needs this wrapper preserved byte-for-byte inside the user message.

4. **A declared message-shape label matching LMEval's vocabulary**, once snapshot export exists.
   LMEval will record `transportProvenance.messageShape: 'chat-messages'` on every evaluation it
   runs (see LMEval's A1 implementation plan). When MemoryApi's snapshot export
   (`memory-eval-snapshot.v1`) ships, it should declare its own message shape using the same two
   values — `'chat-messages'` (post-refactor) or `'flattened-prompt'` (current/legacy) — so LMEval's
   later import guard (Track A10) can mechanically refuse a promotion record built against a
   transport it never actually exercised, rather than relying on a human to notice the mismatch.

## Non-goals of this doc

Does not propose an implementation approach for `TaskModelConfig`, the `LMApiClient` refactor, or
the snapshot exporter — `2026-09-03-ingestion-prompt-refinement.md` already owns that design. This
is scope-narrowing input for whoever implements it, not a competing plan.
