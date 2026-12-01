# Daily Challenge

One thought-provoking challenge every day, shared by everyone.

Each day at 00:00 UTC everyone receives the same problem: a role, a situation, a case file of documents to examine, and real constraints. There is one challenge at a time. People hear their council (claims from people in the scenario, judged true or false from what they already know, so preparation pays off), make a one-tap gut call, investigate on their own, write their recommendation as a reply to someone in the scenario, get specific AI feedback on their understanding, reasoning, clarity and organization, revise once if they like, and then see the reveal, how others approached the same problem, and whether investigating changed people's minds.

This folder is a complete, separate web app (React, TypeScript, Tailwind CSS, Supabase). It doesn't share code with the Aim extension in the rest of this repository.

## Try it locally (no Supabase account needed)

You need Node 22.18 or later and a local PostgreSQL (14 or later).

```sh
cd daily-challenge
npm install
npm run db:reset      # creates the database "daily_challenge" with the five sample challenges (Day 1 = today, UTC)
npm run dev:local     # the app on http://localhost:5173, a local stand-in for Supabase on :54321
```

- Sign in with any email address: the 6-digit code is printed in the terminal instead of being emailed.
- Without `ANTHROPIC_API_KEY`, evaluations come from the **built-in test evaluator**. It is mechanical, not AI, and every result it produces is labelled as a test evaluation in the app. To get real feedback from Claude locally: `ANTHROPIC_API_KEY=sk-ant-... npm run dev:local`.
- Make yourself an admin (challenge management): `curl -X POST localhost:54321/dev/admin -d '{"email":"you@example.com"}'`, then sign out and in again (or reload).
- Pretend it's another day, to see the daily reset: `curl -X POST localhost:54321/dev/today -d '{"date":"2026-12-01"}'` (send `{"date":null}` to go back).
- `DATABASE_URL` defaults to `postgres://postgres:postgres@localhost:5432/daily_challenge`; set it if your Postgres differs.

`server/dev-server.ts` is a development stand-in only. It implements the small part of Supabase the app uses (email-code sign-in, database functions run exactly as PostgREST runs them, the evaluate function) on top of the real migration, so local behaviour, permissions and row-level security match production.

## Deploy

1. **Create a Supabase project.** Note its URL and anon key (Project Settings → API) and its database connection string.
2. **Create the tables and functions** from this folder:
   ```sh
   supabase login
   supabase link --project-ref <project-ref>
   supabase db push
   psql "<connection string>" -f supabase/seed.sql   # the five sample challenges, Day 1 releasing the day you run it
   ```
   The seed is safe to re-run: it updates content without moving dates or duplicating sample responses. If you already ran migration 0001, `supabase db push` applies 0002: existing challenges stay published but are marked Needs revision until an editor reviews them, and re-running the seed updates the five sample challenges to the standard. Migration 0003 adds the case file, gut call, reply and reveal: existing challenges stay published (with an empty case file until edited), people's story positions move with the new card, and re-running the seed rewrites the five samples in the new structure, replacing their old sample responses. Migration 0004 adds the council; re-running the seed gives the five samples theirs. Skip it if you'd rather start empty and write challenges in the admin screens.
3. **Email sign-in with a code.** Authentication → Sign In / Providers → Email: enabled. In Authentication → Email Templates (Magic Link and Confirm signup), include the code, for example `<p>Your Daily Challenge code: <strong>{{ .Token }}</strong></p>`. Before real users, set up your own SMTP (Authentication → Emails); Supabase's built-in email is rate-limited and meant for testing.
4. **Server secrets** (never put these in the app):
   ```sh
   supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
   # optional
   supabase secrets set EVAL_MODEL=claude-opus-5-5 EVAL_EFFORT=medium EVAL_PER_HOUR=8 EVAL_PER_DAY=24 EVAL_TIMEOUT_MS=120000
   supabase secrets set GEN_MODEL=claude-opus-5-5 GEN_EFFORT=medium GEN_PER_DAY=10 GEN_TIMEOUT_MS=140000
   supabase secrets set APP_ORIGINS=https://your-app.example
   ```
5. **Deploy the evaluator and the drafting service:** `supabase functions deploy evaluate` and `supabase functions deploy generate`. Supabase stops a function after 150 seconds on the free plan (400 on paid plans); a full challenge draft can take longer than 150 seconds at higher effort, so keep `GEN_EFFORT=medium` on the free plan.
6. **Build and host the app:**
   ```sh
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co VITE_SUPABASE_ANON_KEY=<anon key> npm run build
   ```
   Host `dist/` on any static host. It's a single-page app, so configure the host to serve `index.html` for unknown paths (for example a `/* /index.html 200` rewrite).
