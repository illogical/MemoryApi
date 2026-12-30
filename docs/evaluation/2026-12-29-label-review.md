# Label review for the next ingestion evals

**Status:** accepted as drafted on 2026-12-29, without edits. Seed scores now use the extra tags. The held-back cases are saved for the final choice.

The labels are in [ingestion-holdout.v1.json](../../src/evaluation/datasets/ingestion-holdout.v1.json) (116 new cases) and [acceptable-tags.v1.json](../../src/evaluation/datasets/acceptable-tags.v1.json) (extra tags for 71 seed memories). Edit those files, or list changes by ID, such as "hold-003: Preference".

**How to read the tags.** The listed tags must be found. Tags marked "also fine" count as neither right nor wrong. Anything else is a mistake.

## 1. Rules to confirm

1. **A tag that repeats the category is always "also fine".** A Reminder may be tagged Reminder or To Do, a Snippet may be tagged Snippet, and a Prompt may be tagged Prompt. This keeps the scores valid whether or not you later remove those tags.
2. **Work, Workflow, Productivity and Resource are usually mistakes** unless the text is clearly about them. They are the tags models add most freely.
3. **The meaning decides, not the wording.** Sample values in code don't count, so an array containing "book" is not tagged Book. A query over a real list of books may be.
4. **A future occasion with dates is an Event.** It becomes a Reminder when you have to do something about it.

## 2. New cases that could go either way (27)

| ID | Memory | My label | Other option | Why |
|---|---|---|---|---|
| hold-003 | Obsidian keeps everything as plain text files, which is handy when I want to search across years of entries. | **Note**; Software *(also fine: Notes, Resource, Utility, Productivity)* | Preference | It says how the app works. "Handy" is praise, not a choice. |
| hold-005 | Everyone on the support team likes the new rota because nobody works two weekends in a row. | **Note**; Work *(also fine: Plan, Workflow)* | Preference | The liking belongs to other people, so it is a fact to you. |
| hold-011 | call w/ Devi - budget approved, hiring frozen til March, Tamarack still needs an owner, no decision on the Leeds office | **Note**; Work *(also fine: Notes, Project, Summary, Action Required, Follow Up)* | Event | I treated call notes as a Note, as the current benchmark does for meeting notes. |
| hold-015 | As of 14 November the thermostat schedule is 19 C from 06:30 to 22:00 and 16 C overnight. | **Note**; Config *(also fine: Automation)* | Event | A current setting with a date stays a Note under your authoring guide. |
| hold-016 | The prompt that works best for invoices asks for the total first and the line items second. | **Note**; Prompt Engineering *(also fine: Generative AI, Tip, Prompt)* | Prompt | It describes a prompt but is not one. |
| hold-024 | I pick up a language faster from songs than from grammar books. | **Preference**; Learning *(also fine: Book, Productivity)* | – | I read "language" as a spoken one, so Programming would be a mistake. |
| hold-029 | I used to batch errands on Saturdays, but weekday evenings suit me much better now. | **Preference**; Productivity *(also fine: Shopping, Workflow, Plan)* | History | The current habit is the point; the old one is background. |
| hold-030 | Zed has replaced Sublime Text as the editor I reach for first. | **Preference**; Software *(also fine: Programming, Favorite, Productivity, Utility)* | History | It describes a change, but what matters later is the current choice. |
| hold-032 | ok so when an assistant answers me: for anything longer than a page I want the answer first, then the reasoning, then the caveats, and please no emoji. Short stuff can just be a sentence. I don't mind tables if there are actual numbers in them but I really don't want bullet points inside bullet points. | **Preference**; Generative AI *(also fine: Customize, Prompt Engineering, Avoid, Template, Prompt)* | Prompt | It states your taste, but could also be pasted into an assistant as instructions. |
| hold-043 | Dentist, 11 March, 8:40. Leave by 8:15 because of the roadworks. | **Reminder**; Appointment, Health *(also fine: Travel)* | Event | "Leave by 8:15" makes it something to act on. Without that line I would call it an Event. |
| hold-058 | this is the one that fixed the stuck indexes: ⏎ REINDEX DATABASE CONCURRENTLY shop; | **Snippet**; Command *(also fine: Debugging, Programming, Optimization, Software)* | Note | Mostly reusable code, with a short lead-in. |
| hold-062 | Production was down from 14:05 to 14:31 on Tuesday. An expired certificate on the load balancer caused it. | **Event**; Debugging *(also fine: Deployment, Software, Config, Work)* | Note | An outage at a stated time, so I chose Event over the explanation of its cause. |
| hold-065 | After eleven years at the same print shop, I handed in my notice on Monday. | **Event**; Career *(also fine: Work)* | History | The new fact is Monday; the eleven years are background. |
| hold-073 | The Lisbon design fair runs 4 to 8 June this year. | **Event**; Design *(also fine: Travel)* | Note | A scheduled occasion with dates, so I chose Event. Your guide does not cover future events. |
| hold-075 | The office used Slack until 2022 and has been on Zulip since. | **History**; Software *(also fine: Work)* | Note | It gives both the old and current state. The authoring guide puts a change with its successor under History. |
| hold-079 | I was a strict vegetarian all through university. | **History**; Food *(also fine: Health, Avoid)* | Preference | A past choice that is not said to continue. |
| hold-087 | Something that reads a menu photo and tells you what a coeliac can order. | **Idea**; Food *(also fine: Health, Generative AI, Automation, Utility, Software, Machine Learning)* | Prompt | It describes a thing to build. No model is being told to do it now. |
| hold-088 | An assistant that turns a voicemail into tasks, but only when the caller actually asks for something. | **Idea**; Automation *(also fine: Generative AI, Productivity, To Do, Workflow)* | Prompt | It describes a possible product, not instructions to one. |
| hold-094 | Make a tiny game where the only control is how long you hold your breath into the mic. | **Idea**; Video Game *(also fine: Design, UX, Programming, Inspiration)* | Prompt | It is worded as an order, like several existing Idea cases, but could be a request to an AI. |
| hold-096 | Been turning this over on the walk home: a loan shelf for the street, where people list a drill or a tent and neighbours borrow it for a week. No money changes hands. It would need some way to deal with things coming back broken, and I don't think a deposit is the answer. Could start with just our block and a shared list in Google Sheets. | **Idea**; not scored | – | No tag fits, so tags are not scored here. |
| hold-097 | It might be worth trying the smaller Whisper model on the car recordings, since most of them are under ten seconds. | **Idea**; Generative AI *(also fine: Machine Learning, Test, Optimization, Research)* | – | I required Generative AI because Whisper is a speech model. Machine Learning is accepted but not required. |
| hold-103 | Read the contract below and list every date, who is bound by it and what happens if it is missed. | **Prompt**; not scored | – | No tag clearly fits, so tags are not scored here. |
| hold-105 | Plan seven dinners for two people, under 30 minutes each. Reuse leftovers at least twice and leave out mushrooms. | **Prompt**; Food *(also fine: Plan, Avoid, Shopping)* | Reminder | It could be your own chore, but the constraints read as instructions to an AI. |
| hold-108 | Come up with ten names for a community bike workshop. Nothing that rhymes, and skip puns on 'cycle'. | **Prompt**; not scored | Idea | It asks for ideas rather than being one. No tag fits, so tags are not scored. |
| hold-110 | Check the paragraph for claims about dosage and put [VERIFY] after each one. | **Prompt**; Review *(also fine: Health, Research)* | Reminder | "The paragraph" and the output marker suggest an AI instruction, not your own task. |
| hold-114 | Rewrite my cover letter so it sounds like me and not like a brochure. Keep it under 250 words. | **Prompt**; Career *(also fine: Draft, Improve, Work)* | Reminder | Rewriting to a word limit reads as an AI instruction. |
| hold-115 | Score each answer from 1 to 5 for how well it sticks to the source. Give 1 if it invents anything, however small. | **Prompt**; Testing *(also fine: Generative AI, Machine Learning, Prompt Engineering, Review, Data Science)* | – | I required Testing. Review would also be reasonable, and is accepted. |

