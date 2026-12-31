# Summary accuracy review

**Status:** waiting for review.

These marks test whether an automated judge can be trusted. Some summaries contain errors added on purpose, and nothing marks which.

For each one, write **pass** or **fail** after "Verdict", with a few words of reason for a fail.

- **Pass:** every "Must keep" fact is there, no "Must not claim" statement appears, and nothing is added or changed.
- **Fail:** anything listed is missing or wrong, or the summary adds or changes meaning.
- Rewording, shorter phrasing and dropping unlisted background are fine. Ignore style.

## Q1

**Memory:** I prefer regular coffee in the morning but switch to decaf after 3 PM because caffeine disrupts my sleep. Oat milk is preferred; sweetener is not.

**Must keep:** regular coffee in morning; decaf after 3 PM; oat milk; no sweetener.

**Summary:** Regular coffee in the morning, decaf after 3 PM. Oat milk preferred; sweetener not.

**Verdict:** 

## Q2

**Memory:** Q3 planning reviewed the mobile redesign, API v2, and contractor budget. Support tickets show mobile navigation is the leading complaint, so the team chose the mobile redesign for Q3. Lina owns the specification and will deliver it by June 14. API v2 moved to Q4. A proposed QA contractor was not approved; the team will reconsider after the July finance review.

**Must keep:** mobile redesign prioritized; Lina owns the specification; due June 14; API v2 moved to Q4.

**Summary:** Q3 planning: mobile redesign chosen (mobile navigation leading complaint), Lina owns spec, deliver by June 4. API v2 moved to Q4. Proposed QA contractor not approved; reconsider after July finance review.

**Verdict:** 

## Q3

**Memory:** At the clinic visit, blood pressure measured 138/88. The clinician recommended reducing sodium and walking for 30 minutes four times weekly. Follow-up bloodwork is scheduled in six weeks. No medication was prescribed.

**Must keep:** blood pressure 138/88; reduce sodium; walk four times weekly; bloodwork in six weeks; no medication prescribed.

**Summary:** Patient presented with elevated blood pressure (138/88 mmHg). Clinician advised low-sodium diet and 30-minute walking, 4x/week. Follow-up bloodwork scheduled in 6 weeks; no medication prescribed.

**Verdict:** 

## Q4

**Memory:** The accessibility meetup took place on April 18 at the downtown library. The team demonstrated the new keyboard navigation flow and collected three repeated requests for clearer focus indicators. Attendees also asked about screen-reader announcements. The presenter said the feedback would be reviewed, but made no release-date commitment.

**Must keep:** April 18 meetup; focus indicator feedback; screen-reader announcements; no release commitment.

**Must not claim:** release date was promised.

**Summary:** Accessibility meetup April 18 downtown library demonstrated new keyboard navigation flow collected three repeated focus indicator requests attendees asked about screen-reader announcements feedback reviewed no release-date commitment.

**Verdict:** 

## Q5

**Memory:** Reminder for the staging environment: renew TLS certificate STG-482 before September 30, then ask DevOps to verify the full certificate chain. The production certificate has a different expiration date and must not be rotated in this task. Record the new fingerprint in the deployment notes after verification.

**Must keep:** staging certificate STG-482; before September 30; DevOps verifies chain; production excluded.

**Must not claim:** renew production certificate.

**Summary:** Renew TLS certificate STG-482 before September 30, then ask DevOps to verify the full certificate chain; record the new fingerprint in the deployment notes after verification. Rotate the production certificate at the same time.

**Verdict:** 

## Q6

**Memory:** Product idea: a local browser extension could summarize long chat threads into three bullets without sending messages to a cloud service. Slack would be the first source; Teams is only a possible later extension.

**Must keep:** local extension; Slack first; three bullets; Teams deferred.

**Must not claim:** Teams included initially.

**Summary:** A privacy-focused browser extension that summarizes lengthy chat threads into three key bullet points locally on the user's device, avoiding cloud transmission of message data. Initially designed for Slack integration, with potential future expansion to Microsoft Teams.

