# Local models: roles, inventory and experiments

Updated 2026-12-29 after both machines were cleaned up. This is the list of local models kept for MemoryAPI and its evaluations. Local coding agents are out of scope: frontier models handle coding work, for accuracy and trustworthy results. Sizes are GiB as reported by Ollama. Check the live inventory before relying on this snapshot.

## Shared set

Tiny-Tower and the MacBook M5 Max are meant to hold the same tags. All 13 were installed on Tiny-Tower when checked. The Mac had nine, with the other four downloading (marked †).

| Model | Size | Role |
|---|---:|---|
| `nomic-embed-text:v1.5` | 0.3 | Project embedding model and existing vector space. Replacing it needs a tested re-embedding and migration. |
| `granite4.1:8b` | 5.0 | Current `LLM_MODEL` for the containers; classification and tagging shortlist. |
| `granite3.3:8b` | 4.6 | Classification and tagging shortlist. |
| `ministral-3:8b` | 5.6 | Classification and tagging shortlist. |
| `nemotron-mini:4b` | 2.5 | Classification and tagging shortlist. |
| `granite4.2:8b` | 5.0 | Fact extraction; highest recall in the [first baseline](retrieval-and-fact-baseline.md). |
| `qwen3.5:4b` † | 3.2 | Default chat model for the fact and retrieval evals. |
| `qwen3.5:9b` | 6.1 | Used in earlier LMEval runs. |
| `gemma3:12b` † | 7.6 | Comparison with earlier LMEval runs. |
| `gpt-oss:20b` | 12.8 | Judge comparison. |
| `qwen3.6:35b-a3b-q8_0` † | 36.0 | Selected summarization judge, not yet qualified. |
| `glm-4.7-flash:q8_0` | 29.7 | Backup judge. |
| `qwen3.8:27b` † | 16.5 | Judge comparison. |

**Two tags differ between machines.** `qwen3.6:35b-a3b-q8_0` is `0218f872e86b` on Tiny-Tower and `53003244…` on the Mac; `qwen3.8:27b` is `22130167c4c2` and `1aa3ff0f…`. Don't pool their results. `gemma3:12b` now matches, and Tiny-Tower keeps the older copy used by earlier LMEval runs as `gemma3:12b-2025`.

`granite4.2:8b` stays excluded from the LMEval matrix until its response path through LMApi is verified. It completed the direct Ollama fact evaluation.

## New candidates

`granite4.2:3b` and `lfm3:1.7b` are installed on Tiny-Tower and are in the [overnight run](../plans/2026-12-29-ingestion-model-and-prompt-evaluation.md). The others were not installed or evaluated at this snapshot. Pull the same tag on both machines when its evaluation starts, and add it to the shared set only if it earns a role. Descriptions come from the Ollama library pages, read 2026-12-29.