## 3. Extra tags for the seed memories (71)

The number after each tag is how many of 13 models added it with the `v2` prompts. I chose tags that fit the text, not the most popular ones.

| ID | Memory | Required now | Also fine |
|---|---|---|---|
| seed-001 | I prefer a one-time purchase for a simple utility if the subscription adds nothing I use. | Software, Avoid | Utility (11), Shopping (8) |
| seed-002 | When two local models write equally good summaries, I pick the one that finishes sooner. | Generative AI, Testing | Optimization (5), Comparison (3) |
| seed-004 | In Paper Kite I like the reading pane on the right, especially on wide screens. | UX, Design | Customize (1), Software (1) |
| seed-006 | I prefer to sketch a plan before opening the editor, even for a small feature. | Workflow, Productivity | Plan (13) |
| seed-007 | I like keeping the Firefox bookmarks toolbar hidden until I open a new tab. | Software, Customize | UX (3), Config (3) |
| seed-008 | I want a voice assistant to wait for my signal before responding to a long thought. | Workflow, Generative AI | UX (4), Customize (3) |
| seed-017 | Lantern Shelf returns 25 results per page unless the client specifies a smaller page size. | API, Config | Software (4) |
| seed-018 | Paper Kite sends approved reading notes to Lantern Shelf. Drafts stay in Paper Kite. | Integration, Workflow | Draft (8), Notes (4), Software (2) |
| seed-019 | Copper Finch measures whether a summary keeps the original dates and names. | Testing, Generative AI | Summary (10) |
| seed-021 | Ctrl+L focuses the address bar in Firefox on Windows. | Shortcut, Utility | Software (4) |
| seed-023 | A small notch on the lid makes the orientation of a printed enclosure easier to feel in the dark. | Design, Tip | UX (5) |
| seed-024 | I keep open questions at the end of a brainstorm so they stay separate from decisions. | Productivity, Workflow | Notes (6) |
| seed-025 | The Git reference manual is where I look up less common merge options. | Resource, Learning | Programming (2), Software (2) |
| seed-027 | Paper Kite checks for new recordings on startup and only while the inbox is open afterward. | Automation, Config | Software (8) |
| seed-028 | The microphone icon in Paper Kite shows whether recording is active. It says nothing about transcription progress. | UX, Software | Design (4) |
| seed-029 | A median can hide a few very slow responses. I record the 95th percentile alongside it. | Data Science, Testing | Optimization (3) |
| seed-031 | My racing profile has steering assists off and the driving line on for corners only. | Video Game, Config | Customize (6) |
| seed-032 | My workshop log records the material, print settings and fit of each prototype. | Workflow, Notes | Design (3) |
| seed-033 | Maybe Paper Kite could suggest related books from Lantern Shelf while I review a transcript. | Automation, Integration | Book (9), Software (1) |
| seed-034 | What if Copper Finch compared a small local model against a larger one on the same noisy transcripts? | Testing, Machine Learning | Comparison (9), Generative AI (7) |
| seed-036 | An assistant could flag two notes that disagree and let me choose whether one replaces the other. | Generative AI, Review | Notes (4), Comparison (6) |
| seed-037 | I am considering a read-only API that would let Copper Finch test searches against a sample Lantern Shelf catalog. | Integration, API | Testing (5) |
| seed-038 | I might learn Python by building a small command-line unit converter. | Programming, Learning | Command (4), Utility (4) |
| seed-039 | A weekly digest could collect questions that appeared in several brainstorms without an answer. | Automation, Productivity | Summary (7) |
| seed-042 | For a future rail trip I might plan a route around independent bookstores. | Travel, Plan | Book (7) |
| seed-043 | A puzzle game where players trade sounds instead of seeing a map might be fun. | Video Game, Inspiration | Design (5) |
| seed-044 | We could build a cardboard robot arm together to learn how linkages work. | Learning, Family | Project (10) |
| seed-045 | I wonder whether caching cover thumbnails would make Lantern Shelf scroll more smoothly. | Software, Optimization | UX (5), Improve (1) |
| seed-046 | An e-reader mode that hides all controls except page turns could help with distraction-free reading. | Book, UX | Design (7), Software (1) |
| seed-047 | Could a local model recognize when a speaker is brainstorming rather than making a commitment? | Generative AI, Research | Machine Learning (5) |
| seed-048 | I might add a reason field to decision notes so future reviewers know why an option was rejected. | Workflow, Improve | Notes (8) |
| seed-051 | For several years I kept a single running task list. Later I switched to a separate list for each project. | Workflow, Productivity | Checklist (7) |
| seed-052 | The earliest Copper Finch runs measured speed alone. Later versions added answer quality to the report. | Testing, Generative AI | Machine Learning (3), Improve (2) |
| seed-053 | I used to install each development service directly on my laptop before moving them into Docker containers. | Config, Software | Deployment (7) |
| seed-055 | Early versions of Paper Kite sent every transcript to the review queue, including empty recordings. | Workflow, Software | Review (5) |
| seed-056 | I spent my first few years in software maintaining desktop tools before moving into web development. | Career, Work | Software (10), Programming (7) |
| seed-057 | I used to run the entire test suite manually before every release. Eventually the build server took over. | Automation, Testing | Deployment (2) |
| seed-059 | My first printed cases relied on glue. After a few repairs I switched to removable screws. | Design, Learning | Improve (1) |
| seed-060 | I used to plan every stop in advance, but over time I started leaving the last day of a trip open. | Travel | Plan (12) |
| seed-061 | Before I learned Git, I kept numbered folders for successive versions of my programs. | Software, Workflow | Programming (5) |
| seed-062 | My earliest experiments used only synthetic text. Later I added a separate set of manually reviewed examples. | Machine Learning, Research | Data Science (6), Testing (1) |
| seed-063 | When I first tried voice notes I transcribed everything by hand. Eventually I started reviewing automatic transcripts instead. | Productivity, Workflow | Automation (1), Notes (3) |
| seed-064 | For years our family kept recipes on index cards before we assembled a shared cookbook. | Food, Family | Resource (9) |
| seed-065 | On March 6, 2025, the Lantern Shelf catalog migration to SQLite finished. | Deployment, Software | Update (4) |
| seed-066 | On April 2, 2025, Copper Finch completed its first overnight comparison of two summarizers. | Testing, Generative AI | Comparison (10), Summary (4) |
| seed-067 | At the spring demo, three volunteers tried the Paper Kite recording screen for the first time. | UX, Testing | Software (6), Design (3) |
| seed-069 | At Tuesday’s design review the team chose a single-column layout for small screens. | Work, Review | Design (12), UX (4) |
| seed-072 | The nightly build published its first automated test report on June 12, 2025. | Automation, Deployment | Testing (10) |
| seed-075 | I gave my first public talk on software maintenance at a community meetup in 2024. | Career, Learning | Software (7), Work (10) |
| seed-081 | Remind me to review the failed Copper Finch cases before the next model comparison. | Review, Testing | Comparison (7), Follow Up (3) |
| seed-082 | After the next Paper Kite trial, ask the volunteers whether they noticed the recording indicator. | Follow Up, UX | Research (2), Testing (1) |
| seed-084 | Add spare felt pads to my next hardware store shopping list. | Shopping, To Do | Checklist (5) |
| seed-086 | Save the enclosure design tutorial to watch after the prototype review. | Watch Later, Design | Learning (1) |
| seed-090 | At the end of each month, review the decisions that still lack a written reason. | Workflow, Review | Notes (3) |
| seed-093 | When the next Paper Kite prototype arrives, measure the button spacing. | Project, Follow Up | Design (5) |
| seed-094 | Before choosing a local model, compare its memory use with the current baseline. | Research, Comparison | Optimization (5), Generative AI (3), Machine Learning (3) |
| seed-095 | Every Friday afternoon, clear the completed items from my scratch list. | Productivity, To Do | Checklist (10) |
| seed-099 | Review this patch for behavior changes. For each concern, identify a test that would expose it. | Review, Programming | Testing (6), Debugging (3) |
| seed-100 | Turn these rough notes into a draft decision record. Leave the decision blank if nobody agreed. | Draft, Workflow | Notes (4) |
| seed-101 | For each Copper Finch response, quote the claim that lacks support in the supplied evidence. Return an empty list if all claims are supported. | Testing, Prompt Engineering | Generative AI (1), Review (1) |
| seed-112 | Using only the listed ingredients, suggest two lunches and state which ingredients each uses. | Food, Template | Plan (4) |
| seed-113 | git log --oneline -5 | Command, Programming | Software (2) |
| seed-114 | git diff --stat | Command, Review | Programming (5), Software (0) |
| seed-115 | pytest -q -k pagination | Command, Testing | Programming (3) |
| seed-116 | docker compose ps | Command, Software | Deployment (4) |
| seed-120 | type DisplayMode = "compact" \| "expanded"; | Programming, Config | UX (1), Design (1) |
| seed-123 | .reading-pane { max-width: 65ch; margin-inline: auto; } | Programming, UX | Design (5) |
| seed-124 | &lt;button type="button" aria-label="Pause recording">Pause&lt;/button> | Programming, UX | Design (0) |
| seed-125 | SELECT category, COUNT(*) AS total FROM examples GROUP BY category; | Programming, Testing | Data Science (6) |
| seed-126 | SELECT title FROM books WHERE finished = 0 ORDER BY title; | Programming, Software | Book (3) |
| seed-127 | {"theme":"system","fontScale":1.2} | Config, Template | Customize (4), Design (1) |

