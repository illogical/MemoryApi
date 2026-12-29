# Choosing prompts and local models for ingestion

Compares the original ingestion prompts with rewritten ones across the local models. Production wording in `src/prompts/` stays the same until a winner is chosen. The one edit so far is a corrected placeholder in `tag_suggestion.md`.

Next steps and known weaknesses: [next-run plan](2026-12-29-next-ingestion-eval-run.md).

## What is compared

| Condition | Meaning |
|---|---|
| `v0-flat` | Original prompt sent as one `SYSTEM: … USER: …` string. This is what `OllamaModelClient` does, and Compose defaults to that provider. |
| `v0` | Original prompt sent as separate system and user messages. |
| `v1` | Rewrite with definitions, tie-breakers and rules for commonly confused labels. |
| `v2` | Rewrite in a different shape: a question list for categories, a glossary for tags, one short paragraph for summaries. |
| `v3` | Second rewrite, aimed at the mistakes `v0`–`v2` made in the first partial results. See [What v3 changes](#what-v3-changes). |
| `-json` | The same prompt with Ollama restricted to a JSON schema. Category and tag schemas list the allowed values. |

The originals are frozen in `src/evaluation/prompts/*.v0.txt` so later results can always be compared with them.

Tag suggestion and search-result aggregation have only `v0` (original) and `v1` (first rewrite).

Tasks are classification, tagging, summaries, entity extraction, tag suggestion and aggregation. For the first four, labels come from 172 LMEval benchmark cases, copied unchanged and still awaiting human review, and the 128 seed memories. Every request uses temperature 0, although production uses 0.3 for the three main tasks and 0.1 for entities, so `v0-flat` isolates the message format rather than reproducing production exactly.

## What v3 changes

| Prompt | Mistake seen | Change |
|---|---|---|
| Classification | Prompts labeled Idea or Note; facts labeled Preference | Judge the kind of text, not its topic, with those pairs contrasted directly |
| Tagging | Group headings returned as tags, invented tags, vague extras such as Workflow | One flat glossary, narrower meanings for overused tags, a check that removes assumptions |
| Summary | Longer than the memory, added units and opinions | Shorten by deleting words, and return short memories unchanged |
| Entities | Obvious names skipped, explanations after the JSON | Find every name first, then sort it; examples include an empty answer |
| Tag suggestion | `{tags}` was never filled in, so the model couldn't avoid existing tags | Existing tags supplied, about a third of the length |
| Aggregation | The query was never sent; cluster calls carried the wrong system message | Query supplied, only the requested format described, one system message |

`v3` was written after reading failures in the visible cases, so expect its scores there to run high. Only the held-back cases give a fair final comparison.

The suggestion and aggregation `v0` conditions reproduce the defects in the last two rows. Production no longer has the placeholder or system-message defect. It still doesn't send the query: `renderMemorySearchSummary` needs that added when aggregation `v1` is adopted.

## Commands

```powershell
bun run eval:ingestion run --run=NAME --label=MACHINE --server=LMAPI_SERVER_NAME --model=a,b --rounds=8
bun run eval:ingestion status --run=NAME
bun run eval:ingestion report --run=NAME --task=tagging --details
```

Requests go through LMApi, so they show on its dashboard. `--server` is the name in LMApi's server list; Tiny-Tower is `Localhost`. Set `LMAPI_URL` if LMApi isn't at `http://127.0.0.1:17100`. The runner uses `/api/generate/server` because LMApi's chat route drops `think`, `format` and context size. Rows without `via` in the 2026-12-29 run were sent directly to Ollama; a replay of 32 cases through LMApi matched on 31.

Add `--host=http://HOST:11434` to skip LMApi and call Ollama directly, or set `LMAPI_URL=direct` for `eval:facts`. The 2026-12-29 run finished this way while LMApi was being changed.

To add new prompts to an existing comparison, repeat its commands with the same run name, labels and models. Only the missing answers are collected, and the report shows old and new prompts together.

Add `--limit=3` for a smoke test. Raw answers are saved to `reports/ingestion/NAME/`, which Git ignores. Repeating a command skips finished cases, so a stopped run resumes. Scoring reads the saved answers and never calls a model.

## Order of work

1. **Capture.** A script does this without a paid model. It retries failures and waits for a sleeping machine.
2. **Shortlist.** Read the report tables, not the raw answers. Pick at most two prompts and three models per task.
3. **Judge summaries.** The script checks only exact details, length and format. A strong model should judge faithfulness for the shortlisted summaries.
4. **Confirm.** Run the report once with `--regression`. Those cases are hidden until then, so don't tune against them.
5. **Adopt.** Follow the [promotion workflow](2026-09-03-ingestion-prompt-refinement.md#promotion-workflow), including ingestion latency with the chosen models loaded together.

## Reading the results

- Classification F1 averages the eight categories. Tagging F1 averages the cases, separately for the benchmark and the seed memories. Entity F1 pools all names.
- "Rejected" counts labels that MemoryAPI's validation would discard. For JSON it counts unreadable answers.
- "vs v0" counts cases that got better/worse than with the original prompt on the same model. It says "unclear" when chance could explain the split. With many comparisons, about one in twenty will look real by luck.
- For summaries, "vs v0" needs both exact details and clean format, so a prompt can count as better while losing details. Check the details column too.
- Ranges show how far a score could move with a different draw of cases. They don't cover wrong labels.
- Unfinished conditions are listed but not scored. `--labels` adds a table for every tag and category.
- Tag suggestion checks only format, repeats and overlap with existing tags. `--details` lists the tags so a person can judge whether they are useful.
- Aggregation uses 24 invented cases, six of them held back. "Unwanted facts" counts outdated, unrelated or injected text. It also counts an old value mentioned as replaced, unless the query asks about the past.
- Compare speed only between models on the same machine.
- Seed tags reflect one author's choices, so a low exact-match score can mean disagreement rather than error. Compare conditions instead of chasing 100%.
- `gpt-oss` and `lfm3` reason even when asked not to, and get 600 extra tokens. Production limits would cut them off.

## Machines

| Machine | GPU memory | Use |
|---|---|---|
| Tiny-Tower | 64 GiB dedicated | Primary for long runs; the only machine that is always on |
| MacBook M5 Max | 128 GB unified, per an earlier note | Optional helper; it may sleep |
| Legion laptop, RTX 5080 mobile | 16 GB | Optional helper. Everything up to `gemma3:12b` fits; `gpt-oss:20b` is tight. |
| Rebuilt desktop, RTX 4080 | 16 GB | Same |
| Desktop, RTX 5090 | 32 GB | Not needed for these models |
