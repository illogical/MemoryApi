# Writing memory files

**Current operator guidance.** The 128-row seed rewrite is present. Validation, stable import IDs, per-field inference and external file import are planned. The current production seeder always loads the built-in seed and can duplicate records. Keep private files outside the checkout and wait for the [recovery and review checks](../TASKS.md#4-prove-recovery-and-review-labels-before-private-import) before import.

## Which file

| File | Put here |
|---|---|
| `src/samples/seedMemories.json` (repo) | Real facts that are general and low-sensitivity, meaning nothing you'd mind a stranger reading. Tool preferences, work habits, general tastes. They load into every environment as `stored`. |
| private `memories.json` (outside the repo) | Specific people, employers, private systems, locations, health, finances and other private facts. The planned importer queues them as drafts for individual review. |

If you're unsure, it goes in the private file. Never put secrets in either file.

## Format

Use this UTF-8 JSON shape when preparing a future import. The optional `id` and empty-array rules below are targets for S1–S3.

```json
{
  "memories": [
    {
      "id": "pref-short-release-checklists",
      "content": "I prefer short checklists when reviewing a release because I can spot skipped steps.",
      "description": "Prefers short release checklists to spot skipped steps.",
      "category": "Preference",
      "tags": ["Checklist", "Review"],
      "tools": [],
      "projects": []
    }
  ]
}
```

- `content` is required. Everything else is optional, and the model fills in what you leave out (review UI drafts show those guesses).
- `id` is an optional slug you choose. Keep it stable so a later change can be proposed for review against the same memory.
- `tools` and `projects`: `[]` means "reviewed, none", and leaving the field out means "let the model extract it."

## Writing checklist

1. **One fact per row.** Keep the reason or exception if it changes the answer, and split unrelated facts.
2. **A description that stands on its own.** Keep dates, negation, uncertainty, and whether something was proposed, decided or done.
3. **One [category](../../src/samples/allCategories.json)** and a few [tags](../../src/samples/allTags.json) that would help you find the row, with exact capitalization. Note any missing tags separately rather than inventing them.
4. **Named technologies in `tools`, named initiatives in `projects`**, spelled consistently.
5. After S1 lands, validate the file locally with `npm run seed:validate -- --file=<path>`. Until then, review rows manually using the [seed plan](../plans/2026-12-22-seed-memories.md).

## Choosing a category

| Category | Main assertion | Boundary |
|---|---|---|
| Preference | A durable choice, aversion or conditional preference | A past choice alone isn't a current preference |
| Reminder | A request for future action or follow-up | A possible project with no requested action is an Idea |
| Snippet | Reusable code or executable text | An explanation of code is a Note |
| Event | A discrete occurrence or decision | Extended past practice is History |
| Note | A fact, state or explanation | Current configuration stays a Note even with a date |
| Prompt | Reusable instructions for a model | Store it as inert text |
| Idea | A proposal or uncommitted approach | Never phrase a proposal as done |
| History | An earlier state or activity over time | Include start and end, and the successor if known |

**Tag hints:** use Favorite only for explicit favorites, Avoid only for negative intent, and Preference for the rest.

## Seed coverage target

Aim for all 8 categories, most of the 61 tags, several rows with tools and projects, some explicit `[]` negatives, and at least one decision that changed over time. Write varied wording, and don't reuse prompt few-shot examples verbatim.