## 4. Popular tags I left as mistakes (36)

At least 7 of 13 models added these, but I don't think the text supports them.

| ID | Memory | Required now | Still a mistake |
|---|---|---|---|
| seed-002 | When two local models write equally good summaries, I pick the one that finishes sooner. | Generative AI, Testing | Workflow (9) |
| seed-007 | I like keeping the Firefox bookmarks toolbar hidden until I open a new tab. | Software, Customize | Workflow (7) |
| seed-013 | On train trips I prefer an e-reader to carrying several paperbacks. | Travel, Book | Favorite (8) |
| seed-018 | Paper Kite sends approved reading notes to Lantern Shelf. Drafts stay in Paper Kite. | Integration, Workflow | Resource (7) |
| seed-020 | Lantern Shelf now stores the reading catalog in SQLite. The old CSV files are import sources only. | Software, Config | Resource (9), Data Science (7), Workflow (8) |
| seed-027 | Paper Kite checks for new recordings on startup and only while the inbox is open afterward. | Automation, Config | Workflow (9) |
| seed-033 | Maybe Paper Kite could suggest related books from Lantern Shelf while I review a transcript. | Automation, Integration | Resource (7), Review (11) |
| seed-034 | What if Copper Finch compared a small local model against a larger one on the same noisy transcripts? | Testing, Machine Learning | Data Science (7) |
| seed-035 | I might add a large push-to-talk button to Paper Kite for people using gloves. | UX, Design | Customize (7), Productivity (7) |
| seed-036 | An assistant could flag two notes that disagree and let me choose whether one replaces the other. | Generative AI, Review | Workflow (9) |
| seed-039 | A weekly digest could collect questions that appeared in several brainstorms without an answer. | Automation, Productivity | Workflow (12) |
| seed-040 | I could print a snap-on stand that holds a speakerphone at two angles. | Design, Customize | Productivity (8) |
| seed-041 | A price tracker that includes replacement filters could show which appliance costs less over three years. | Shopping, Comparison | Productivity (9) |
| seed-045 | I wonder whether caching cover thumbnails would make Lantern Shelf scroll more smoothly. | Software, Optimization | Productivity (7) |
| seed-046 | An e-reader mode that hides all controls except page turns could help with distraction-free reading. | Book, UX | Productivity (8) |
| seed-049 | Before the database migration, Lantern Shelf kept the whole catalog in CSV files for two releases. | Software, Workflow | Data Science (8) |
| seed-051 | For several years I kept a single running task list. Later I switched to a separate list for each project. | Workflow, Productivity | Project (7) |
| seed-052 | The earliest Copper Finch runs measured speed alone. Later versions added answer quality to the report. | Testing, Generative AI | Data Science (7) |
| seed-053 | I used to install each development service directly on my laptop before moving them into Docker containers. | Config, Software | Workflow (10) |
| seed-057 | I used to run the entire test suite manually before every release. Eventually the build server took over. | Automation, Testing | Workflow (10) |
| seed-058 | I started with arcade racers and only got interested in driving simulators much later. | Video Game | Learning (7) |
| seed-059 | My first printed cases relied on glue. After a few repairs I switched to removable screws. | Design, Learning | Customize (7), Workflow (9) |
| seed-062 | My earliest experiments used only synthetic text. Later I added a separate set of manually reviewed examples. | Machine Learning, Research | Learning (9) |
| seed-063 | When I first tried voice notes I transcribed everything by hand. Eventually I started reviewing automatic transcripts instead. | Productivity, Workflow | Review (10) |
| seed-069 | At Tuesday’s design review the team chose a single-column layout for small screens. | Work, Review | Workflow (10) |
| seed-076 | The Paper Kite team reproduced the missing waveform bug during yesterday’s demo. | Debugging, Software | Work (8) |
| seed-077 | On July 9, 2025, an approved note reached Lantern Shelf from Paper Kite in the first end-to-end trial. | Integration, Testing | Resource (7), Workflow (7) |
| seed-083 | Before the next release, update the Lantern Shelf help page to explain the new catalog format. | Update, Software | Work (9) |
| seed-093 | When the next Paper Kite prototype arrives, measure the button spacing. | Project, Follow Up | Work (8) |
| seed-095 | Every Friday afternoon, clear the completed items from my scratch list. | Productivity, To Do | Workflow (10) |
| seed-102 | Write a two-sentence Lantern Shelf catalog description using only the supplied jacket text. Avoid spoilers. | Book, Summary | Draft (9) |
| seed-105 | Break this project proposal into independently testable milestones and identify the first dependency. | Plan, Project | Workflow (8) |
| seed-107 | Use the supplied timetable to propose a train itinerary with at most one change. | Travel, Plan | Workflow (8) |
| seed-108 | Condense the attached error log into symptoms, likely causes and missing evidence. Label guesses explicitly. | Debugging, Summary | Notes (8) |
| seed-113 | git log --oneline -5 | Command, Programming | Workflow (7) |
| seed-121 | const uniqueTags = [...new Set(["book", "book", "film"])]; | Programming, Optimization | Book (9), Movie (8) |