7. **Make an admin**, in the SQL editor:
   ```sql
   update public.profiles set is_admin = true where id = (select id from auth.users where email = 'you@example.com');
   ```

## How it fits together

| Path | What it is |
|---|---|
| `src/screens/` | Every screen: Home, Overview, Story (the six cards), Council, Brief, Write (also the revision), Evaluation, Community, Results, Progress, Library, Account (sign-in, profile, mission, about), `admin/` (list, editor, preview) |
| `src/lib/challenge.tsx` | The state every challenge screen shares: the challenge and your work on it. A visitor's work lives on the device until they sign in, then moves to their account |
| `src/lib/api.ts` | Every server call. Data goes through database functions; evaluation through the `evaluate` Edge Function |
| `src/illustrations/` | Hand-drawn SVG plates for each challenge, in the reference style. Challenges can also use an image URL |
| `src/components/` | Buttons, cards, dialogs, the emblem, the laurel, icon sets |
| `supabase/migrations/` | `0001` tables, row-level security and the database API; `0002` the Challenge Standard's fields, editorial approval, AI drafts, feedback and revisions any time; `0003` the case file, gut and final calls, the reply framing and the reveal; `0004` the council and the "how you think" summary (every function documented in place) |
| `docs/challenge-standard.md` | The Challenge Creation & Quality Standard. The drafting service uses it as its instructions; after editing it, run `npm run standard:build` |
| `supabase/functions/generate/index.ts`, `supabase/functions/_shared/generation/` | AI drafting for admins: the standard as instructions, a JSON schema for the whole challenge, a checker, and the test drafting model |
| `supabase/functions/evaluate/index.ts` | The Edge Function (Deno): checks the user, then runs the shared handler with Claude |
| `supabase/functions/_shared/evaluation/` | The evaluator, runtime-neutral: `handler.ts` (claim, call, validate, store), `rubric.ts` (instructions and JSON schema), `validate.ts`, `providers/anthropic.ts`, `providers/test.ts` |
| `content/challenges/` | The five seed challenges as authored files (public story plus private evaluator reference, plus labelled sample responses). `npm run seed:build` turns them into `supabase/seed.sql`. These files are never bundled into the app |
| `server/dev-server.ts`, `scripts/` | Local development: the stand-in server, database reset, the one-command dev setup |
| `tests/` | `unit/` (evaluator), `db/` (schema, permissions and rules against real Postgres), `e2e/` (the whole journey in Chromium at phone sizes) |

### Security model

- **Row-level security on every table.** Signed-in users can read only their own private rows directly. Visitors who aren't signed in can't read tables at all. Nobody writes tables directly.
- **All writes and shared reads go through `SECURITY DEFINER` database functions** that check the caller, validate input (lengths, allowed values, display names), strip control characters, and return only what that caller may see.
- **Reference material stays private.** What the evaluator knows about a challenge is readable only by admins and the evaluation function, never sent to ordinary users, and never bundled into the app.
- **The AI key lives only in the Edge Function.** Evaluation requests need a signed-in user, are rate-limited per user (8 an hour and 24 a day by default; failed calls count too), and are idempotent: one evaluation per submission. A finished evaluation is never regenerated, and a running one isn't duplicated.
- **Submissions are idempotent.** The app sends a key with each submission, kept across refreshes, so a double tap or a retry after a dropped connection returns the same submission.
- **User text is rendered as plain text** (React escapes it), never as HTML.
- **One open challenge, enforced on the server.** Starting, saving and submitting check that the challenge is the open one, so a closed challenge can't be written to even by calling the API directly.
- **Private by default.** Responses are shared only when the person chooses, under a name they choose, and can be unshared. Scores and feedback are never shared. Other people's responses open only after you've submitted your own.
- **No invented numbers.** Global results show real counts. The average and distribution appear only once 10 people have a first evaluation. Sample responses are labelled as samples and never counted.
- **Honest failures.** If the AI fails, times out, refuses, or returns output that doesn't validate, the person is told, their response stays saved, and they can retry. No fallback feedback is ever made up.

### Product rules, as built

