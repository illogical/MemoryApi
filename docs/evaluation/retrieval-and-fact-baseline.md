# Local Ollama baseline for discovery

[Run commands and scoring](../plans/2026-12-29-retrieval-and-fact-evaluations.md) · [Mem0 experiments](../plans/2026-12-29-mem0-research.md)

## Current decisions are hard to rank

The synthetic corpus contains 70 memories, 90 answerable questions and 20 ambiguous or unsupported questions. Nomic Embed Text v1.5 (`0a109f422b47`) embedded the raw questions and content. Qwen 3.5 4B (`2a654d98e6fb`) judged the top five cosine candidates. All runs completed without provider errors.

| Method | Correct first / 90 | Found in five / 90 | Unwanted results / 20 |
| --- | ---: | ---: | ---: |
| SQLite FTS5 | 22 | 81 | 20 |
| Cosine | 52 | 89 | 20 |
| Cosine with 0.60 cutoff | 51 | 87 | 20 |
| Project and tool matching | 58 | 89 | 20 |
| Simulated relationship expansion plus matching | 58 | 90 | 20 |
| Reciprocal rank fusion | 44 | 87 | 20 |
| Qwen reranking | 70 | 72 | 10 |

All 20 questions about replacements retrieved the current decision within five cosine hits. Every first result missed the labeled decision. The query names the previous tool, so lexical overlap can favor the retired choice. Review the paired evidence before changing ranking. Graph expansion recovered one missing related project with no gain at rank one. Qwen improved first answers and correctly abstained on ten negative questions, while losing evidence on 17 additional answerable questions relative to cosine. Its additional p95 was 752 ms in this run.

The corpus uses repeated templates and handcrafted relationships. SQLite FTS5 ran in memory, and exact cosine and shared-edge traversal ran in TypeScript. Validate with real questions, test Qdrant and Neo4j before changing serving behavior. A returned candidate still needs a separate decision about whether to display it.

## One-turn extraction

Each run had 50 expected facts and 50 abstentions. Five prompts expressed an explicit opt-out and five contained synthetic credentials. Both raw prompts drafted every opt-out, failing the exclusion check. The filter evaluated the text before calling the model and skipped those ten turns. Each raw model made 100 calls and each filtered model made 90.

| Method | Matched / 50 | Extra | Precision | Recall | Excluded drafts |
| --- | ---: | ---: | ---: | ---: | ---: |
| Explicit requests | 13 | 0 | 100% | 26% | 0 |
| Simple rules | 30 | 0 | 100% | 60% | 0 |
| Qwen 3.5 4B v1 | 36 | 5 | 87.8% | 72% | 5 |
| Granite 4.2 8B v1 | 34 | 5 | 87.2% | 68% | 5 |
| Qwen 3.5 4B v2 | 43 | 5 | 89.6% | 86% | 5 |
| Granite 4.2 8B v2 | 49 | 5 | 90.7% | 98% | 5 |
| Qwen 3.5 4B v2 with filter | 43 | 0 | 100% | 86% | 0 |
| Granite 4.2 8B v2 with filter | 49 | 0 | 100% | 98% | 0 |

Granite 4.2 8B (`f586c02fdecd`) missed project-6, a language support statement. The filtered Granite repeat produced the same counts. The v2 prompt and filter were developed after observing these fixtures. Treat the scores as development results. The narrow regex covers the tested wording and can miss paraphrased objections. Exact scoring can penalize correct rewording.

For the next evaluation, freeze both variants and add independently labeled conversations with unfamiliar exclusions, multiple facts, repeats, corrections and confirmations. Evaluate prior context and nearby memories separately. Replay delivery twice and check for duplicate drafts. Use the original safety gates before private capture.