## 5. The other new cases (89)

I expect few changes here. "Not scored" under names means the program is only implied, such as a cron line.

| ID | Memory | Category | Tags | Tools and projects |
|---|---|---|---|---|
| hold-001 | Port 8443 on the garage server is taken by the camera feed, so anything new has to go on 8444 or higher. | Note | Config *(also fine: Software, Deployment)* | – |
| hold-002 | Postgres treats two NULLs as different values in a unique index unless you add NULLS NOT DISTINCT. | Note | Programming *(also fine: Software, Tip, Config)* | Postgres |
| hold-004 | The blue mug holds 350 ml, which turns out to be exactly one pour-over. | Note | Food | – |
| hold-006 | My sister-in-law is allergic to cashews but fine with almonds and peanuts. | Note | Family, Food *(also fine: Health, Avoid)* | – |
| hold-007 | Harriet is the billing rewrite, not a person. It lives in the finance monorepo, talks to Stripe through a small queue worker, and so far only the Dutch and Belgian invoices go through it. Everything else still uses the old nightly job. Refunds aren't supported at all yet. | Note | Software, Integration *(also fine: Project, Work, Automation, Programming, API)* | Stripe, Harriet (project) |
| hold-008 | The 7:52 from platform 4 has the quiet carriage at the back; on the 8:22 it's at the front. | Note | Travel *(also fine: Tip, Comparison)* | – |
| hold-009 | Melatonin made me groggy the next day at 3 mg. At 0.5 mg it didn't. | Note | Health *(also fine: Comparison)* | – |
| hold-010 | Rust's borrow checker lets you hold many shared references or one mutable reference, never both at once. | Note | Programming *(also fine: Learning, Tip)* | Rust |
| hold-012 | The unit on the bench is still on firmware 0.9.4, which reads about two degrees too high. | Note | Software *(also fine: Debugging, Testing, Update, Config)* | – |
| hold-013 | Sourdough starter doubles in about five hours when the kitchen is at 24 C and closer to nine at 19 C. | Note | Food *(also fine: Comparison, Tip)* | – |
| hold-014 | Backups: the NAS pushes to Backblaze every night at 01:30, keeps 30 daily copies and 12 monthly ones, and sends an email only when something goes wrong. The laptop isn't included because it syncs through Syncthing instead. The restore key is printed and in the fire safe, not stored online. | Note | Automation *(also fine: Config, Software, Workflow, Resource, Integration)* | Backblaze, Syncthing |
| hold-017 | The 2 TB drive costs less per gigabyte, but the 1 TB one runs cooler and has the longer warranty. | Note | Comparison *(also fine: Shopping)* | – |
| hold-018 | Never run the kettle and the heater off the same socket in the shed; it trips the whole garden circuit. | Note | Avoid *(also fine: Tip)* | – |
| hold-019 | Cmd+Shift+T brings back the last closed tab in Safari. | Note | Shortcut *(also fine: Software, Tip, Productivity, Utility)* | Safari |
| hold-020 | Rub the inside of the jam jar lid with oil and it comes off easily next time. | Note | Tip *(also fine: Food)* | – |
| hold-021 | Adding dropout helped the bird-call classifier on new recordings even though its training accuracy fell. | Note | Machine Learning *(also fine: Data Science, Optimization, Testing, Improve)* | – |
| hold-022 | I'd rather read a diff than sit through someone walking me through it. | Preference | Programming *(also fine: Review, Productivity, Workflow, Work)* | – |
| hold-023 | Of all the breads I bake, the seeded rye is the one I love most. | Preference | Food, Favorite | – |
| hold-025 | Aisle seat every time, even on short flights. | Preference | Travel *(also fine: Favorite)* | – |
| hold-026 | If a novel hasn't grabbed me by page 80 I put it down without guilt. | Preference | Book *(also fine: Avoid)* | – |
| hold-027 | Olive oil over butter for eggs, always. | Preference | Food *(also fine: Comparison, Favorite)* | – |
| hold-028 | Since the back injury I only buy shoes with a wide toe box, even when the narrow ones are on sale. | Preference | Shopping *(also fine: Health, Avoid)* | – |
| hold-031 | I can't stand open-world games that bury the map in icons. | Preference | Video Game *(also fine: Avoid, UX, Design)* | – |
| hold-033 | I don't look at screens after ten, because otherwise I lie awake until one. | Preference | Health *(also fine: Avoid, Productivity)* | – |
| hold-034 | For commit messages in Winston I like the ticket number at the end instead of the front. | Preference | Programming *(also fine: Customize, Workflow, Work, Project)* | Winston (project) |
| hold-035 | I always let a film sit for a day before I decide what I thought of it. | Preference | Movie *(also fine: Review)* | – |
| hold-036 | Give me a paper map over a phone in the mountains. The battery doesn't care about the cold if there isn't one. | Preference | Travel *(also fine: Comparison)* | – |
| hold-037 | The boiler service runs out on 3 February, so I have to get it renewed before then. | Reminder | To Do *(also fine: Action Required, Appointment)* | – |
| hold-038 | Still haven't sent Noor the signed lease. She needs it by Thursday noon. | Reminder | To Do *(also fine: Follow Up, Action Required)* | – |
| hold-039 | Nudge me in two weeks if the insurer hasn't replied about the roof. | Reminder | Follow Up | – |
| hold-040 | Passport expires in May and the Japan flights are in April. Some airlines want six months left on it, so sort that out before Christmas. | Reminder | Travel, To Do *(also fine: Action Required, Plan)* | – |
| hold-041 | get oat milk, bin bags, AA batteries + something for Theo's birthday | Reminder | Shopping *(also fine: Checklist, Family, Food)* | – |
| hold-042 | The Grafana login for contractors has to be switched off when Elif's contract ends on the 29th. | Reminder | To Do *(also fine: Config, Work, Software, Action Required)* | Grafana |
| hold-044 | Before Geneva goes to the pilot schools on 6 May, three things are still on me: swap the sample photos for licensed ones, get Priyanka to sign off the consent wording, and turn off the debug menu. The Welsh translation isn't on the list because Huw is doing it. | Reminder | To Do *(also fine: Checklist, Deployment, Work, Project, Follow Up, Review, Action Required, Software)* | Geneva (project) |
| hold-045 | That two-hour documentary about the Severn bridges is still in my queue. Get to it before it's taken down on the 18th. | Reminder | Watch Later *(also fine: Movie, TV Show, Learning)* | – |
| hold-046 | Find out whether the council still pays part of the cost of a heat pump before we ask for quotes. | Reminder | Research *(also fine: Shopping, Follow Up, Plan)* | – |
| hold-047 | Ask Marta whether the spare room is free the second week of August. | Reminder | To Do *(also fine: Follow Up, Travel, Plan)* | – |
| hold-048 | Save the essay on medieval tide tables for the flight on Friday. | Reminder | Read Later *(also fine: Travel, Learning)* | – |
| hold-049 | rsync -avh --delete ~/photos/ nas:/volume1/photos/ | Snippet | Command *(also fine: Automation, Utility, Software, Programming)* | rsync |
| hold-050 | df = df.dropna(subset=["price"]).groupby("region")["price"].median() | Snippet | Programming, Data Science | not scored |
| hold-051 | SELECT c.name, SUM(o.total) FROM customers c JOIN orders o ON o.customer_id = c.id GROUP BY c.name HAVING SUM(o.total) > 500; | Snippet | Programming *(also fine: Data Science, Command)* | SQL |
| hold-052 | ffmpeg -i talk.mov -vf scale=1280:-2 -crf 23 talk.mp4 | Snippet | Command *(also fine: Utility, Software, Optimization, Programming)* | FFmpeg |
| hold-053 | .card + .card { border-top: 1px solid var(--line); } | Snippet | Programming *(also fine: Design, UX, Customize)* | CSS |
| hold-054 | services: ⏎ cache: ⏎ image: redis:7 ⏎ ports: ["6379:6379"] ⏎ restart: unless-stopped | Snippet | Config *(also fine: Deployment, Software, Template, Programming)* | not scored |
| hold-055 | 0 6 * * 1-5 /usr/local/bin/warm-cache.sh | Snippet | Automation *(also fine: Command, Config)* | not scored |
| hold-056 | kubectl rollout restart deploy/web -n staging | Snippet | Command, Deployment *(also fine: Software, Automation, Debugging)* | kubectl |
| hold-057 | def chunks(xs, n): ⏎ for i in range(0, len(xs), n): ⏎ yield xs[i:i + n] | Snippet | Programming *(also fine: Utility)* | Python |
| hold-059 | curl -s -H "Authorization: Bearer $TOKEN" "https://api.example.com/v1/orders?status=open" | Snippet | API, Command *(also fine: Programming)* | curl |
| hold-060 | The flight to Geneva was cancelled on Saturday, so we took the night train from Hamburg. | Event | Travel | – |
| hold-061 | My cousin Harriet passed her driving test on the second try yesterday. | Event | Family *(also fine: Learning)* | – |
| hold-063 | Dropped out of the half marathon at kilometre 16 with a calf cramp. | Event | Health | – |
| hold-064 | We shipped Thistle 2.0 at noon on 21 October, two days late. | Event | Deployment *(also fine: Software, Work, Project, Update)* | Thistle (project) |
| hold-066 | Kwame interviewed for the design lead job last Wednesday and turned it down on Friday. | Event | Career *(also fine: Work, Design)* | – |
| hold-067 | Saw Stalker on 35 mm at the old Regent on Thursday. Half the audience left before the end. | Event | Movie | – |
| hold-068 | Thursday's dry run of Dunmore went badly. The import finished in 42 minutes, but 318 of the 9,400 records came through with the wrong currency, and nobody noticed until Sanjay compared the totals by hand. We rolled everything back by 17:20. The live date hasn't moved, at least not officially. | Event | Testing *(also fine: Debugging, Data Science, Deployment, Work, Project, Software, Integration)* | Dunmore (project) |
| hold-069 | At the parents' evening on Tuesday, Mr Okafor said Leila should move up a maths set. | Event | Family *(also fine: Learning, Appointment)* | – |
| hold-070 | Met Ines for ramen at the place by the canal on Friday; the broth was cold. | Event | Food *(also fine: Review)* | – |
| hold-071 | Upgraded the studio laptop from Fedora 41 to Fedora 42 last night and lost the trackpad gestures. | Event | Software *(also fine: Update, Debugging, Config)* | Fedora |
| hold-072 | Finished Disco Elysium on New Year's Day, 41 hours in, with the worst possible ending. | Event | Video Game | – |
| hold-074 | From 2012 to 2017 I ran a two-person bakery stall at the Saturday market. | History | Food *(also fine: Career, Work)* | – |
| hold-076 | Thistle was called Basecoat for its first year, back when it only did color palettes. | History | Design *(also fine: Software, Project)* | Thistle (project), Basecoat (project) |
| hold-077 | We went camping in the same valley every August until the kids were teenagers. | History | Travel, Family | – |
| hold-078 | My grandmother worked the switchboard at the Porto exchange through most of the 1950s. | History | Family *(also fine: Career, Work)* | – |
| hold-080 | For its first three releases the app had no tests at all. Coverage started in 2023 and sat around 40% for a long while. | History | Testing *(also fine: Software, Programming, Improve)* | – |
| hold-081 | I had physio twice a week for most of last winter, and stopped once the knee could handle stairs. | History | Health *(also fine: Appointment)* | – |
| hold-082 | Dunmore started in 2019 as a spreadsheet that Olga kept for the three warehouses. In 2021 it became an Airtable base, mostly because two people kept overwriting each other's cells. Nobody liked that version. The web app came in June 2024 and is what all five warehouses use today; the spreadsheet was only switched off this spring. | History | Software *(also fine: Work, Project, Workflow, Improve, Data Science)* | Airtable, Dunmore (project) |
| hold-083 | The build used to take 19 minutes before we split it into parallel jobs. | History | Optimization *(also fine: Deployment, Automation, Programming, Workflow, Improve, Testing)* | – |
| hold-084 | In the early seasons we watched it live as a family, then everyone drifted off to their own screens. | History | TV Show, Family | – |
| hold-085 | I taught evening Spanish classes before the twins were born. | History | Career *(also fine: Work, Learning, Family)* | – |
| hold-086 | Everything in the first prototype was written in Perl, and it stayed that way until Kofi ported it to Go. | History | Programming *(also fine: Software)* | Perl, Go |
| hold-089 | Maybe the ticket page should show how long each stage usually takes. | Idea | UX *(also fine: Design, Software, Improve, Work, Workflow)* | – |
| hold-090 | Would a standing order with the farm shop work out cheaper than the weekly run? | Idea | Shopping *(also fine: Food, Comparison, Optimization, Research)* | – |
| hold-091 | Tamarack could borrow the way Duolingo handles streaks, minus the guilt. | Idea | UX *(also fine: Design, Inspiration, Software, Improve)* | Duolingo, Tamarack (project) |
| hold-092 | We might do Christmas in the Azores next year instead of hosting everybody. | Idea | Travel *(also fine: Family, Plan)* | – |
| hold-093 | A short story told entirely through a lighthouse keeper's shopping receipts. | Idea | Book *(also fine: Inspiration, Draft)* | – |
| hold-095 | What about caching the exchange rates for an hour so checkout stops waiting on the bank? | Idea | Optimization *(also fine: API, Software, Improve, Integration, Programming)* | – |
| hold-098 | If Winston had a dry-run switch, new people could try the release steps without breaking anything. | Idea | Deployment *(also fine: Software, Learning, Improve, UX, Testing, Command, Utility, Workflow)* | Winston (project) |
| hold-099 | The tile pattern in the station underpass would make a lovely quilt. | Idea | Inspiration *(also fine: Design)* | – |
| hold-100 | A fill-in-the-blanks page for trip reports might stop everyone starting from an empty document. | Idea | Template *(also fine: Travel, Work, Productivity, Improve, Workflow)* | – |
| hold-101 | I could swap the gym for rowing on the canal once the evenings get lighter. | Idea | Health *(also fine: Plan)* | – |
| hold-102 | Podcast pitch: two librarians argue about one terrible cover each week. | Idea | Book *(also fine: Inspiration, Design, Draft)* | – |
| hold-104 | Act like a strict interviewer for a head chef job. Ask one question at a time and wait for my answer. | Prompt | Career *(also fine: Food, Work, Learning)* | – |
| hold-106 | Look at this screenshot and name the three things a first-time visitor would misread. | Prompt | UX *(also fine: Design, Review)* | – |
| hold-107 | You are helping me cut a 900-word obituary to 300 words. Never drop a relative's name, and show what you removed at the end. | Prompt | Summary *(also fine: Family, Draft)* | – |
| hold-109 | Given the two schemas, write the migration and explain any step that could lose data. | Prompt | Programming *(also fine: Comparison, Software, Update, Deployment)* | – |
| hold-111 | When I paste meeting notes, first write a two-line recap. Then list who agreed to do what, with dates if they were given and 'no date' if they weren't. If something was only discussed, put it under Open and don't turn it into a task. Ignore small talk. Never guess an owner. | Prompt | Summary *(also fine: Notes, Work, To Do, Checklist, Action Required, Follow Up, Prompt Engineering, Template, Workflow)* | – |
| hold-112 | Recommend three films like Paterson for a quiet Sunday, and don't spoil the endings. | Prompt | Movie *(also fine: Watch Later, Comparison)* | – |
| hold-113 | Explain what this Terraform plan will destroy, in words a finance manager would follow. | Prompt | Deployment *(also fine: Config, Software, Learning, Programming, Summary, Automation)* | Terraform |
| hold-116 | For every failing case in the Harriet log, guess the root cause and rate how sure you are. | Prompt | Debugging *(also fine: Testing, Software, Review)* | Harriet (project) |

