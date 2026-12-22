# Writing memory files

**For the owner.** This covers how to write rows for the seed file and the private production file. Loading and import behavior are in the [seed memories plan](../plans/2026-12-22-seed-memories.md).

## Which file

| File | Put here |
|---|---|
| `src/samples/seedMemories.json` (repo) | Real facts that are general and low-sensitivity, meaning nothing you'd mind a stranger reading. Tool preferences, work habits, general tastes. They load into every environment as `stored`. |
| private `memories.json` (outside the repo) | Everything else: specific people, employers, private systems, locations, health, finances and anything you'd rather keep private. Imported into production as drafts for review. |

If you're unsure, it goes in the private file. Never put secrets in either file.

## Format

Both files use the same UTF-8 JSON format.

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
- `id` is an optional slug you choose. Keep it stable. Re-importing with the same id updates that memory instead of duplicating it.
- `tools` and `projects`: `[]` means "reviewed, none", and leaving the field out means "let the model extract it."

## Writing checklist

1. **One fact per row.** Keep the reason or exception if it changes the answer, and split unrelated facts.
2. **A description that stands on its own.** Keep dates, negation, uncertainty, and whether something was proposed, decided or done.
3. **One [category](../../src/samples/allCategories.json)** and a few [tags](../../src/samples/allTags.json) that would help you find the row, with exact capitalization. Note any missing tags separately rather than inventing them.
4. **Named technologies in `tools`, named initiatives in `projects`**, spelled consistently.
5. Run `npm run seed:validate -- --file=<path>` (after S1 lands). It reports problems by row and field and never edits the file.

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
