# Aim

Learn on YouTube on purpose. Say what you're here for and Aim keeps YouTube on it; follow a learning plan in short lessons beside the video (Watch, Read, Try, Explain, Show it); take on the Weekly Challenge; and take breaks you choose from a daily allowance. Everything you did is in your Library and learning record, as evidence, never a score.

Chrome extension, Manifest V3, no build step.

## Load it

`chrome://extensions` → Developer mode → **Load unpacked** → this folder. Without an account Aim needs no setup and talks to no server but YouTube; everything stays in your browser.

**Accounts, the AI features and Aim Plus** go through Aim's own server (a Supabase edge function, `supabase/functions/ai`). They're on because `config.js` names that server; with both of its values empty, Aim is Free only. Server setup: [supabase/README.md](supabase/README.md).

## The parent website (Aim Homeschool, parked)

**Parked in 0.77:** the extension no longer offers Homeschool (its Settings preview and "Connect to my family" are switched off in `options.html` and `options-plus.js`); the code, the website and the server's rules stay for later. `web/` is the parents' side of Aim Homeschool: plain HTML and JavaScript (no build), hosted anywhere, talking to the same Supabase project. Setup is in docs/SETUP.md Part 11; the design is docs/PARENT_WEBSITE.md.

| File | What it does |
|---|---|
| `web/index.html`, `web/app.css` | The page shell, navigation and look (colors and type from `shared/tokens.css`) |
| `web/config.js` | Where Aim's server is (same values as the extension's `config.js`) |
| `web/api.js` | Sign-in (emailed code or link) and calls to Aim's server |
| `web/ui.js` | Small helpers, the family's data, suggested channels per subject |
| `web/app.js` | Routing, Overview ("Needs your attention"), Settings, and the seven-step setup |
| `web/curriculum.js` | The big picture: the family's own curriculum organized, edited, warned about, approved |
| `web/week.js` | The weekly plan: proposed, edited or changed in plain words, gaps decided, approved as a week |
| `web/projects.js`, `web/progress.js` | Projects & Materials (four weeks ahead, one shopping list) and Progress (the four words, from evidence) |
| `web/shared/` | Copies of the extension's colors, fonts, mark, channel list and file reader. `node tools/build-web.mjs` refreshes them. |

On the server, `supabase/functions/ai/homeschool.ts` holds every rule (approval, gaps, pairing, what the student may see); migration `0005_homeschool.sql` the tables. In the extension, a student's browser connects in Settings ("A student? Connect to my family"), and `saveFamilyPlan` in `store.js` turns the approved day into Today.

## How it fits together