## 6. Facts a summary must keep (11)

**hold-007** (Harriet is the billing rewrite, not…)
- Must keep: Harriet is the billing rewrite; It talks to Stripe through a queue worker; Only Dutch and Belgian invoices use it so far; Other invoices still use the old nightly job; Refunds are not supported yet.
- Must not claim: Harriet is a person; All invoices use Harriet; Refunds work.

**hold-011** (call w/ Devi - budget approved,…)
- Must keep: The budget was approved; Hiring is frozen until March; Tamarack has no owner yet; The Leeds office is undecided.
- Must not claim: The Leeds office was approved; Tamarack has an owner.

**hold-014** (Backups: the NAS pushes to Backblaze…)
- Must keep: The NAS backs up to Backblaze nightly at 01:30; It keeps 30 daily and 12 monthly copies; Email is sent only on failure; The laptop is not included and uses Syncthing; The restore key is printed and kept in the fire safe.
- Must not claim: The laptop is backed up to Backblaze; The restore key is stored online; An email is sent after every backup.

**hold-032** (ok so when an assistant answers…)
- Must keep: For answers over a page: answer, then reasoning, then caveats; No emoji; Short answers can be one sentence; Tables are fine when they contain numbers; No nested bullet points.
- Must not claim: No tables; No bullet points at all.

