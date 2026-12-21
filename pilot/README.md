# Aim Pilot: M1 vertical slice

Aim Pilot teaches the U.S. private pilot (ASEL) knowledge test through scenarios. You fly through a
story, make the decisions a pilot makes, see where each one leads, explain your reasoning, study a
related case, and come back on a spaced schedule to what you missed. This folder holds the M1
vertical slice described in the Aim Pilot handoff (v0.1): one playable chapter, Chapter 6
"Cross-country", built end to end.

> Draft content for a pilot test. A certified flight instructor has not reviewed it yet, and it
> is not an FAA-approved course. It makes no pass guarantee and gives no endorsement. Never use
> it in flight.

It is a standalone app. The Aim Chrome extension in the rest of this repository is unchanged.

## Run it

```sh
cd pilot
npm install
npm run dev          # http://localhost:5173
npm run build        # dist/: a static site, served from any folder
npm run typecheck
npm run validate     # checks the content release (references, keys, branches, cases)
npm test             # engine, contract and API tests (Node's built-in runner)
npm run e2e          # browser checks against dist/ (needs Playwright's Chromium)
```

## What's in the slice

| Handoff asks for | What's built |
|---|---|
| 3–5 scenes | 5: *The plan*, *The briefing*, *A hot ramp*, *The valley ahead*, and the transfer scene *A different sky* |
| 12–20 items in both modes | 16 items. Each can be answered by choice or number; 12 can also be typed and graded for meaning |
| At least 3 consequence branches | 66 authored branches: critical stops, reduced margins, and continue-safely outcomes, each with before/after states |
| 2 cases | 2, both labelled **illustrative composites**: no names, dates, places, report IDs or findings (see below) |
| Transfer review | Changed-condition items inserted after a miss, a transfer scene in the story, and spaced review |
| Persist and resume | Every step is saved, typed drafts included; reopening returns you to the same screen |

The learning loop runs Encounter → Decide → Experience → Explain → Debrief → Connect → Reapply →
Retain:

- **Encounter.** Scene art is drawn from structured state (ceiling, visibility, cloud layers,
  terrain, time of day), so the picture never carries a fact the text doesn't.
- **Decide.** You can switch answer mode before you submit. Hints are revealed one at a time.
  You can mark how confident you are.
- **Experience.** A critical wrong choice stops the simulated flight. A freeze banner appears
  over the frozen "after" state, then the story rewinds to the decision as a new attempt.
- **Explain.** Your explanation is graded against a rubric. A weak first try gets one targeted
  question; after two tries you get the lesson, and "Show me the lesson" is always available.
- **Debrief.** You see the keyed answer, the working, the explanation and the common mistake,
  then the cited sources, and finally what the answer counted for, in plain words.
- **Connect.** A related case is revealed in stages. It is saved to your library only after
  you write a reflection on it.
- **Reapply and retain.** You review at 1, 3, 7, 14 and 30 days. Review never moves your place
  in the story.

There are three separate progress measures, and they are never blended:

- **Journey:** story checkpoints.
- **Coverage:** objectives assessed.
- **Mastery:** objectives with the evidence they need.

Every question and every case has a "Report an issue" button. Reports are stored with the item
revision.

## Architecture

```
engine/     the reusable learning engine: types, grading, mastery, review, cases,
            the state machine, the evaluator contract, the content validator. Pure TypeScript.
content/    the content release: sources, curriculum (objectives, misconceptions, chapters),
            Chapter 6 scenes/items/branches/rubrics, cases, the evaluator regression set.
server/     PilotServer: the API surface from handoff §12. It owns every grade, transition and
            evidence record, and returns learner-visible views (dto.ts) only.
src/        the React UI (screens/, SceneArt.tsx), runtime adapters (runtime.ts), styles.
tests/      unit + contract + API tests (*.test.ts) and browser checks (e2e.mjs).
tools/      validate.ts: the release validator CLI.
```

The engine and server use only erasable TypeScript and explicit `.ts` imports. The same files run
in Vite, under Node's `--experimental-strip-types`, and in Deno, so `PilotServer` can move behind
HTTP in a Supabase Edge Function without changes.

### Server authority

The client never receives what it could use to cheat or that a learner shouldn't see:

- answer keys, option meanings, branch IDs, misconception tags;
- rubrics, before you submit.

Views are built in `server/dto.ts`, and a test checks that they never contain these fields.

- **Idempotent submission.** Each submit carries a key, so a double tap or a retried request
  doesn't create a second attempt or duplicate evidence.
- **Validated transitions.** Every transition is checked against the state machine in
  `engine/machine.ts`.
- **Release pinning.** Items are pinned by revision, and a stale revision is refused.

### Grading and the AI evaluator

The AI never decides mastery (handoff §9–10). Evidence comes from fixed rules in
`engine/mastery.ts`:

| What happened | Evidence earned |
|---|---|
| Independent correct choice | L1 Recognition |
| Typed or numeric answer | L2 Recall |
| Explanation meeting the rubric, on the first try, without hints, after an independent correct answer | L3 Understanding |
| The same, on a transfer item | L4 Application |
| Hints, retries, guesses, learner-mapped answers, self-checks | Nothing toward mastery |
| Wrong independent answer | A miss, which resets the review schedule |
| An unsafe claim in an explanation | A miss, whatever the model says |

How each kind of answer is graded:

- **Choice and numeric.** Graded deterministically. Numeric answers within tolerance are
  correct, and known traps name the misconception behind them.
- **Typed answers.** Matched against reviewed patterns first. Anything else goes to the
  evaluator, and is never marked wrong automatically.
- **The evaluator** (`engine/evaluator.ts`) sees one item revision, its key or rubric, the
  accepted alternatives, the unsafe claims and the source excerpts. The learner's text is fenced
  and escaped as untrusted data.

The server then validates the reply:

- unknown IDs are dropped;
- quotes the learner didn't write are dropped;
- `correct` is downgraded when an unsafe claim is flagged or a required criterion is missing;
- the answer is escalated when the verdict disagrees with the matched option;
- anything `uncertain` is flagged for human review.

If grading is unavailable, nothing is invented:

- a typed answer waits as *pending*;
- the learner picks the closest authored option so the story can continue, which earns no
  evidence;
- explanations wait, and the learner can self-check them, which also earns nothing;
- `processPending()` grades everything later.

### Where it runs

- **As a Claude artifact.**
  - Grading uses the page's `sample` capability on the viewer's own Claude account, after they
    allow it.
  - The learner record lives privately per person in the artifact's `db`
    (`data/users/<id>/learner`), with a copy on the device.
  - Service workers and downloads are off there, so export is Copy or Show as text.
- **Anywhere else** (static host, installed PWA):
  - The record stays on the device (localStorage).
  - A small service worker caches the app shell for offline use.
  - With no evaluator, grading falls back as described above.

For production, run `PilotServer` server-side, so keys, rubrics and the evaluator never reach the
client. Add the evaluator as a task in `supabase/functions/ai` (Messages API with structured output
via `output_config.format`, using the schema from `buildAnswerRequest`/`buildReflectionRequest`),
and run `content/regression.ts` against it before each release.

## Content status: read before using it with learners

- **Draft, preview release.** Every scene, item, rubric and case has the status `draft`. The
  validator refuses to publish a non-preview release until all content is approved and every
  source is verified.
- **Sources are not verified.** The 11 sources (ACS, 14 CFR Parts 1, 61 and 91, PHAK, AFH, the
  Aviation Weather Handbook, AIM, NTSB CAROL, NASA ASRS, AOPA) use the handoff's URLs. The exact
  passages and locators still need checking against current editions. The app labels every
  citation "not yet verified".
- **No real accident cases.** The handoff approves none, and this release doesn't invent any.
  The two cases are teaching stories built from patterns FAA guidance describes, labelled
  "Illustrative composite. Not a real event." everywhere they appear. They carry no findings,
  report IDs, dates or places, and the validator enforces this. Before release, replace them with
  verified NTSB reports or ASRS accounts, each with its source status, report ID, cited passages
  and URL.
- **Fictional aircraft and places.** The *Aim Trainer* and its figures are made up for practice
  and are not limitations for any real airplane. Halden Field, Marrow Creek, the Kestrel Valley,
  Brandt County and their weather stations are fictional.
- **Evaluator benchmark labels are the author's.** A CFI should label `content/regression.ts`
  before it gates releases.

## Acceptance checks (M1)

| Check | Where it's tested |
|---|---|
| Critical wrong choices stop the flight | `tests/server.test.ts` (critical branch → freeze → rewind); `tests/e2e.mjs` (alert banner, frozen art) |
| No invented facts when AI or case matching fails | Evaluator outage → pending / learner-mapped, never wrong; no case match → none shown; composites carry no findings (server, engine and e2e tests) |
| Hints don't earn mastery | `tests/engine.test.ts`, `tests/server.test.ts` |
| Duplicate submits don't duplicate evidence | `tests/server.test.ts` (same idempotency key → one attempt, one evidence record) |
| Small screens | e2e: no sideways scroll at 360px on every screen |
| Contrast and screen readers | e2e runs axe-core (WCAG 2.1 AA + best practice) on each screen in dark and light, and fails on serious or critical issues |
| Keyboard | e2e answers by keyboard only; focus moves to each new screen's heading |
| Poor network | e2e: a slow mocked grader, a failing grader (answers wait, nothing marked wrong), and going offline mid-chapter |
| Persist and resume | e2e: reload mid-question returns to the same question with the typed draft |