| File | Role |
|---|---|
| `manifest.json` | Extension manifest |
| `background.js` | Service worker. **The only writer of stored data**: the popup, settings page and YouTube tabs send it messages. |
| `store.js` | Purposes, breaks, limits, time tracking, settings, channels and migrations, loaded only by the service worker. Changes run one at a time through `serial()`. |
| `content/` | Everything on youtube.com, loaded in the order listed in `manifest.json`. The files share one scope in the extension's isolated world. |
| `content/early.js` | Runs at document_start: hides the homepage feed and holds videos until the rest of Aim has loaded, so nothing flashes. |
| `content/core.js` | Shared state, messaging to the background, the `el()` DOM helper, icons |
| `content/youtube.js` | **Every YouTube selector and page reader.** When YouTube changes its markup, fix it here (plus the feed rules in `content.css`). |
| `content/ui.js` | Menus, dialogs, notices, toasts |
| `content/gate.js` | Holds each new video and decides: plays on a break, is checked against a purpose, or shows the choice card on the player |
| `content/session.js` | The indicator and its menu, set / change purpose, time limit, Done and the reflection |
| `content/focus.js` | Fewer distractions when you're not on a break: page classes for the CSS, YouTube's autoplay switch, the feed note, the Shorts card |
| `content/search.js` | Search results: a search becomes the purpose, the word check on later searches, capturing results the purpose allows |
| `content/upnext.js` | "More from your search", folded into the panel beside the video, and what the watch page's sidebar holds |
| `content/home.js`, `channels.js` | Homepage card, hidden/warned channels |
| `content/librarian.js` | The librarian for signed-in accounts: requests vs plain searches, the results bar's note/choices/ask box, and the picks above YouTube's results |
| `content/plan.js` | Aim Homeschool (parked): the student's Today screen on YouTube's homepage, and the day's plan beside a lesson's video |
| `content/onboarding.js` | First-time help on YouTube: one-time tips (the homepage box, then the Aim button) and the Homeschool student's spotlight tour of Today |
| `content/pathways.js` | Pathways on YouTube: "Want more of this?", "Where could this take me?" and the occasional theme offer |
| `content/video.js` | "What this video covers" (Aim Plus), folded into the panel beside a video watched for a learning aim: the concepts it covers (from its title, description and chapters), chapter jumps, "See it in another context", and "Test me on this video" when it ends |
| `content/relax.js` | "Relax with a theme": a break with something you'd enjoy in mind (from a relax request to the librarian), with a slim bar on its results and "More on <theme>" beside each video |
| `content/filetext.js` | Reads a study guide file (.txt, .docx, .pdf) in the browser for a study session (Aim Plus) |
| `content/topics.js` | Explore: the subjects and their hand-picked channels (also loaded by Settings and the designer) |
| `content/learn.js` | Explore: about twelve picks worth learning from (your interests, or a bit of everything, plus four from subjects you haven't picked), from hand-picked channels' public feeds or pages, cached a day; Go deeper turns exploring into an aim |
| `content/shorts.js` | Shorts from your topics: the Quick review row, matched to what you've learned, and which Shorts may play |
| `content/channels.js` | Your channels on YouTube: Learn from (a "Your channel" badge; the librarian puts them first), For breaks (asks on an aim), Keep out (Hide or Ask first) |
| `content/subs.js` | Reads your subscriptions on youtube.com/feed/channels (scrolling for the rest) for the Your channels page |
| `content/notes.js` | Notes on an aim (Aim menu, or the notes icon in the results bar), saved as you type, with "Suggest questions" when signed in |
| `content/study.js` | Study sessions on YouTube (ones you already have, since 0.81): the topic header on results, the topic in focus inside the panel beside the video (its topics are the panel's steps); and the offer on a learning goal's results, which now makes a plan |
| `study.html/js` | A study session's overview and summary |
| `content/understanding.js` | Your understanding: a learning aim's map (parts and how far you've got), what's worth exploring next, Put it together (the finish line), and Put it into practice (the librarian's suggestion, Find a project video, I tried it) |
| `content/captions.js` | Aim Plus, preview: a video's captions, read in the browser only when the librarian needs them, and the excerpt sent with a conversation or What this video covers |
| `content/scene.js`, `content/scene.css` | YouTube's homepage as one full-screen scene (0.73; dawn, 0.74). Home, Break and Library along the top, you at the right (Aim's menu); Home (this week's challenge, a slim search, Continue); the panels; Break's lengths and Start Break. Pictures: `scenes/` |
| `content/paths.js` | Your paths in Continue Learning: each interest with its goal, the lesson you're on and progress, its week (0.80: how much time, which days, and today's piece), Add an interest, picking one up where you left off; and Make a learning plan (0.81), from your syllabus or study guide if you have one (`supabase/functions/ai/path.ts` drafts paths) |
| `path.html/js` | A path: the goal, progress, your week (the next steps laid on your days from today), the units in order with the current lessons and their steps by kind, steps outside Aim; without an id, every path |
| `content/guess-shared.js` | Guess first, explain after: which question to ask before a video, and what the one-minute close is about (pure functions, loaded by the background and on YouTube) |
| `content/weekly.js` | The Weekly Challenge (0.76): this week's story, the same for everyone. On Home, a button beside Learning plans (0.83: its picture, title or where you are, and a dot until you open it); its own page has the card (what to be familiar with, hints revealed one at a time, the impact, Accept Challenge), then chapter by chapter, save points between them, the narrator (signed in) and the debrief |
| `content/weekly-shared.js` | The Weekly Challenge's rules, pure functions shared by the player, the editor, the background and the server (`tools/bundle-ai.mjs` writes `supabase/functions/ai/weekly-rules.ts` from it): calculations, choices, budgets, endings, and checking a story |
| `weekly-editor.html/js` | The Weekly Challenge editor, for accounts in `AIM_EDITORS`: draft with Aim or start from the sample, edit every part, add its picture, check, playtest on YouTube, publish |
| `weekly-sample.json` | The first story, *A Resilient Water System*: nine chapters, six endings, six sources (its picture: `scenes/weekly/water-system.jpg`). Built in (0.82.1): everyone gets it until a story is published (the server's copy, `supabase/functions/ai/weekly-first.ts`, is generated from it), and a week with nothing published keeps the latest one. The editor's **Start from the sample story** loads it |
| `content/goal.js` | When a search becomes an aim: "Searching" vs "Your aim", Make it an aim (menu, results bar), and the gentle offer in the panel |
| `content/talk.js` | TeachBack on YouTube: one practice student asking one question at a time (Answer aloud, Type instead, "I don't know"), with feedback kept apart at the end; the question in the card after Done, the Explore invitation, "This connects to…", Talk it through in the menu, and the spaced review offer on the homepage |
| `content/main.js` | Timer ticks, sync with other tabs, navigation, startup. Loads last. |
| `content/content.css` | Styles for all of the above |
| `popup.html/js` | Toolbar popup |
| `record.html/js` | The learning record: totals, then each aim with its time and videos, and each lesson of a plan with its steps (done, skipped or not yet), how a Try went in your words, what you explained and the Final Challenge's outcome (0.87); printable as dark ink on white |
| `channels.html/js` | Your channels: subscriptions sorted into Not sorted, Learn from (with your own topics), For breaks and Keep out, by tap or drag, with suggestions |
| `targets.html/js` | The Library (0.85), one page: your learning (plans and aims together, as cards with their covers, progress and what's up next (0.86); a plan's lessons show inside the plan; All, In progress, Done; subject chips), then Saved (videos for later, references); one search for both |
| `aim.html/js` | One aim, opened like a book: the title, where you are (videos watched, ideas explained, things tried, kept apart), Learn / Explain / Apply with this aim's next step in each, then the chapters Learn, Understand (what it takes, Go deeper, what you've learned), Practice and Notes, with a ribbon of chapters beside the cover |
| `scenario.html/js` | Scenarios (Aim Plus): medical, aviation or another emergency, as it unfolds from your references, with a drawn monitor, instrument panel or situation board, citations that open the passage, and a debrief (what was happening, why, what counteracts it); doses not in your references are removed on the server (`supabase/functions/ai/scenario.ts`) |
| `deeper.js` | Go deeper (Aim Plus): a ladder of why, one level at a time, under a map part or a scenario debrief; kept with the aim (`supabase/functions/ai/deeper.ts`) |
| `references.html/js` | Your references: protocols and course texts (uploaded or pasted, read in the browser), with level and region, kept in passages for scenarios; search shows what a scenario would read |
| `content/steps.js` | A lesson's steps (0.79), each one way of learning: Watch, Read (a search of a trusted free source, never a link the AI wrote, plus matching passages of your own documents), Try (a small task, with a line on how it went), Explain (a short conversation on the step's question) and Show it (the Final Challenge); the card for the next one, in the panel |
| `content/aimpanel.js` | The one panel beside the video (0.78): where you are (a lesson's plan, unit and number, or a study session's topic) with its steps and the one you're on, then the one thing to do now (a guess before, one next action after, else the next step's video), Explain · Try it · Notes, and folded in What this video covers and More from your search; More opens Learn / Explain / Apply |
| `covers.js/css` | An aim's cover (0.84): a clean tile in its subject's color with the subject's emblem, a slim bar for how far along, and a check when done; the name sits beside it as text (subjects guessed in store.js, no AI) |
| `aim.css` | The shared look for all of Aim's own pages (see Design) |
| `tokens.css` | Aim's fonts and colors, from the mark (used by `aim.css` and the popup) |
| `fonts/` | Inter and Inter Display, Latin subsets (SIL Open Font License) |
| `design.js/css` (in Settings since 0.82; `design.html` sends old links there) | Design your YouTube: three stages (Home, Shorts, Watching) with a live preview drawn from your own topics' videos, click the preview to change that part, then a before-and-after and one Apply. The welcome offers it ("Or design it with a preview"), opening Settings there; options.html#home, #shorts or #watching opens a stage. |
| `options.html/js` | Settings: every setting in one place (0.82). The welcome asks; Settings holds Design your YouTube (with its preview), your interests and Explore's channels, your channels, time, the librarian and Aim Plus. **Your data** (0.88, `options.html#data`): download a backup (one JSON file of everything in `chrome.storage.local` but this browser's sync state and caches; `backupExport` in store.js), restore one (`backupImport`: only Aim's backups, never one from a newer schema; migrated after), or erase everything (`eraseAll`: a fresh start, the welcome again). Only Aim's own pages can ask for any of the three |
| `help.html/js` | Help (0.88): how Aim works in five steps, the keyboard shortcut as Chrome has it (Alt+Shift+A suggested in `manifest.json` → `commands`), your data, common questions, how to reach us (`config.js` → `AIM_ABOUT`: the website and a support email, filled in at launch; empty, it points to the store page's Support tab) and **What's new** (`#new`). In the You menu on Aim's pages and on YouTube, and the toolbar popup; after an update to a new release, the popup says so once (`whatsNew`) |
| `config.js`, `plus.js` | Aim Plus in the service worker: where the server is (empty = Free only), sign-in with an emailed code, calling Aim's AI endpoint. Only Aim's own pages can use it, never YouTube tabs. |
| `plus.html`, `plus-home.js` | The Aim Plus page: what each Plus feature does, with a button to use it once you have Plus; the welcome page after subscribing |
| `sync.js` | Aim Plus sync across devices, in the service worker: sends what changed in this browser, merges what changed in others (off until turned on in Settings) |
| `options-plus.js` | The Aim Plus section of Settings (hidden until `config.js` is filled in) |
| `signin.html/js` | Where the link in the sign-in email lands. It hands the session to the worker, which accepts it only for a sign-in this browser started. |
| `pathways.html/js` | Pathways (Aim Plus): themes from what you've explored, work connected to an interest, and a path's four steps (See it, Try it, Meet it, Prepare for it) with reflections |
| `pathways-ui.js` | "Want more of this?" and "Where could this take me?" for Aim's own pages (study sessions, Pathways) |
| `welcome.html/js` | Getting started, as one conversation: why you use YouTube, distractions, your subscriptions in groups, your first aims, an optional account (also the library's Personalize, `?again=1`) |
| `site/` | The public website people download Aim from: home page, privacy policy (from PRIVACY.md) and preview install guide. `node tools/build-site.mjs`; see site/README.md |
| `daily/` | **Aim Daily**, a separate, simpler extension and its website: one challenge a day in a valley that remembers. Shares no code with Aim, and isn't in Aim's package. See [daily/README.md](daily/README.md) |
| `nav.js` | The bar along the top of every Aim page (0.73): the mark, Home · Break · Library, and you (Settings, your paths, the learning record, Pathways); and the Library's tabs (Your library, Learning record) |
| `supabase/` | The Aim Plus server: database tables and the AI endpoint. Not part of the extension package. |
| `tests/` | Automated tests (see TESTING.md) |

## Product rules

**Wording:** the interface calls the active objective an **aim** (Set aim, Your aim, Change my aim, Done with this aim, Back to my aim), and keeps natural phrasing where it reads better ("What brings you here?" on a paused video). Code and stored data still say `purpose`; that's deliberate, to avoid a data migration for a wording change.

Aim doesn't block or alter YouTube's ads, and stays compatible with ad blockers people install separately.

- **Two states, nothing in between.** A **purpose** (why you're on YouTube right now) or a **break** (free browsing). With neither, Aim asks before a video plays: set a purpose, or take a break (15 / 30 / 60 min, or just this video).
- **Your search becomes your purpose.** Later searches that share a meaningful word with it continue silently; others ask once, "Is this part of your purpose?". Changing purpose is deliberate and keeps your searches, videos and time limit.
- **On purpose, you watch what your searches found:** their results, playlists among them, and the video you set the purpose from. Anything else shows "Not part of your purpose": go back, search, change purpose or take a break. The sidebar holds one panel of Aim's: where you are, the next step, and **More from your search** folded in, instead of YouTube's recommendations. No AI is involved.
- **Picking up where you left off.** An aim is active, set aside, or completed. **Change my aim** and **Set aside for later** keep the old aim, with its searches, the videos they found and where you were in the last video. On YouTube's homepage, **Continue** opens the aim you're on and your learning plans; set-aside and finished aims are in the Library. **Resume** returns to the last video at the moment you left it, or else the last search, and never starts anything else (no AI). Completed aims can be started again. More searches on the same aim never create new aims.
- **The librarian** (signed-in accounts): Aim's search box takes requests as well as searches. A plain search ("sourdough starter") goes straight to YouTube. A request or goal ("I need to replace the alternator on my 2014 Tacoma") goes to the librarian, which writes better YouTube searches, adds a one- or two-sentence note, and at most one question shown as choices; on the results page it groups the best of YouTube's results with a reason for each. It never answers questions itself or blocks videos, and if it can't help, the search goes to YouTube as typed. Its memory of an aim stays in the browser. Signed out, Aim uses no AI.
- **Talking it through** (signed-in accounts; free ones once a day): the librarian is also a curious friend. When you finish an aim, the card after Done asks one specific question about the session ("You watched two takes on why the Republic fell. If you had to bet on one cause, which would it be?"), never "what did you learn?". It knows the aim, searches, video titles and time, and notes (with Aim Plus and captions turned on, also excerpts of what was said), so it asks for your take, not a quiz on details. Explore gets one question and a closing remark; Focus up to three. With Aim Plus it also invites a conversation after a long stretch of exploring (paced, and backing off after Maybe later), remembers what you explained (in the browser; Settings lists and forgets it), says when a later video connects to it, and in a study session its read of each topic becomes the topic's check. The rules live in `supabase/functions/ai/talk.ts`.
- **Study sessions** (Aim Plus): on a learning goal, the librarian offers "Organize a study session". Aim breaks the aim into a few topics in order (following a pasted study guide if there is one), the librarian picks videos for each from YouTube's results, the watch page's sidebar shows the plan (brief, videos, Check yourself, Next topic), and **Check yourself** talks each topic through on YouTube (TeachBack, `content/talk.js`), its result kept as the topic's check. A summary page shows what was watched, checked and worth reviewing. The plan lives with the aim in the browser.
- **Purposes have no time limit** unless you set one. **Done** ends a purpose and asks once whether you found what you needed.
- **Breaks** share a **daily leisure allowance** (default 1 hour), a hard stop. A purpose waits during a break and resumes after it.
- **Optional daily YouTube limit**, also a hard stop until midnight.
- **When time runs out mid-video**, that video may finish within the grace period (default 15 min, adjustable 0 to 30).
- Time counts while a video plays or while you're looking at YouTube. Several open tabs never count the same moment twice.
- **Fewer distractions whenever you're not on a break:** Shorts, recommendations and end screens, the subscriptions and trending feeds are hidden, and YouTube's autoplay is switched off (and back on during breaks). Each can be turned off under Advanced.
- **Channels** (optional): Hide removes a channel from feeds, results and the sidebar. Warn asks before you watch it outside a purpose.

## Design

YouTube helps you find something to watch. Aim helps you find what you need. Aim should feel like it belongs inside YouTube, with calm, polished moments of decision:

- **Colors on YouTube:** on the homepage scene, Aim's own dawn palette (navy glass, cream and copper; `content/scene.css`), whatever YouTube's theme. Elsewhere on YouTube (the results bar, the aim panel, dialogs), YouTube's own theme variables (`--yt-spec-*`, `content/content.css`), so Aim's cards follow its light and dark themes, with Aim's accents on top.
- **Homepage:** one full-screen scene (mountains at dawn), with Home, Break and Library along the top and you at the right. Home (0.83) asks what you're here for, with the search under it and two ways in: Continue (your aim, today's piece of a plan, or your learning plans) and the Weekly Challenge, which opens its own page (`content/weekly.js`); Break is its lengths, Explore and Saved for later. Only videos you chose for an aim, never suggestions, and nothing plays on hover.
- **Results:** a compact one-row aim indicator above YouTube's results: the aim, a small Change action, a done check, and (signed in) a librarian icon. The librarian stays folded away unless it has something new to say about this search. Time left shows only when you set a limit. The videos stay the main event.
- **Popup:** about the current aim: Resume, Take a Break, Done, with Change my aim, Set aside and All aims as small links. It shows time so far, or time left only when you set a limit. Activity is folded under "Your activity"; Daily limits and Settings are secondary.
- **Shapes:** 16px-radius dialogs and cards with a centered brand line and a close button when dismissible, full-width buttons for the main decision, segmented choices (Take a Break) and a green check for Done with this aim.
- **Placement:** the Aim button sits beside YouTube's search box on wide windows (1200px+) and beside the Create button otherwise.
- **Behavior:** Escape or a click outside closes menus and dialogs, except prompts that are holding a video for your decision.
- **Aim's own pages** (Settings, the Library, aims, study sessions, Pathways, the welcome tour, sign-in) all use `aim.css`, and its fonts and colors come from `tokens.css` (the popup uses `tokens.css` too). The look matches the homepage: the cabin scene behind, navy glass, cream and copper, bold sans headings. Type is Inter, with Inter Display for titles, headings and the name, and the Newsreader serif only for Aim's voice and the questions it asks you (the welcome, TeachBack, Guess first) (0.87); `fonts/` holds Latin subsets (SIL Open Font License, `fonts/OFL.txt`), and `InterDisplay-Bold` is web-accessible so YouTube pages can use it for headlines. Every page has the same header (mark, "Aim", the page's name, and the four places from `nav.js`). A page adds only what's truly its own in a small `<style>`. Since 0.73 the end of `aim.css` overrides those colors for Aim's pages (dawn, 0.74): always navy glass, cream and copper, with bold sans headings, over `scenes/library.jpg`, and the bar from `nav.js` (the mark, Home · Break · Library, and you); `tokens.css` itself is unchanged, so the website and the parent site keep their look.
- **Never** use YouTube's logo, icons, artwork or code. Aim's name and mark appear on every card, so nothing reads as YouTube's own feature.

## Rebranding

The name is Aim. It lives in one place, so it's easy to change if it ever has to:

- **Name and descriptions:** `name`, `description` and `action.default_title` in `manifest.json`. The YouTube pages, popup and settings page all read the name from there.
- **The mark:** a rounded triangle pointing forward, a road curving up through it beside a ribbon, and a coral arrowhead where the road leads out ("Learn forward"). Forest green (#193d31, or light on dark backgrounds) and coral (#ff5446); never red and never on a red tile, so it isn't mistaken for YouTube's play button. The approved artwork is `docs/brand/aim-mark-approved.webp`; `tools/trace-mark.py` traces it into `icons/mark-traced.svg` (needs `pip install potracer pillow numpy`), and `tools/build-mark.mjs` builds everything from that trace without changing its shape: `icons/mark.svg`, `icons/16|32|48|128.png` (dark mark, for light toolbars), `icons/light/` (light mark, for dark toolbars), `icons/wordmark.png` and `wordmark-light.png` ("Aim" then the mark, for the store and website), and `ICON.logo` in `content/core.js`, the mark on YouTube. To change the mark, trace new artwork and run both (see the comments at their tops).
- `PRIVACY.md` and `STORE_LISTING.md` mention the name in text.

## Stored data

`manifest.json` has a `"key"` so Aim's development ID stays `fdebaflkeabmcggljcjmchnepgddbplp` wherever it's loaded from; Supabase's sign-in redirect depends on it. Remove it from the copy you upload to the Chrome Web Store.

Everything lives in `chrome.storage.local` (with Aim Plus sync on, a copy of aims, learning plans, saved videos, settings and channel rules is also on Aim's server; see `sync.js`), except the Aim Plus sign-in session, which `plus.js` keeps in the service worker's IndexedDB so YouTube tabs can't read it. `schemaVersion` records the data format. When it changes, bump `SCHEMA_VERSION` in `store.js`, add a step to `migrateStorage()`, and add a test to `tests/store.test.js`.

## Testing

See [TESTING.md](TESTING.md).

## Privacy and release

- [PRIVACY.md](PRIVACY.md) and [TERMS.md](TERMS.md): the privacy policy and terms of service, published on the website as `privacy.html` and `terms.html`.
- [STORE_LISTING.md](STORE_LISTING.md): the Chrome Web Store listing, ready to paste, its privacy answers, and the launch steps only the owner can do.
- `site/`: the public website (home, privacy, terms, the preview install guide, and the goodbye page Chrome opens when Aim is removed). [site/README.md](site/README.md).
- `node tools/screenshots.mjs`: the store screenshots and promo tiles, into `site/assets/shots/`.
- `node tools/build-release.mjs`: checks the package, runs every suite, and writes `dist/aim-<version>.zip` to upload (no development key, tests or server code).
- `node tools/server-page.mjs "what changed"`: after a server change (and `node tools/bundle-ai.mjs`), writes `dist/server-page.html`, the whole `ai` function behind one Copy button, for pasting into Supabase's editor.
- [docs/ROADMAP.md](docs/ROADMAP.md): status, the Aim Plus plan and the decisions behind it. [docs/HOMESCHOOL.md](docs/HOMESCHOOL.md): the future homeschool product (not in scope yet).