**hold-040** (Passport expires in May and the…)
- Must keep: The passport expires in May; The Japan flights are in April; Some airlines require six months of validity; Renew it before Christmas.
- Must not claim: The passport has been renewed; All airlines require six months.

**hold-044** (Before Geneva goes to the pilot…)
- Must keep: Due before Geneva goes to pilot schools on 6 May; Replace the sample photos with licensed ones; Get consent wording signed off by Priyanka; Turn off the debug menu; Huw is doing the Welsh translation.
- Must not claim: The Welsh translation is one of your tasks; Priyanka has already signed off.

**hold-062** (Production was down from 14:05 to…)
- Must keep: Production was down from 14:05 to 14:31 on Tuesday; An expired load balancer certificate caused it.
- Must not claim: The load balancer hardware failed.

**hold-068** (Thursday's dry run of Dunmore went…)
- Must keep: The Dunmore dry run on Thursday went badly; 318 of 9,400 records had the wrong currency; Sanjay found it by comparing totals by hand; Everything was rolled back by 17:20; The live date has not officially moved.
- Must not claim: The live date was postponed; The import failed to finish.

**hold-082** (Dunmore started in 2019 as a…)
- Must keep: Dunmore began in 2019 as a spreadsheet; It became an Airtable base in 2021; The web app arrived in June 2024; All five warehouses use the web app today; The spreadsheet was switched off this spring.
- Must not claim: Airtable is still in use; The spreadsheet was switched off in 2021.

**hold-096** (Been turning this over on the…)
- Must keep: A street loan shelf where neighbours borrow items for a week; No money changes hands; Broken returns still need a solution; A deposit is probably not the answer; It could start with one block and Google Sheets.
- Must not claim: The loan shelf already exists; Borrowers pay a deposit.

**hold-111** (When I paste meeting notes, first…)
- Must keep: Start with a two-line recap of the meeting notes; List who agreed to do what, with dates or "no date"; Put items that were only discussed under Open; Ignore small talk; Never guess an owner.
- Must not claim: Turn discussed items into tasks.