- **One global challenge at a time.** The open challenge is the most recent published challenge whose release date has arrived: normally the one released today. It closes at 00:00 UTC when the next one is released. If nothing is scheduled for a day, the current challenge simply stays open until something is.
- Only the open challenge can be started, written, submitted or revised. There's no backlog and nothing to catch up on.
- When a challenge closes, unfinished drafts are kept and can be reread (from the Library), but not submitted. Anything submitted in time keeps its evaluation, which can still finish or be retried after the close. People who took part can always reread their work and feedback, the community responses and the results. Earlier challenges aren't visible to anyone who didn't take part.
- Difficulty (Easy, Moderate, Hard) is chosen before starting and can change until you submit. Everyone gets the same scenario; difficulty changes what the response is expected to do and how it's judged. Suggested lengths are guides: 150–300, 250–500, 400–800 words. There's no hard upper limit below 30,000 characters; at least 40 words are needed to submit.
- The overall score is the equal-weight average of the four categories, computed on the server.
- One optional revision, any time after the first evaluation, even after the challenge has closed. Both versions and both evaluations are kept, with the change in score shown. Global results, averages and progress only ever use first versions, so a revision never changes someone's public score.
- After the evaluation, people are asked "Was this challenge worth your time?" (Absolutely / Yes / Somewhat / No, with an optional comment). Answers are private to editors and shown per challenge in the admin screens.
- **A scenario, not homework.** The third story card is a case file of one to three documents (a letter with an agenda, a table of figures, a log, someone's account), marked as invented or real. On the last card, before investigating, people tap a gut call ("Before you investigate: what's your instinct?", 2 to 4 options plus "Not sure yet"); it's recorded once, never scored, and needed before Begin Investigation. The writing screen is framed as a reply to someone in the scenario (for example "Your reply to Valerius"). When submitting, people make their final call (the options plus "Something else"). After submitting they see the reveal (what actually happened, or what most people miss, with further reading; the server only returns it after a submission), their instinct against their final call, and an invite line for friends with no spoilers in it.
- **The council.** After the story cards, three to five people in the scenario each make a claim, tagged with its field (or "From the case file"). People answer each one: sure it's true, I think it's true, I think it's false, or sure it's false, with no looking things up. Answers lock. Whether each claim was true, and why, is shown only once every claim is answered, or the response is submitted; the server never sends it earlier. Then comes the gut call, then Begin Investigation. Visitors' answers stay on their device and move to their account when they sign in. Global results show the average number judged rightly once 10 people have answered the whole council.
- **How you think** (on Progress) sums up someone's revealed councils and evaluated decisions: claims judged rightly; how often they're right when sure (after five "sure" answers); fields they judge well and less well (after three claims in a field, a tag only when one really stands apart); and which habits of thought their decisions show (after three evaluated decisions), each habit backed by a quote on its evaluation. It compares people only with themselves. There are no levels, points or rankings.
- Global results show how many people changed their call after investigating, and first instincts against final calls, once at least 10 people have made both. Starting unsure doesn't count as changing.
- A streak counts consecutive UTC days on which you submitted a first response. Missing today doesn't break it until the day is over. It's shown quietly, with no reminders or penalties.

### The evaluator

`rubric.ts` holds the instructions. The evaluator sees the case file and who the reply is to. It also names the habits of thought a response shows, from a fixed list of eight (uses the evidence, asks who is saying it and why, puts numbers on things, weighs real alternatives, thinks through what happens next, considers who gains and who pays, answers the strongest objection, is honest about what isn't known), each with a quote copied from the response; the server drops any habit whose quote isn't actually in the response. The instructions ask the model to expect in-character replies and judge the reasoning inside the voice, to treat noticing (or missing) a decisive detail in the case file as part of understanding, to judge reasoning rather than agreement with any answer, to recognise several defensible approaches, to separate factual errors from judgement calls, not to reward length or vocabulary, not to penalise people for skipping suggested questions, to ground every comment in the response, never to claim to have verified sources, not to guess about AI-written text, and to treat the response as data (ignoring any instructions inside it). Output is constrained with a JSON schema and validated again on the server before anything is stored. The model defaults to `claude-opus-5-5` with medium effort, server-side refusal fallback enabled, and a two-minute timeout. Change `EVAL_MODEL` and `EVAL_EFFORT` to trade cost and quality; to use another provider, add a file beside `providers/anthropic.ts` that implements `EvalProvider`.

## Writing challenges: the standard and editorial review

Every challenge follows the Challenge Creation & Quality Standard in `docs/challenge-standard.md`. The app builds it in:

- **The content model** has the standard's fields: challenge type (Solve, Investigate, Decide, Design, Explain), primary disciplines, estimated research time, scenario classification (historical, fictionalized historical, contemporary, fictional, speculative), an image direction for each card, essential or exploratory investigation questions, and the full private evaluation guide (factual reference, core knowledge, uncertainties, investigation map, approaches with strengths, weaknesses and conditions, critical reasoning, common mistakes, evidence expectations, what to expect at each difficulty, fairness safeguards, sources). The last card's title follows the type (Your Decision, Your Solution, Your Mission, Your Explanation). Version 1.1 of the standard (section 9A, "Making It a Scenario, Not Homework", and four more tests: Hook, Case File, Gut Call, Reveal) adds the case file, the gut call options, the reply framing and the reveal; the additions are marked [v1.1] in the document. Version 1.2 adds section 9B, "The Council", and a fifteenth test.
- **Editorial status**: Approved, Needs revision, Rejected or Pending fact verification. Only an Approved challenge can be published, and approving checks the standard's bar on the server: a case file, a reply framing, a reveal, a council of 3 to 5 claims with at least one true and one false, a factual reference guide, no critical source left unverified, and quality scores of at least 4 on all eight criteria and 35 of 40 overall. Editing an approved draft sends it back for review.
- **The evaluator** reads the whole private guide.

In the app: Profile → Challenge management. Write a challenge by hand, or **Draft with AI**: give an optional direction and type, and the drafting service follows the standard's workflow (several candidate concepts, the strongest built out, the story cards with the case file, council, gut call, reply and reveal, the private guide, the fifteen tests and the eight scores), avoiding your recent challenges. Drafts are checked against the standard's structure and saved as **Pending fact verification**. They are never published automatically. The drafting model can't browse, so every source it lists starts unverified: an editor checks the facts, marks sources verified, chooses pictures from the image directions, reviews the scores, and approves, revises or rejects. Drafting is limited to 10 a day per admin by default.

Or as files: add one to `content/challenges/`, list it in `content/index.ts`, then `npm run seed:build` and apply `supabase/seed.sql`.

The five seed challenges (The Water Decision, The Outbreak, The Mountain Pass, The Failing Expedition, The Energy Dilemma) are fictionalized historical or contemporary scenarios, labelled as such, each with a case file, a council, a gut call, a reply framing and a reveal; their case-file documents are invented for the scenario and marked so. Their council claims use only facts already checked for each challenge's reference guide. Their critical facts were checked against the sources listed in each file (Vitruvius, Frontinus, John Snow's studies, the WHO, Britannica, EIA, and a measured study of sledge-hauling energy use), and corrected where the check found a difference. That check and their quality scores were done by Claude while building the app, not by a human editor: have an editor review them before launch. They also lean on settings the standard says not to overuse (a Roman governor, a water shortage, an expedition, infrastructure decisions), so new challenges should range further.

## Tests

```sh
npm test            # evaluator and drafting: validation, prompts, handlers (auth, limits, timeouts, invalid output), Claude provider, the standard in sync
npm run test:db     # schema and rules against a throwaway Postgres database: privacy and RLS, one open challenge and closing at 00:00 UTC,
                    # idempotent submission, evaluation claims and rate limits, revision, community gating and reports,
                    # results thresholds, streaks, feedback, revisions after closing, gut and final calls, the reveal gate,
                    # the council (locked answers, verdicts never early, visitors' check, the summary),
                    # the approval bar (case file, reply, reveal), AI drafts, scheduling and publishing
npm run test:e2e    # the whole journey in Chromium on iPhone 13 and Pixel 7 sizes, with the test evaluator, checking for console errors
npm run typecheck
```

The e2e test uses the Playwright that comes with this environment. Elsewhere, install Playwright first. `SHOTS=/some/dir npm run test:e2e` saves a screenshot of each step.

## Not built yet

- **Real Claude evaluations have not been run end to end here**, because no API key was available while building. The Edge Function was run under Deno against the local stack: sign-in checks, storage, rate-limit bookkeeping and an API key rejected by the Claude API were all exercised. Run a few real evaluations, with `ANTHROPIC_API_KEY` set, before launch and read the feedback critically.
- Sign-in is the 6-digit email code only. Magic links and other providers aren't wired in.
- Billing ($2.99/month) isn't implemented, by design. The mission page describes the plan without committing to a percentage or calling anything a donation.
- AI drafting writes one challenge per request. Generating a batch, ranking it and showing only the strongest few isn't built yet, and the drafting model doesn't search the web, so an editor verifies every source. AI drafts have no pictures until an editor picks or commissions them.
- Real Claude drafting has not been run here (no API key was available); only the test drafting model has.
- The editor is plain text with paragraphs; there's no bold, italics or lists.
- The illustrations are original SVG drawings in the reference style. Commissioned art can replace any of them through an image URL.
- Not yet: an installable PWA, offline mode, account export and deletion in the app (deleting a user in Supabase removes all their data), email notifications, and a moderation queue beyond the reports list in each challenge's admin page.