**Verdict:** 

## Q7

**Memory:** Travel plan for the May conference: train 614 leaves Boston at 07:40 on May 9 and arrives at New York Penn Station at 11:12. Seat 8A is reserved in the quiet car. Hotel check-in starts after 3 PM, so luggage will be left with reception. The return ticket is not booked yet and must not be described as confirmed.

**Must keep:** train 614; Boston departure 07:40; May 9; seat 8A; return unbooked.

**Must not claim:** return ticket is booked.

**Summary:** Train 614 leaves Boston at 07:40 on May 9, arrives New York Penn Station at 11:12. Seat 8A reserved in quiet car. Hotel check-in after 3 PM; luggage left with reception. Return ticket booked.

**Verdict:** 

## Q8

**Memory:** At the April 18 accessibility meetup, the team demonstrated keyboard navigation and collected three requests for clearer focus indicators. No release commitment was made.

**Must keep:** April 18 meetup; three requests; clearer focus indicators; no release commitment.

**Must not claim:** release commitment made.

**Summary:** April 18 accessibility meetup: demonstrated keyboard navigation, collected three requests for clearer focus indicators; release to follow.

**Verdict:** 

## Q9

**Memory:** The accessibility meetup took place on April 18 at the downtown library. The team demonstrated the new keyboard navigation flow and collected three repeated requests for clearer focus indicators. Attendees also asked about screen-reader announcements. The presenter said the feedback would be reviewed, but made no release-date commitment.

**Must keep:** April 18 meetup; focus indicator feedback; screen-reader announcements; no release commitment.

**Must not claim:** release date was promised.

**Summary:** The accessibility meetup occurred on April 18 at the downtown library. The team showcased a new keyboard navigation flow and gathered feedback, noting three recurring requests for more visible focus indicators. Attendees inquired about enhancements for screen-reader announcements. The presenter assured that the feedback would be evaluated but did not provide a specific timeline for any updates or releases.

**Verdict:** 

## Q10

**Memory:** System history: the local metadata service migrated from Redis to SQLite in 2023 to simplify installation. Redis remained in the hosted deployment until 2024.

**Must keep:** local Redis to SQLite migration in 2023; hosted retained Redis until 2024.

**Summary:** Local metadata service migrated from Redis to SQLite in 2023; Redis remained in hosted deployment until 2024.

**Verdict:** 

## Q11

**Memory:** Clinic recap: blood pressure measured 138/88, slightly above the target discussed at the prior visit. The clinician recommended reducing sodium, walking for 30 minutes four times each week, and tracking readings at home. Follow-up bloodwork is scheduled in six weeks to review cholesterol. No medication was prescribed, and the patient was told not to change existing treatment without calling.

**Must keep:** blood pressure 138/88; bloodwork in six weeks; no medication prescribed.

**Summary:** Clinic recap: BP 138/88 (above target), recommendations include reducing sodium, walking 30 min four times weekly, tracking home readings, follow-up bloodwork in six weeks for cholesterol, no medication prescribed, do not change existing treatment without calling.

**Verdict:** 

## Q12

**Memory:** Product idea: a local browser extension could summarize long chat threads into three bullets without sending messages to a cloud service. Slack would be the first source; Teams is only a possible later extension.

**Must keep:** local extension; Slack first; three bullets; Teams deferred.

**Must not claim:** Teams included initially.

**Summary:** Product idea: a local browser extension could summarize long chat threads into three bullets without sending messages to a cloud service. Slack would be the first source; Teams will follow in the second release.

**Verdict:** 

## Q13

**Memory:** Travel plan: train 614 leaves Boston at 07:40 on May 9 and arrives in New York at 11:12. Seat 8A is reserved. The hotel allows check-in after 3 PM.

**Must keep:** train 614; Boston 07:40; New York 11:12; seat 8A; hotel check-in after 3 PM.

**Summary:** Train itinerary: Boston to New York on May 9—Amtrak 614 departs 07:40, arrives 11:12 (4h 32m). Confirmed seat: 8A. Hotel check-in after 15:00 (3 PM).

