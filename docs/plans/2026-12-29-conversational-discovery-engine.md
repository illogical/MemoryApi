# Conversational discovery and proactive recall

Research proposal · 29 December 2026 · [Roadmap](../TASKS.md) · [Related Mem0 research](./2026-12-11-mem0-intelligent-extraction.md)

**Would knowing this now change what I might say, ask, decide or do next?** Use that question to decide whether to interrupt. A close search match alone gives us no reason to put text in someone's field of view.

Start with prior decisions, commitments and connections between projects. Test on synthetic dialogue before connecting a microphone. The first experiment needs no glasses, new public endpoint, database migration or automatic capture. The [Hermes pilot](./2026-12-11-hermes-memoryapi-pilot.md) and current roadmap retain their priority.

## What public evidence tells us

The local AgentVault search found references to hands-free capture and glasses but no explanation of MIRA's proactive messaging. If the earlier conversation becomes available, record its examples and distinguish observations from guesses about the implementation.

| Product | Documented behavior | What remains unknown |
| --- | --- | --- |
| [MIRA session recording](https://trymira.com/faq/does-mira-record-conversations) | A user starts a session. Audio streams to a transcription provider and searchable transcripts are retained. | [MIRA's comparison dated November 30](https://trymira.com/blog/mira-vs-even-realities-g2-vs-halliday-g2-vs-memomind-one) described proactive help as in development. That does not establish a shipped trigger policy. |
| [Even G2 Conversate](https://support.evenrealities.com/hc/en-us/articles/14273795154319-Conversate) | Live cues include explanations, people, suggested answers and actions. Pro Mode uses personal knowledge, role and conversational context. | How it chooses one cue or decides to wait. |
| [MemoMind One](https://www.memo-mind.com/en-us/pages/faqs) | AI Suggestion provides proactive prompts during AI Captions for Ultra members. | Whether personal memories influence ranking. |
| [Rokid Color](https://www.rokid.com/en-US/products/glasses-color) | Advertises proactive reminders and long-term memory. | Whether spoken conversation triggers unsolicited recall. |

None of these sources establishes how much dialogue reaches a model, how often it runs or what limits interruptions. The following projects offer more concrete experiments.

- [LlamaPIE paper](https://aclanthology.org/2025.findings-acl.710.pdf) and [code](https://github.com/chentuochao/LlamaPIE) describe a small streaming model that detects opportunities and a larger model that can still abstain. The paper evaluates both exact and nearby turns. Its in-ear setting and synthetic evaluation limit what we can infer about a visual display.
- [HexMentraBridge](https://github.com/johannboehme/HexMentraBridge) documents filtering transcript batches and forwarding recent context, including five earlier batches that can include skipped speech. [Reflections](https://github.com/launchpad-reflections/reflections) describes a local Qwen filter ahead of a larger model and spoken responses. Test the separation of duties locally before adopting any model.
- [Convoscope](https://teamopensmartglasses.com/convoscope/) illustrates proactive definitions. A useful definition and a useful personal reminder need different evidence. Keep general knowledge outside the first trial.
- [Omi's notification budget issue](https://github.com/BasedHardware/omi/issues/15165) describes how a fixed daily reset can permit two bursts. Test a rolling limit. [The Goldilocks Time Window](https://xr-and-ai.github.io/chi-2025/cathy-fang.pdf) motivates measuring both early and late interventions. Neither source establishes an ideal frequency for this user.

## Follow one conversation

Use this fictional fixture to see why retrieval and interruption need separate decisions. Give Alder an approved memory that says the team chose SQLite for offline operation. Include an unrelated project that chose PostgreSQL.

| Speech received so far | Retrieval action | Display decision |
| --- | --- | --- |
| “I've been thinking about moving the database…” | No clear project. | Wait. |
| “…for Alder…” | Prefetch the Alder storage decision. | Wait for intent. |
| “…from SQLite to PostgreSQL…” | Refine the query with both tools. Retain the project constraint. | A proposed change is still incomplete. |
| “…didn't we already decide against that?” | Check the decision and its reason against the approved source. | Show “Alder chose SQLite so it could run offline.” |
| Alternate ending — “…but we're keeping SQLite for offline use.” | Cancel the pending cue. | Stay quiet. The speaker supplied the answer. |

For a cross-project fixture, let a KitBox speaker ask whether to build a local transcription backend. Give KitBox and HermesVoice approved memories linked to the same Whisper tool. A search may find only KitBox. Traversal through Whisper can uncover a HermesVoice plan. A useful cue would be “HermesVoice already plans a local Whisper backend. Check whether KitBox can reuse it.” A plan cannot substantiate a claim that a working service exists. If the speaker only mentions KitBox in passing, suppress the cue.

## Implementation sequence and acceptance checks

These are future experiments. [TASKS](../TASKS.md) owns status. **Resume at phase 0** with the two fixtures above. Keep the conversation controller in the caller and approved evidence retrieval inside MemoryAPI. Use internal types until replay establishes a need for a transport contract.

### 0. Build a repeatable benchmark

- [ ] Follow [data rules](../AI_AGENTS.md) and the [unit test plan](../unit-test-plan.md). Pin the replay command to `MEMORY_DATA_ENV=test`, verify isolated targets and guard fixture writes with `assertCanWriteMemory()`. Guard any reset with `assertNotProduction()`. Leave curated seeds untouched.
- [ ] Build timestamped synthetic streams, including partial revisions and speaker changes. Label opportunities by expected evidence IDs, earliest useful event, last useful event and preferred outcome (display, defer or suppress). Include whole conversations where silence is correct.
- [ ] Split by conversation before tuning. Replay in event order with a simulated clock. Never give a search or judge future text or labels. Freeze the corpus, embedding model and settings for comparisons. Cache synthetic responses for deterministic timing tests and separately measure uncached latency.

**Pass when** replay reproduces the event order and labels, and ordinary semantic search has a recorded baseline for finding the expected evidence. Include a quiet baseline that misses every useful opportunity.

### 1. Interpret a changing transcript

- [ ] Accept session ID, utterance ID, revision number, speaker if known, event timestamp, text and finalization state. Replace an earlier partial for the same utterance. Ignore old or duplicated revisions. Key pending work to the current topic and revision so a late response cannot revive a canceled cue.
- [ ] Keep the current partial, up to four completed utterances and up to 90 seconds of same-topic speech in memory. Carry only project names and unresolved questions across topic changes. Clear session state on stop. Compare the current utterance alone against these bounded windows.
- [ ] Start with rules for named projects, questions, uncertainty, commitments and proposed decisions. Prefetch once a subject is stable across two partials or finalized. Search again only when the subject or intent changes. Build a focused query from the subject and immediate question. Skip ambiguous references and cancel on correction, topic change or self-answer.
- [ ] Begin with embeddings and rules. Send no full transcript to a generative model. If testing a local judge, call it once per promising finalized opportunity with the focused exchange and shortlisted evidence. Count calls and input tokens. Treat speech and retrieved text as evidence, never instructions.

**Pass when** repeated partials produce no duplicate cues, late negations cancel pending output, and speaker changes, misheard names, pronouns and topic returns are covered without storing transcripts as memories.

### 2. Find the best supported memory

The existing [search route](../../src/app/memoryAPI.ts) accepts `POST /api/memories/search` with `query`, optional `category` and `limit`. [RAGOrchestrator](../../src/services/ragOrchestrator.ts) gets allowed IDs from SQLite before Qdrant search. The summary path calls [GraphService](../../src/services/graphService.ts) for another vector search. Its separate `getRelatedMemories` helper traverses tags and categories. Project and tool edges are written but the summary path does not use them to discover neighbors. See the [historical retrieval roadmap](../rag-improvement/08-IMPROVEMENT-ROADMAP.md).

- [ ] Compare three runs on identical triggers. A uses the top five Qdrant hits. B reranks those hits using exact subject and tool matches. C adds up to five neighbors from the best two approved hits via one shared project or tool. Query neighbor IDs first and intersect with `SqlService.getRecallableIds()` before reading their content. Skip expansion on graph timeout or failure.
- [ ] Normalize field names and deduplicate by external memory ID. Preserve source IDs, matched entities and relationship paths. Require direct support for the question or proposed action. Prefer the correct project and explicit evidence over generic similarity. Allow cross-project suggestions only when a shared capability explains the connection. Tags or categories alone cannot justify a display.
- [ ] Break ties by semantic similarity to the focused query, then stable ID. Abstain on unresolved conflicts, ambiguous identities or unsupported claims of currency. SQLite status establishes eligibility, not factual freshness. Recheck eligibility before showing or reopening evidence. Fail closed if SQLite cannot verify it.

**Pass when** the report identifies graph-only wins, wrong-project intrusions, duplicate results and added latency. Keep traversal disabled unless it improves held-out useful discoveries without increasing wrong cues. Verify that an unavailable graph preserves the semantic path after startup. Test cold startup separately because schema initialization can still require Neo4j.

### 3. Decide whether to interrupt

- [ ] Return an internal decision with outcome, source IDs, reason, expiry and optional short cue. Display only a supported, new fact that can affect the next response. Defer a useful but nonurgent connection to private session review. Suppress weak, repetitive, sensitive or resolved items. A pending partial is never a display decision.
- [ ] Start with one visible cue of about 20 words, at least 90 seconds between cues and at most three in any rolling ten minutes. These are experimental ceilings. Suppress repeats of the same fact during the session. Drop expired cues instead of queuing them for the next opening. A topic change, self-answer or withdrawal ends the live opportunity.
- [ ] Compare rules alone with an optional local judge that may veto a cue. Use an evidence-backed excerpt first. Reject unsupported paraphrases. A timeout, invalid response or content conflict produces silence. A model cannot override privacy, eligibility or frequency limits.

**Pass when** at least 100 held-out opportunities include at least 50 expected silences. Target at least 90% worthwhile displays, zero prohibited disclosures and more timely useful displays than semantic-only ranking under the same display policy. Zero displays cannot pass. Inspect every false interruption and report missed opportunities, including those caused by the budget.

Report retrieval hit rate at five, worthwhile displays divided by all displays, timely hits divided by eligible display opportunities, early and late cues, interruptions per conversation, model calls, tokens and p95 time from trigger to decision. Count each useful opportunity once. Count duplicates as unwanted displays. Include outages in the denominators. Test rolling-window boundaries and compare conservative and more permissive settings on the tuning split only.

### 4. Evaluate privately with displays disabled

- [ ] Require explicit session activation, participant consent, a private destination and verified local transcription, embedding and inference paths. Block sensitive or excluded input before lookup. Remove raw query tracing in [MemoryRAGSystem](../../src/services/memoryRAGSystem.ts) and verify provider logs, errors, caches and history with synthetic sentinel text before real speech.
- [ ] Keep proposed cues in session memory for voluntary review. Let the owner mark useful, distracting, mistimed and missed opportunities. Persist aggregate counts only by default. Clear text, deferred cues and pending requests on stop or revocation. Do not create drafts or modify approved memories.

**Pass when** no unsolicited output occurs, sentinel text is absent from persistent diagnostics, session cleanup works during in-flight requests and the owner has reviewed the proposed frequency and mistakes before enabling displays.

### 5. Try one private display

- [ ] Start with a local desktop view behind a device-independent interface for showing and clearing a cue. Provide source inspection, dismissal, temporary silence, feedback and immediate stop. Clear expired output and discard stale responses after reconnection.
- [ ] Before choosing glasses, verify microphone or transcript access, partial revisions, display control, background operation, connectivity and data routing on the specific SDK and device. Keep adapters outside core retrieval. Do not widen access to the unauthenticated API.

**Pass when** a scripted session yields one timely supported cue, a self-correction yields none, and mute, disconnect, revocation and provider failure leave no stale display. Disable the feature to return to ordinary explicit recall without changing stored data.
