# Taxonomy consolidation research worksheet

**Status** — Proposed R3 study. No consolidation or model comparison has been performed. The [implementation plan](../plans/seed-redesign/06-TAXONOMY-ANALYSIS-AND-VERSIONING.md) governs adoption.

The historical seed covers 25 of 61 tags and three of eight categories. This is too narrow to conclude that unused labels have no value. Keep the eight categories fixed. Explore approximately 35–45 tags without targeting a count at the expense of recall.

| v1 question | Trial | Counterexample to test |
|---|---|---|
| Snippet, Prompt, Reminder, Notes | Remove redundant category filters | Can users still find notes about prompt design and reminders about code? |
| Test and Testing | Merge into Testing | Does a single test action remain distinguishable from a testing practice? |
| To Do and Action Required | Merge into To Do | Can users still find obligations separately from optional work? |
| Utility and Software | Broaden to Software | Can someone ask for utilities without retrieving every application? |
| Customize and Config | Merge or alias | Does a customization tip remain discoverable separately from a config file? |
| Inspiration and Idea | Remove only redundant use | Can source material that inspired an idea still be filtered? |
| Project and named project entities | Remove only redundant use | Can an unnamed project proposal still be found? |
| Favorite, Preference and Avoid | Reserve Favorite for explicit favorites | Are ordinary preferences, favorites and negative preferences distinguishable? |
| Review, Read Later and Watch Later | Compare a shared follow-up filter | Can reading and viewing queues be recovered independently? |

Investigate Hardware, Networking, Self-Hosting, Privacy, Evaluation, Robotics, Audio and Virtual Reality only when repeated unmet search needs justify additions. They are candidate names, outside v1.

## Evidence worksheet

For each proposed change fill in the following before recommending it.

| Measure | Evidence to record |
|---|---|
| Coverage | Corpus version, row denominator, assignment count and normalized co-occurrence |
| Confusion | Raw and recovered precision/recall, group breakdown and common substitutions |
| Retrieval | Matched question IDs, relevant hits gained or lost, prohibited matches and abstention |
| Mapping | Source, proposed action, target, reverse evidence, affected filters and manual-review count |
| Decision | Keep, alias, merge, remove or review with owner disposition and rationale |

Use public synthetic and audited draft sources separately. Mark unavailable private aggregates as missing. Do not publish small identifying slices. Compare on calibration before locking the proposal. Require the [promotion checks](../plans/seed-redesign/10-LMEVAL-INTEGRATION-AND-PROMOTION.md) before changing runtime labels.
