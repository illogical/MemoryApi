# Writing memory files for the seed redesign

**For the dataset owner.** You can write both files before the new loader exists. This is the proposed authoring contract. The current seeder still treats the tracked seed as production input. Do not run it to try these files.

| File | Purpose | Handling |
|---|---|---|
| `seedMemories.json` | Public synthetic memories, stored in development and test after approval | Supply for [public onboarding](../plans/seed-redesign/11-DATASET-ONBOARDING-AND-RELEASE.md) after isolation |
| `memories.json` | Approved private facts | Keep outside the checkout. Supply only to the separately authorized local import workflow |

Use the same UTF-8 JSON structure for both. Do not combine them. Existing draft samples remain separate. This fictional example illustrates the format and should stay out of scored cases.

```json
{
  "memories": [
    {
      "content": "For the fictional Kite atlas, the team chose SQLite because field laptops must work offline.",
      "description": "Kite uses SQLite so field laptops can work offline.",
      "category": "Note",
      "tags": ["Software", "Design"],
      "tools": ["SQLite"],
      "projects": ["Kite"]
    },
    {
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

## Writing checklist

1. Give each row one answerable assertion. Keep the reason or exception if it changes the answer. Split unrelated facts. State which device, version or situation matters when a rule is scoped.
2. Write a concise description that stands on its own. Preserve dates, negation, uncertainty and whether something was proposed, approved or completed.
3. Choose one [current category](../../src/samples/allCategories.json) and a few useful [current tags](../../src/samples/allTags.json). Match capitalization. Use an empty tag array if none apply. Record proposed labels separately.
4. Name explicitly mentioned technologies in tools and initiatives in projects. Use consistent spelling. Include both arrays. Use `[]` for a reviewed absence. Leave unresolved rows out of the approved file.
5. Keep review notes, source references, original dates and predecessor links separately. Retain a stable reference across corrections. Keep private evidence private. The future importer will bind approved rows to a sidecar. No internal IDs, status fields or benchmark answers are needed in the JSON.
6. Use wholly fictional combinations for public data. Changing a name alone can leave a recognizable story. Exclude employers, third parties, private systems, secrets and raw transcripts. Never derive the public file by mechanically redacting the private file.

Aim for all eight categories, positive and negative entities, multiple projects, changing decisions and varied wording in the public file. Private rows need evidence and approval, with no category balancing or minimum size. See the [annotation guide](annotation-guide.md) for disputed cases.

When ready, request a read-only validation report. The coding assistant should return issues by row and field and leave corrections to you. Supplying a file never authorizes production writes.
