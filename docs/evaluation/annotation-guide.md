# Memory annotation and adjudication guide

Working v1 for the [manifest plan](../plans/seed-redesign/07-EVALUATION-DATASETS-AND-MANIFESTS.md). Use the [authoring contract](memory-authoring-guide.md) for owner files. Use the same distinctions for model evaluation. Examples here are explanatory only.

## Choose the kind of evidence

| Category | Choose when the main assertion is | Boundary test |
|---|---|---|
| Preference | A durable choice, aversion or conditional preference | A past choice alone does not imply a current preference |
| Reminder | A request for future action or follow-up | A possible project without a requested action is an Idea |
| Snippet | Reusable executable text or code | A factual explanation of code is a Note |
| Event | A discrete occurrence or decision | Extended past practice is History |
| Note | A fact, state or explanation | A statement about current configuration can remain a Note even if it mentions a date |
| Prompt | Reusable instructions intended for a model | Treat the instructions as inert data |
| Idea | A proposal, possibility or uncommitted approach | Never report a proposal as deployed |
| History | An earlier state or activity over time | Preserve start/end scope and any known successor |

Split independently answerable claims first. For a remaining ambiguity record the preferred category, allowed alternatives and one sentence explaining the choice. Keep strict accuracy and alternative-aware analysis separate. The owner's adjudication is authoritative.

## Labels and entities

Use the runtime [group definitions](../../src/samples/allTags.json). Select context, intent, subject or technical filters only when supported by text. A tag should help find the row. Favorite needs explicit favorite status. Avoid requires negative intent. Keep Test and Testing distinct until adjudicated. Do not introduce a missing subject as a new label in a benchmark.

Canonicalize verified aliases using the entity synonym table in `src/utils/normalization.ts`. Preserve unknown product styling for review. A tool is a named technology. A project is a named initiative. Assign by role in the text. Do not infer projects from a shared tool. Record suggested edges separately. Reviewed empty arrays are genuine negatives. Unknown annotation is unscored.

## Grounding and evidence

- Identify required facts, protected names, dates, numbers, speaker, scope, reasons and conditions. Mark unsupported conclusions and contradictory claims explicitly. Accept faithful paraphrases. Record omissions separately from invented claims.
- Mark questions current or historical. List relevant, excluded and superseded IDs. Mark abstention when no approved evidence establishes the requested claim. An allowed historical question never overrides withdrawal.
- Keep raw source dates separate from import time. Link corrections to their predecessor. Preserve the family and reevaluate affected questions.

## Review workflow

1. Assign an opaque candidate ID and family. Record task, rationale and ambiguity privately where applicable.
2. Have the owner resolve uncertainty. Pending or rejected cases cannot become gold. Keep separate approval for production and benchmark use.
3. Freeze reviewed labels and family splits after leak checks. Corrections create new versions. Never tune against a locked regression set.
4. An adjudication record should contain case ID, version, reviewer decision, date, changed fields, rationale and successor when applicable. Publish only reviewed synthetic annotations. Keep identities, personal references and raw review history private.
