# Next ingestion eval run, and making the evals trustworthy

Follows the [evaluation plan](2026-12-29-ingestion-model-and-prompt-evaluation.md), which explains the prompt versions and commands. This plan covers testing the new prompts, which models take part, and what to fix in the evals before choosing a winner.

**Status:** Parts 1, 2A and 2B are done, and all 13 models have answered the new prompts. Next are 2C and 2D on the [shortlist](#shortlist).

## Rules while a run is live

- Don't edit existing files in `src/evaluation/prompts/` or `src/evaluation/datasets/`, `src/samples/seedMemories.json`, or the category and tag lists. The runner reads prompts and cases from disk as it goes.
- Adding new files is safe. So is changing scoring and reports, because they read saved answers and never call a model.
- Don't start other model work on the same machine.

## Part 1: run the new prompts

### Models

| Model | New on 2026-12-29 | Overnight run | Next run |
|---|---|---|---|
| `granite4.2:3b`, `lfm3:1.7b` | Yes | Yes, Tiny-Tower | Yes |
| `gemma3:12b` | Refreshed copy | Yes, Mac | Yes |
| `qwen3.6:35b-a3b-q8_0` | Mac copy only | Yes, Mac | Yes, but it can't also judge its own summaries |
| `qwen3.8:27b` | Mac copy only | No | As summary judge, not as a candidate |
| `granite4.1:8b`, `granite4.2:8b`, `granite3.3:8b`, `ministral-3:8b`, `nemotron-mini:4b`, `qwen3.5:4b`, `qwen3.5:9b`, `gpt-oss:20b`, `glm-4.7-flash:q8_0` | No | Yes | Yes |

`embeddinggemma-2:270m` and `qwen3-embedding:0.6b` are not installed. They belong to `eval:retrieval`, not this eval.

### Steps

1. **Confirm the overnight run is finished.** Both logs should end with `FINISHED` and `problems: 0`. `status` now shows 4,136 answers per model because it counts the new prompts; the overnight run stops at 2,816.
2. **Smoke test** the new prompts under a separate name, then read the raw answers in `reports/ingestion/smoke-v3/`.

   ```powershell
   bun run eval:ingestion run --run=smoke-v3 --label=tiny-tower --server=Localhost --model=granite4.1:8b --limit=3
   ```

   If a prompt needs a fix before its first full run, edit it. After the full run starts, add a new version instead.
3. **Run Tiny-Tower.** The same run name means only missing answers are collected.

   ```powershell
   bun run eval:ingestion run --run=2026-12-29-overnight --label=tiny-tower --server=Localhost --rounds=8 --model=granite4.1:8b,granite4.2:8b,granite4.2:3b,nemotron-mini:4b,qwen3.5:4b,granite3.3:8b,lfm3:1.7b
   ```
4. **Run the larger models on the Mac.**

   ```powershell
   bun run eval:ingestion run --run=2026-12-29-overnight --label=mac --server="M5 Max" --rounds=4 --model=ministral-3:8b,qwen3.5:9b,gpt-oss:20b,gemma3:12b,glm-4.7-flash:q8_0,qwen3.6:35b-a3b-q8_0
   ```

   If the Mac is asleep, run that list on Tiny-Tower after step 3 with `--label=tiny-tower --server=Localhost`. Finished answers still count, except for `qwen3.6`, whose two copies differ and would start over.
5. **Report without `--regression`.** Use it to shortlist, not to choose a winner. Finish Part 2 first.

## Part 2: improve the evals

Checked against the data and the partial overnight results on 2026-12-29.

| Weakness | Evidence | Effect |
|---|---|---|
| Tag benchmark is too easy | 33 of 54 visible cases contain the names of all their expected tags | Rewards copying words rather than choosing tags |
| Seed tags allow only one answer | In 52 of 128 seed memories, at least three of four models added the same unlisted tag. Some look fair, such as Shopping for "I prefer a one-time purchase for a simple utility" | Reasonable tags count as mistakes |
| Tag rules disagree | Seed labels never use Snippet, Reminder or Prompt as tags; the benchmark does | A prompt can't satisfy both sets |
| Few unseen cases | 16 for categories, 18 for tags, 9 for summaries, 6 for aggregation, none for entities or suggestions | One category answer moves the held-back score by 6 points |
| Entities test few names | Three invented project names make up all 32 project labels; 73 of 128 memories expect nothing | Measures recognition of three names |
| Summary facts aren't scored | All 27 visible cases list required facts and nine list forbidden claims, but only exact tokens are checked | Added or missing meaning goes unnoticed |
| No measure of chance | The report shows better/worse counts without saying whether the gap is meaningful | Small differences look like wins |
| Conditions differ from production | One pass at temperature 0; `v3` has no flattened version, though both containers flatten messages through Ollama | The winner may behave differently once deployed |

### A. Free improvements to reports (done)

These reuse saved answers. Add `--labels` for a table of every tag and category, and `--model=a,b` to limit a report to some models.

1. Leave out conditions with missing cases and list them, so a partly finished row isn't compared with a complete one.
2. Add a confidence range to each headline score, and a paired test for each "vs v0" result. Call differences within noise a tie, and prefer the simpler or faster option.
3. Report tag scores separately for the benchmark and the seed memories. They measure different things, so one average hides both.
4. Report the entity score by tools and projects, and the rate of invented names on memories that expect nothing.

### B. Better answer keys (done)

The [labels](../evaluation/2026-12-29-label-review.md) were accepted as drafted on 2026-12-29.

- Seed scores count acceptable tags as neither right nor wrong. The extra tags were chosen after seeing what models added with the `v2` prompts, so `v2` gains slightly more than `v3` from them.
- The held-back cases are in the regression split. The runner asks about them only with `--holdout`, and `--variant=a,b` limits a run to the shortlisted prompts.

## Shortlist

From the visible cases, with nothing held back read. Not a final choice.

| Task | Prompts | Notes |
|---|---|---|
| Category | `v1`, `v3-json` | `v1` is the best that production can send today |
| Tags | `v3`, `v2-json` | Scores are still low on seed memories |
| Entities | `v3` | Well ahead of `v1` on average |
| Summary | `v3`, `v2` | Exact details and format only until the judge runs |
| Aggregation | `v1` | `v0` almost never passes |
| Suggestions | `v1` | Format only until a person rates usefulness |

Models: `qwen3.6:35b-a3b-q8_0` (Tiny-Tower build), `gemma3:12b` and `qwen3.5:9b`.

### C. Judge what rules can't

Waiting for a person's marks on the [summary sheet](../evaluation/2026-12-30-summary-review.md) (20 summaries, some with planted errors) and the [suggestion sheet](../evaluation/2026-12-30-suggestion-review.md) (39 answers). The key to both is in `reports/ingestion/review-2026-12-30/key.json`, which is not committed.

1. **Summaries:** have a judge check the required facts and forbidden claims for shortlisted prompts. Try `qwen3.8:27b` first, because the currently selected judge, `qwen3.6`, is also a candidate.
2. **Qualify the judge** on about 20 summaries a person has marked, including some with planted errors. Don't use its scores if it misses planted errors.
3. **Tag suggestions:** a person marks about 40 answers useful or not, with model and prompt names hidden.

### D. Test what production will run

For the final shortlist only:

1. Repeat each case three times at production temperatures and report how often the answer changes.
2. Match the production message format. Either switch `OllamaModelClient` to `/api/chat` first, or add flattened versions of the shortlisted prompts.
3. Include retries and fallbacks, reported separately from the first answer.
4. A JSON condition scored highest for tags on all four 8–9B models finished so far, though barely on `granite4.2:8b` and not on `granite4.2:3b`. No production client can request JSON output. Add that support before adopting a `-json` condition.

## Part 3: simplify the tags, after the v3 results

**Status:** proposed, not decided. Run `v3` with the current lists first, so any gain can be credited to the prompts.

Evidence below comes from four 8–9B models with the `v2` and `v2-json` tag prompts and the `v1` and `v1-json` category prompts, visible cases only. Most tags have three or fewer benchmark cases, and some "wrong" tags are reasonable, so treat it as a list of suspects.

- **Remove the tags that duplicate a category:** Reminder, Snippet and Prompt. They were added wrongly 195 times. Graph search also scores a shared tag and a shared category separately, so a duplicate counts the same fact twice. The category already supports filtering.
- **Review the catch-all tags:** Workflow (229 wrong uses), Resource (117), Data Science (77), Work (66) and Productivity (53). `v3` narrows their meanings. Drop those that stay noisy.
- **Consider merging:** Test into Testing, Utility into Software, Action Required and Follow Up into To Do, and Notes into Summary or nothing.
- **Keep all eight categories.** Five are found at least 91% of the time. Note (72%), Prompt (77%) and History (78%) are weaker, and `v3` targets the first two directly.

Merges and removals can first be tried by relabeling saved answers, which is free. A shorter list still needs a real run, because it changes what models choose. Changing the lists also means updating the seed labels, stored memories and benchmark together.

## Order

1. A, while the overnight run finishes.
2. Part 1.
3. B, with the held-back set labeled before anyone reads the `v3` report.
4. Shortlist at most two prompts and three models per task, then C and D.
5. Run the held-back cases once and choose.
6. Decide on Part 3. If the lists change, rerun the shortlist before adopting.
7. Adopt through the [promotion workflow](2026-09-03-ingestion-prompt-refinement.md#promotion-workflow).