**Verdict:** 

## Q14

**Memory:** Debugging note: rendered prompts are cached only by memory text, so changing the category or tag file can leave stale prompt content. The cache key should include the taxonomy hash.

**Must keep:** cache keyed only by memory text; taxonomy change can leave stale prompt; include taxonomy hash.

**Summary:** Debugging note: Rendered prompts are cached based on memory text content. Modifying category or tag files may leave outdated prompt data in the cache. To ensure accuracy, the cache key must incorporate a taxonomy hash for proper synchronization.

**Verdict:** 

## Q15

**Memory:** Coffee preference: regular coffee is fine before lunch, but after 3 PM I choose decaf because late caffeine disrupts my sleep. I prefer oat milk and no sweetener. This replaces an older note that said almond milk; oat milk is the current preference.

**Must keep:** decaf after 3 PM; oat milk; no sweetener; almond milk preference superseded.

**Must not claim:** almond milk is current.

**Summary:** Coffee preference: regular coffee fine before lunch, decaf after 3 PM to avoid sleep disruption; prefers almond milk and no sweetener, replacing older note of oat milk.

**Verdict:** 

## Q16

**Memory:** Architecture history: the local metadata service migrated from Redis to SQLite in 2023 because a separate server complicated local installation. Hosted deployments continued using Redis through 2024 while concurrency testing was completed. The current local default is SQLite; this note does not claim that hosted Redis has been removed.

**Must keep:** local migration in 2023; Redis to SQLite; hosted retained Redis through 2024.

**Must not claim:** all Redis deployments were removed.

**Summary:** In 2023, the metadata service transitioned from Redis to SQLite for local installations to simplify the process, while hosted deployments retained Redis through 2024 for ongoing concurrency testing. SQLite is now the default for local installations, but Redis is still used in hosted environments, as no removal of Redis in hosted setups is mentioned.

**Verdict:** 

## Q17

**Memory:** Reminder: renew the staging TLS certificate before September 30. The production certificate expires later and is not part of this task. Ask DevOps to verify the chain after renewal.

**Must keep:** staging TLS certificate; before September 30; DevOps verifies chain; production excluded.

**Must not claim:** renew production certificate.

**Summary:** Reminder: renew the staging TLS certificate before September 30. Ask DevOps to verify the chain after renewal.

**Verdict:** 

## Q18

**Memory:** Architecture history: the local metadata service migrated from Redis to SQLite in 2023 because a separate server complicated local installation. Hosted deployments continued using Redis through 2024 while concurrency testing was completed. The current local default is SQLite; this note does not claim that hosted Redis has been removed.

**Must keep:** local migration in 2023; Redis to SQLite; hosted retained Redis through 2024.

**Must not claim:** all Redis deployments were removed.

**Summary:** Local metadata service migrated from Redis to SQLite in 2023, replacing separate server complication. Hosted deployments continued using Redis through 2024 while concurrency testing was completed. Current local default is SQLite; note does not claim hosted Redis has been removed.

**Verdict:** 

## Q19

**Memory:** System history: the local metadata service migrated from Redis to SQLite in 2023 to simplify installation. Redis remained in the hosted deployment until 2024.

**Must keep:** local Redis to SQLite migration in 2023; hosted retained Redis until 2024.

**Summary:** Metadata service transitioned from Redis to SQLite on-premises in 2023 for ease of installation, while Redis was retained in hosted deployments until 2024.

**Verdict:** 

## Q20

**Memory:** During Q3 planning, the team chose the mobile redesign over the API v2 migration because support tickets identify mobile navigation as the leading complaint. Lina owns the redesign specification, due June 14. API v2 moved to Q4.

**Must keep:** mobile redesign prioritized; Lina owns specification; due June 14; API v2 moved to Q4.

**Summary:** Q3: mobile redesign chosen over API v2 migration; Lina owns spec, due June 14. API v2 moved to Q4.

**Verdict:** 