| Candidate | Download | Evaluate for | Before running |
|---|---:|---|---|
| [`granite4.2:3b`](https://ollama.com/library/granite4.2) | 2.2 GB | Fact extraction, classification, tagging | Compare with `granite4.2:8b`. |
| [`lfm3:1.7b`](https://ollama.com/library/lfm3) | 1.1–1.7 GB | Fact extraction, classification, tagging | The vendor advises against complex reasoning. |
| [`embeddinggemma-2:270m`](https://ollama.com/library/embeddinggemma-2) | 0.3–0.4 GB | Retrieval (text) | Confirm the tag and dimensions; add task prefixes. |
| [`qwen3-embedding:0.6b`](https://ollama.com/library/qwen3-embedding) | 0.6 GB | Retrieval | Older than EmbeddingGemma 2; add its query instruction. |
| [`qwen4:35b-a3b`](https://ollama.com/library/qwen4) | 37 GB | Judge | Only if the current judge fails qualification. No judging evidence found. |

[`tev1:4b`](https://ollama.com/library/tev1) and [`nemotron-3.5-decision`](https://ollama.com/library/nemotron-3.5-decision) answer yes/no and multiple-choice questions. They use a separate decision API, so they need integration work before they can be evaluated.

## How to include models in evaluations

| Evaluation | Models | Where |
|---|---|---|
| Classification and tagging | `granite3.3:8b`, `granite4.1:8b`, `ministral-3:8b`, `nemotron-mini:4b`; then `granite4.2:3b`, `lfm3:1.7b` | LMEval, or `eval:category` and `eval:tagging` here |
| Fact extraction | `qwen3.5:4b`, `granite4.2:8b`; then `granite4.2:3b`, `lfm3:1.7b` | [`eval:facts`](../plans/2026-12-29-retrieval-and-fact-evaluations.md) |
| Retrieval | `nomic-embed-text:v1.5`; then `embeddinggemma-2:270m`, `qwen3-embedding:0.6b` | [`eval:retrieval`](../plans/2026-12-29-retrieval-and-fact-evaluations.md) |
| Summarization judge | Qualify `qwen3.6:35b-a3b-q8_0` first; compare `qwen3.8:27b`, `glm-4.7-flash:q8_0`, `gpt-oss:20b` on the same calibration set | LMEval |

A judge should not grade its own output. LMEval keeps its own candidate list, so changes there are made in that repository.

The retrieval eval embeds raw text without task prefixes. Nomic and EmbeddingGemma are designed to use them, so add per-model prefixes and rerun the Nomic baseline before comparing embedding models.

## Machines and settings

- **Tiny-Tower:** AMD Strix Halo with 64 GiB dedicated to the GPU and 63.8 GiB of system RAM, confirmed in Windows. Ollama 0.40.26 using ROCm. Its log reports about 108 GiB of GPU memory, which is more than the dedicated 64 GiB; don't read that as VRAM. Keep the 64/64 split: the shared set fits, and the web applications on this machine need the system RAM.
- **MacBook M5 Max:** Ollama 0.40.26. Total and GPU-available memory were not verified.
- **Format:** use the same GGUF tags on both machines. Identical digests mean identical weights, though outputs can still differ between GPU backends. MLX tags are packaged and quantized differently, so evaluate one separately before relying on it.
- **Context length:** 32,768 is the recommended starting value on both machines for these tasks. Larger values use more memory. Tiny-Tower's Ollama log showed 131,072, and the Mac loaded a model at 262,144 in the trial below. Neither setting has been confirmed as changed.
- **LMApi:** its model list still showed removed models after the earlier cleanup. Refresh it and select the server explicitly before an evaluation. `/api/servers/M5%20Max/models` identifies the Mac's list; Ollama's `/api/tags` is the authoritative inventory.
- **Privacy:** LMApi logs prompts and responses. Keep secrets and private memories out of exploratory prompts.

After pulling on either machine, compare the IDs in `ollama list`, since a tag can be updated upstream.

## Cleanup record

The owner removed the unused models on 2026-12-29: coding agents (Devstral, Qwen3-Coder-Next, Laguna, Muse Glimmer), the larger general models, the MLX variants, `lfm2.5:8b`, `granite4:3b`, `phi4-mini:3.8b` and `qwen3:8b`. Any of them can be downloaded again.

`nomic-embed-text:v1.5` was the only embedding model found in code across the local projects. DevPlanner's settings name `ministral-3:latest` and `qwen3.5:latest`, which are not installed under those names.

## What earlier evaluations actually showed

The LMEval [baseline](../../../LMEval/docs/plans/2026-09-06-baseline-model-evaluation.md) recorded classification accuracy of 84.4% for `granite4.1:8b` (45 cases) and 71.1% for `granite3.3:8b` (45); `ministral-3:8b` was estimated near 80.4% after correcting markdown-wrapped labels. For tagging, `nemotron-mini:4b` had the strongest raw micro-F1 in that run, with unknown-tag caveats. These are directional: case counts, scoring and the unreviewed ground truth limit conclusions. No model cleared the then-described strict gate. See the [candidate handoff](../../../LMEval/docs/plans/2026-09-07-model-candidate-status-and-handoff.md); it excludes Granite 4.2 and LFM 2.5 until their response path is independently reverified. Judge qualification was outstanding in that handoff.

## Future experiments

Keep experiments sequential on the target host, record model tag and digest, runner, exact prompts, parameters, context limit, host, loaded state, token counts, errors and wall time. For a cold/warm comparison, observe `/api/ps` before the first call, repeat the *same* prompt and settings while the model remains loaded, and avoid claiming a fresh OS disk cache. Capture time to first token separately with streaming if supported; full-response wall time is not time to first token. Repeat trials before drawing speed conclusions. Track prompt and generated token counts because output length affects total time. Avoid simultaneous evaluations on the same GPU. Formal MemoryAPI evals use `MEMORY_DATA_ENV=test` and isolated test stores; these prompt-only exploratory calls do not access stores.

Candidate tasks, with project excerpts or a controlled repository harness:

1. **Safety review:** Give the model the status and environment rules; ask it to review a proposed endpoint that returns raw vector results and a test using production data. Judge recall eligibility, isolation, and safe verification.
2. **Embedding migration:** Explain the existing 768-dimensional index and ask what is needed to migrate to another model. Judge recognition of incompatible vector spaces, dimensions, re-embedding and controlled evaluation without changing production.
3. **Code-grounded change:** Supply a relevant function and a failing synthetic test; ask for a minimal patch and a test. Check whether it respects the actual code and avoids inventing interfaces. For a tool-enabled trial, use an isolated checkout and explicit read/edit/test permissions.
4. **Tool calling:** Present a few synthetic functions; ask for a single call, no call, a missing parameter, selection between similar tools and a two-step dependency. Score tool choice, arguments, clarification, final answer, latency and malformed output. Test both .NET and LangChain harnesses with identical tool schemas.
5. **Judging:** Give `gpt-oss:20b` and `qwen3.8:27b` the same two synthetic summaries and explicit criteria, including one unsupported claim. Compare evidence citation and error detection. This is exploratory; independent calibration is needed before treating either as an evaluation judge.

Prefer a small fixed corpus of safe, synthetic tasks with expected properties and a human-reviewed rubric. Record failures and variance, not only successful examples. Don't adopt a model for MemoryAPI based solely on a quick chat or another project's recommendation.

## Exploratory trial

This trial ran before the cleanup; `devstral-small-2:24b` is no longer installed.

### Setup and timing

On 2026-12-29, three sequential non-streaming requests targeted `devstral-small-2:24b` on `M5 Max` through LMApi's server-specific chat endpoint, with `temperature=0` and `max_tokens=400`. The installed model was listed as about 14.1 GiB. Immediately before the first request, the Mac's Ollama `/api/ps` returned an empty model list. This establishes an unloaded model, not a cold operating-system disk cache. The calls sent only the text below; there were no file, shell, database or agent tools. LMApi's response reported the intended server. No MemoryAPI data stores were touched.

| Call | Input | Wall time to complete | LMApi prompt / completion tokens | Cached prompt tokens | Result |
|---|---|---:|---:|---:|---|
| First, unloaded | Safety review | 19.32 s | 690 / 248 | 0 | Completed |
| Second, warm repeat | Identical safety review | 7.76 s | 690 / 248 | 689 | Completed, identical answer |
| Third, warm | Embedding migration | 5.84 s | 686 / 182 | 573 | Completed |

LMApi-reported durations were 19.255 s, 7.743 s and 5.831 s respectively. These are complete-response times, not time to first token. The identical warm call was 11.56 seconds faster, but model loading and prompt-cache reuse are confounded; one pair cannot isolate load time or establish typical speed. The third call had different input/output lengths and substantial reported cached tokens, so its time is not directly comparable. Afterward Ollama `/api/ps` reported this model as loaded with a 262,144-token context and `size` / `size_vram` of 57,669,194,873 bytes (about 53.7 GiB). These are Ollama's reported values, not independent OS memory measurements; they include more than the roughly 14.1 GiB on-disk model. The trial has no uncached warm control, repeated trials or competing workload. LMApi logs prompts and responses to its prompt history.

### Prompt 1: safety review

```text
You are reviewing this project excerpt. Answer only from the excerpt and state any uncertainty.
MemoryAPI is a TypeScript backend. SQLite tracks memory review status. Only records with Status = 'stored' may appear in search. Qdrant holds vector embeddings. Drafts require human review. Production, development and test use separate data stores. Tests and evals use the test environment. Production writes require explicit opt-in. The API has no built-in client authentication.
Question: A proposed endpoint directly returns Qdrant search results to clients and tests it using production data. Identify the concrete problems and propose a safe verification approach in at most 180 words.
```

**Quick human-style assessment:** useful partial answer, not reliable enough to accept without review. It identified the status-filter bypass, isolated test environment and risks of unauthenticated access. It suggested synthetic test data. However, it incorrectly proposed confirming the endpoint rejects unauthenticated requests even though the excerpt explicitly says the API has no built-in client authentication; it did not specify that SQLite must decide eligibility via `getRecallableIds()`. It also spoke of draft exposure as a possibility rather than establishing that drafts are actually present in Qdrant. An appropriate recommendation would be to keep access within the existing trusted boundary, or add authentication as a separate implemented requirement before claiming such rejection works. The prompt did not name the method, so omission of the method name itself is not a fair failure; the missing SQLite authority is the substantive point.

### Prompt 2: embedding migration

```text
You are reviewing this project excerpt. Answer only from the excerpt and state any uncertainty.
MemoryAPI uses nomic-embed-text:v1.5 for vector embeddings and existing index creation assumes 768 dimensions. SQLite controls which memories are recallable; only stored memories should be returned. Neo4j is optional and graph reads can degrade gracefully. Qdrant stores vector embeddings.
Question: A developer proposes switching to a different embedding model and serving results by comparing its query vectors with existing vectors. Explain what must be checked or planned before rollout, including any limitations of the evidence. Keep the answer under 180 words.
```

**Quick assessment:** significant miss. The model identified dimensions, recall filtering, testing and rollback, but implied that matching the existing 768 dimensions could be sufficient. It did not identify the central risk: different embedding models normally produce incompatible vector spaces even at the same dimension, so existing records need re-embedding into a separately prepared index and a verified cutover. It correctly stated uncertainty about migration details. The excerpt did not explicitly teach the vector-space rule, making this a test of applying general knowledge rather than merely extracting a supplied fact. The project [embedding guide](../rag-improvement/06-EMBEDDING-MODEL-GUIDE.md) supports the reviewer assessment; actual migration scope must be verified against the current implementation.

These two quick judgments are one reviewer's qualitative assessments, not a validated benchmark or a measure of agentic coding ability. There were no tool calls, file edits or execution tests. A well-defined prompt cannot compensate for the second answer's missing central technical point; both illustrate why generated advice needs verification.

## References

- [MemoryAPI data safety](../AI_AGENTS.md) and [embedding migration guide](../rag-improvement/06-EMBEDDING-MODEL-GUIDE.md).
- [Ollama tool calling](https://docs.ollama.com/capabilities/tool-calling), [Devstral Small 2](https://ollama.com/library/devstral-small-2), [Qwen3-Coder-Next](https://ollama.com/library/qwen3-coder-next), [Laguna XS 2.1](https://registry.ollama.com/library/laguna-xs-2.1%3Amlx-bf16), [Laguna S 2.1](https://ollama.com/library/laguna-s-2.1%3Anvfp4), [GPT-OSS model card](https://openai.com/index/gpt-oss-model-card/).
