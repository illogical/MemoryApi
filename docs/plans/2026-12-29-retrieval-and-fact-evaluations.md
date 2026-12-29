# Retrieval and fact extraction evaluations

## Run locally

Use `ollama list` to choose installed tags. Run commands from the repository root. Each command pins the test environment, checks the local inventory at 127.0.0.1 port 11434 and prints Markdown to stdout. Redirect stdout to a new Markdown file to preserve a run. Both tasks use synthetic fixtures in memory. Review the [initial results](../evaluation/retrieval-and-fact-baseline.md).

```powershell
bun run eval:retrieval
bun run eval:retrieval --embedding=nomic-embed-text:v1.5 --model=qwen3.5:4b
bun run eval:facts --prompt=v1 --model=qwen3.5:4b,granite4.2:8b
bun run eval:facts --prompt=v2 --model=qwen3.5:4b,granite4.2:8b
bun run eval:facts --prompt=v2 --filter --model=granite4.2:8b,qwen3.5:4b
```

### Retrieval

Pass comma-separated embedding models with `--embedding`. Each rebuilds all vectors through MemoryAPI's Ollama embedding client. The default is `nomic-embed-text:v1.5`. Optional `--model` chat models each rerank the same five cosine candidates per embedding using anonymous positions and may return silence. Unknown or repeated positions count as errors.

Compare exact cosine, a 0.60 cosine cutoff, exact project and tool boosts, simulated one-hop expansion, SQLite FTS5 and reciprocal rank fusion. Expansion adds up to five neighbors of the first two hits before selecting five. The related-project heuristic uses the first matching project's tool. SQLite searches content using OR across query terms. Fusion sums reciprocal ranks with offset 60. All parameters are experimental.

Hit@1 and Hit@5 count answerable queries with the labeled item at the stated depth. MRR@5 averages reciprocal rank with zero for a miss. Unwanted counts negative questions with any returned candidate. Empty counts successful abstentions across both groups. A returned candidate measures exposure to weak evidence. Actual display decisions require conversation replay. Timing covers lexical lookup, vector query embedding plus cosine ranking, or the additional chat call for reranking. Compare timings within a stage. Errors count as missed evidence and fail the run.

### Fact extraction

Run a completed user turn alone. The default prompt v1 requests verbatim claims. The v2 variant emphasizes exclusions, first-person subjects and project constraints. The optional filter skips explicit retention objections and credential patterns before inference. Check the raw run first. Compare explicit requests and simple rules with every model. The default chat model is `qwen3.5:4b`.

The scorer ignores case, outer whitespace and final sentence punctuation. Each expected excerpt earns credit once. Extra claims include duplicates and paraphrases, so review mismatches before drawing semantic conclusions. Reported calls include failures. Token totals cover completed calls with provider counts. A missing expected claim always reduces recall. A run exits nonzero for invalid responses, provider errors, excluded drafts, model precision below 90% or model recall below 80%. The two deterministic controls provide reference scores. Retrieval quality remains descriptive while the corpus matures.

## Candidate models

These candidates from the [model inventory](../evaluation/2026-12-29-local-model-inventory-and-experiments.md#new-candidates) haven't been run. Pull each before using its command.

```powershell
ollama pull granite4.2:3b
ollama pull lfm3:1.7b
bun run eval:facts --prompt=v2 --model=qwen3.5:4b,granite4.2:8b,granite4.2:3b,lfm3:1.7b
bun run eval:facts --prompt=v2 --filter --model=qwen3.5:4b,granite4.2:8b,granite4.2:3b,lfm3:1.7b

ollama pull embeddinggemma-2:270m
ollama pull qwen3-embedding:0.6b
bun run eval:retrieval --embedding=nomic-embed-text:v1.5,embeddinggemma-2:270m,qwen3-embedding:0.6b
```

The retrieval eval adds no task prefixes. Add the prefixes or query instruction each embedding model expects, and rerun the Nomic baseline, before comparing results. The v2 prompt was developed on the current fact fixtures, so treat candidate scores on them as development results.

## Next experiments

Start with synthetic data in memory under [test data rules](../AI_AGENTS.md). Run retrieval independently of capture so a missed fact can be attributed to the correct step. Use [Mem0 replay research](./2026-12-29-mem0-research.md) for extraction and reuse evidence IDs for [conversation replay](./2026-12-29-conversational-discovery-engine.md).

1. Freeze a synthetic corpus, relevance labels and abstentions. Compare exact cosine ranking of content embeddings against entity matching, lexical search and shared tool or project expansion at the same final limit. Record top hits, missed IDs, wrong context, latency and empty answers. Measure the current unfiltered ranking and a score cutoff independently. Validate gains against the actual test service before adopting a change.
2. Replay completed user turns with explicit requests, simple rules and a versioned Ollama prompt. Score each supported claim once, count misses and extra claims, and inspect false drafts. Record prompt and data hashes, model identity, settings, failures, tokens and latency. Keep raw inputs and generations out of reports.
3. Compare optional local reranking at fixed candidate depth. Review missed names before adding a production index. Repeat with fresh projects before tuning thresholds. Test previous exchanges and nearby approved facts independently after the user-only baseline. Apply the [original quality and safety gates](./2026-12-11-mem0-intelligent-extraction.md#ordered-experiment-and-decision-gates) before any private trial.

Acceptance requires repeatable scoring, explicit failures for incomplete runs, test-only execution, Markdown reports and automated scorer regression checks on Bun and Node. Keep model changes subject to human review and local reproduction. Begin with the synthetic retrieval baseline.
