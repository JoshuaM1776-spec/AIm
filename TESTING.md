# Aim — testing

Run all three before and after every phase. A change is safe to keep when everything that passed before still passes.

## Automated

```sh
node tests/store.test.js      # data layer: migrations, timer, write queue, settings (no dependencies)
node tests/filetext.test.mjs  # study guide files: .docx and PDFs from Chrome, LibreOffice, ReportLab (no dependencies)
node tests/browser.test.js    # loads the extension in Chromium on a fake youtube.com (needs Playwright)
node --experimental-strip-types tests/ai.test.mjs     # Aim Plus AI endpoint logic (no dependencies)
node --experimental-strip-types tests/plus.test.mjs   # Aim Plus sign-in in Chromium against a local stand-in server (needs Playwright)
node tests/a11y.test.mjs      # accessibility: axe-core's WCAG 2.1 AA rules on Aim's pages and what Aim adds to YouTube, plus keyboard focus in menus and dialogs (needs Playwright and axe-core: npm i -g playwright axe-core)
node tests/site.test.mjs      # the website: links, the privacy and terms pages current, nothing loaded from elsewhere, phone layout
node --experimental-strip-types tests/web.test.mjs   # the parent website (Homeschool, parked)
```

`node tools/build-release.mjs` runs all of them (`--quick`: the ones without a browser, plus the website), after checking the package, and only then writes the store zip.

The database tests need a throwaway Postgres; see [supabase/README.md](supabase/README.md#tests).

The browser test checks Aim's own wiring: the top-bar button, prompts, pause and resume, time-up, channel hiding, popup, settings and extension reload. It uses a stand-in page, so it can't tell you whether YouTube changed its page structure. That's what the manual checklist below is for.

## Real-YouTube check (automated)

`tools/real-youtube-check.mjs` loads Aim on the real youtube.com and checks what breaks when YouTube changes its pages: the home card replacing the feed, results (links, titles, channels, lengths), the watch page (video id, title, channel, sidebar, Up next), every selector in `content/youtube.js` on its page, Explore under Break, and every channel in its list (found, with videos, and its Shorts list). Ads are left out of the results it counts, as Aim leaves them out. A page this network can't reach is tried once more, then skipped and named in the report, rather than ending the run. It writes `report.json` and screenshots.

```sh
PLAYWRIGHT=… CHROMIUM_PATH=… node tools/real-youtube-check.mjs ./real-youtube-report
```

Last full run: December 28, 2026 (1.0), all 81 checks passing, every one of the 36 channels found. That run found the panel beside the video drawn twice when Up next came straight from your own search (fixed in 1.0; the browser suite now checks there is one). Earlier, October 19, 2026: the fixes in 0.45.1 (channel pages when YouTube's feeds fail, lengths from the title's spoken label, three corrected handles). Swiping to another Short can't be tried from a cloud server, where YouTube won't play video; check it by hand.

From a cloud session, the environment must allow `*.youtube.com`, `*.ytimg.com`, `*.googlevideo.com`, `*.ggpht.com`, `*.gstatic.com`, `*.googleapis.com` and `accounts.google.com`. YouTube may challenge cloud servers ("confirm you're not a bot") and refuse playback there; the page-structure checks still mean something, but the manual checklist on a real computer is the final word.

## Manual checklist (real YouTube)

### Setup

1. `chrome://extensions` → Developer mode on → **Load unpacked** → choose this folder.
2. Open the service worker console (the "service worker" link on the extension card) and keep it open to catch errors.
3. Nothing to configure: Aim needs no account or key.
4. Start from a clean profile, or clear data: service worker console → `chrome.storage.local.clear()`, then reload the extension.

### 1. Install, upgrade and settings

- [ ] **Opening a video in a new tab plays normally** (no "An error occurred. Please try again later"), with and without an aim. A video Aim holds starts for a split second, then pauses under the card.

- [ ] **Fresh install** (remove Aim first, then load it): the welcome tour opens in a new tab. Welcome and how it works on one screen → Let's go → Make it yours: four switches, already on, each saved right away, with **Customize with a preview** for the full designer → Want help finding the right video? (only when accounts are available) → You're all set → Open YouTube. Back, Skip and the arrow keys work; light and dark both look right.
- [ ] First YouTube visit: a tip points at the box ("Start here", 1 of 2), then at the Aim button. Neither comes back after a reload. The first search on an aim gets one tip about the results bar.
- [ ] **Updating** an existing Aim (reload over an older version): no welcome tab and no tips.
- [ ] Settings → "Show the welcome tour again" opens it and brings the tips back.
- [ ] Extension loads with no errors on the card.
- [ ] Service worker console: `chrome.storage.local.get("schemaVersion")` returns `{ schemaVersion: 5 }`.
- [ ] **Upgrade from 0.9** (same folder, then reload):
  - a running Focus session becomes your aim, without its timer;
  - an Explore session becomes a break;
  - history, saved videos and channels are kept.
- [ ] Popup shows the current aim or break, Saved for later, Today (on your aim / breaks / all YouTube) and Recent.
- [ ] Settings shows only "Replace the homepage feed" and "Daily leisure time", plus a collapsed **Advanced** section. Every change saves instantly. There's no API key or AI setting anywhere.
- [ ] **Upgrade from 0.11:** a stored API key is deleted, and a running aim keeps working (search again to fill its list).
- [ ] No mentions of Focus/Explore modes, pausing a session, strictness or the daily reminder anywhere.

### 2. Homepage and design

- [ ] youtube.com shows "What brings you here?" with YouTube's own search-box style, and "Just browsing? Take a break" with 15m / 30m / 1h and the leisure time left.
- [ ] Hard-refresh the homepage a few times: the feed never flashes before the card appears.
- [ ] With "Replace the homepage feed" off, the feed appears normally on refresh, right away in an open tab too.
- [ ] The indicator (mark + "Set aim") sits just right of YouTube's search box on a wide window, and next to Create below 1200px. Below about 860px it shows only the mark.
- [ ] YouTube's theme (Settings → Appearance) restyles everything Aim shows. No accent colors.
- [ ] Escape and clicking outside close Aim's menu and dialogs. The card on the video player stays until you choose.

### 3. Two states: an aim or a break

- [ ] With neither, open a video from a pasted link. It stays paused and a card **on the player** (not over the whole page) asks "What brings you here?", with an aim field and Just this video / 15m / 30m / 1h.
- [ ] **Just this video** plays it. The indicator shows "Break · 1 video". When the video ends, or you open another one, the break is over and the card returns.
- [ ] **15m** starts a break: the homepage feed comes back and videos play freely. The indicator counts down.
- [ ] Typing an aim on the card plays the video under that aim.

### 4. Purpose

- [ ] Search with no aim: your search becomes the aim, with no time limit. The results bar is one compact row: Aim, a small **Change** link and a check (Done with this aim). No time left unless you set a limit.
- [ ] Click a result: it plays. The sidebar shows Aim's one panel; **More from your search** (folded into it) lists the other results (thumbnails, titles, channels) instead of YouTube's recommendations.
- [ ] Scroll the results further, then open one from far down: it plays too (results are captured as they load).
- [ ] A playlist in the results: its videos play.
- [ ] Open a video your searches didn't find (a link in a description, a channel page, a pasted URL): "Part of your aim?" on the player: **Back to my aim**, **Yes, it's part of it** (plays it and keeps it with the aim; strict mode asks why first), Change my aim. A search box, Save for later and break options sit under **More options**. A video from a channel you've already watched for this aim, or whose title shares a word with it, plays without asking (not in strict mode).
- [ ] **Change my aim** from that card: the new aim includes the video, which then plays.
- [ ] A related search ("sourdough starter" → "starter feeding schedule") continues silently.
- [ ] An unrelated one ("gaming laptop deals") hides its results behind "Is … part of your aim?". **Yes** shows them and they become watchable. **Change my aim** or a break also work.
- [ ] **Set aim** from the indicator on a video page: that video plays. From the homepage, with no search yet: any video asks you to search first.
- [ ] The indicator menu shows Your aim, "No time limit · Set one", what's hidden, Take a break, Done with this aim, Change my aim, Save, Hide or warn.

### 5. Breaks during an aim

- [ ] Menu → Take a break → 15m. The indicator shows "Break", the menu says "Your aim is waiting".
- [ ] **Back to my aim** ends the break; the indicator shows the aim again.
- [ ] Let a break run out while **no** video plays: the aim resumes and a toast says the break is over.
- [ ] Let a break run out **while a video plays**: a notice says "Your break is over. Finish this video…". When the video ends (or after the grace period, 15 min by default), the video is paused and checked against your aim.
- [ ] To skip waiting, run this in the service worker console during a break:
      `chrome.storage.local.get("brk").then(({brk}) => chrome.storage.local.set({brk: {...brk, usedSec: brk.durationMin * 60 - 5}}))`

### 6. Limits

- [ ] **Daily leisure time** (Settings, default 1 hour): breaks are capped to what's left. When it's used up, the break chips are disabled with "Today's leisure time is used up". It resets at midnight.
- [ ] **Purpose time limit**: menu → Set one → 15m. When it runs out, a card on the player says "Time's up" with Done with this aim / Add 15 minutes / a break.
- [ ] **Daily YouTube limit** (Advanced): when reached, every video shows "That's today's YouTube time" and the homepage says so too. Nothing extends it until midnight.
- [ ] **Finish the current video** (Advanced): set "Stop right away" and let a break run out mid-video. The video pauses immediately.

### 7. Distractions (whenever you're not on a break)

- [ ] With an aim, or before choosing: no Shorts shelves on the homepage feed (during a break you'll see them), search results or channel pages, and no Shorts link in the left menu or mini menu.
- [ ] On a watch page: no recommendations in the sidebar or below the video on narrow windows, and no end-screen cards or suggestions when the video ends.
- [ ] YouTube's autoplay switch (in the player controls) is off. Take a break: it turns back on, and the sidebar and Shorts return. End the break: off again.
- [ ] If autoplay was already off before Aim, it stays off during breaks.
- [ ] A Short opened from a link during an aim shows "Shorts are hidden while you're on your aim" on the player.
- [ ] Subscriptions and Trending show "Feeds are hidden…" with break options instead of the feed.
- [ ] The indicator menu says what's hidden, and **Adjust** opens Settings → Advanced → Distractions. Each switch there takes effect in open tabs right away.
- [ ] Hard-refresh a search results page: Shorts never flash before disappearing.
- [ ] Playlists in the sidebar (opened from a playlist) and live chat still show during an aim.

### 8. Done with this aim

- [ ] Menu → **Done with this aim** (or the results bar, homepage, time-up card or popup) ends it in one tap and lands on the homepage.
- [ ] A light card follows at the top of the homepage card (a notice elsewhere, so it never covers anything): "Done · N min on …", the videos, a quiet **Found what you needed? Yes · Partly · No** (answering says thanks in place), **Test my understanding** (Plus, learning aims) and **Not done? Pick it back up**.
- [ ] Homepage with no aims: "What brings you here?", one rounded field ("Tell me what you're looking for…") with a small arrow inside, three example requests, and no big Search YouTube button. Enter and the arrow both work.
- [ ] Popup with an aim: Resume (red), Take a Break, Done, then small Change my aim · Set aside · All aims links. It shows "N min so far" (time left only with a limit). **Resume** on a YouTube tab goes to the last video at the moment you left; on another site it opens a new tab instead. "Your activity" is folded.
- [ ] Results after a plain search, signed in: the librarian is folded behind the speech-bubble icon; clicking it opens the ask box. After a request it opens by itself.
- [ ] More from your search shows each video's length on its thumbnail, and no untitled "Video" entries (sponsored results are skipped).
- [ ] Recent in the popup (under Your activity) shows the aim (with its pivots), minutes, number of videos and your answer.

### 9. Step D details

- [ ] Homepage card: the line under "What brings you here?" reads "Whether you're preparing for an exam…", and the example chips (Study for my biology exam, Learn cabinetmaking…) fill the search box when tapped.
- [ ] Break chips everywhere include **Custom**: it becomes a minutes box with Start break.
- [ ] During a timed break the indicator counts down by the second ("Break 14:59 left") with an × that ends the break.
- [ ] When a break runs out with nothing playing: a "Break time is up" card offers Back to my aim (or Set aim) and Extend break (15 min) while leisure time is left.
- [ ] Change my aim and Set aim list your recent aims; tapping one fills the box.
- [ ] Popup: current aim with a time ring (when there's a limit), Take a break / Change my aim / Done with this aim working inline; This week (7 bars: on your aim dark, breaks light) with totals and how many purposes found what you needed.
- [ ] The mark has a red bullseye (no play triangle) everywhere: toolbar (light and dark), YouTube, popup, settings.

### 10. Timer accuracy

- [ ] **Two YouTube windows side by side**, both visible, for 2 minutes. Today's time grows by about 2 minutes, not 4.
- [ ] **A video in a background tab** keeps counting while it plays.
- [ ] Miniplayer: start a video, open the miniplayer, browse. Time keeps counting.

### 11. Channels

- [ ] On a video: menu → Hide or warn about this channel → **Hide channel**. The toast confirms and the video keeps playing.
- [ ] That channel's videos disappear from the homepage feed (during a break), search results and the sidebar.
- [ ] Opening one of its videos directly shows "You chose to hide …" on the player, with Go back / Continue.
- [ ] **Warn me** on another channel: its videos ask before playing unless you have an aim.
- [ ] Settings → Advanced lists both. Switching Hide/Warn or removing takes effect immediately.

### 12. Aim Plus (only with a Supabase project; see supabase/README.md)

- [ ] With `config.js` empty: Settings has no Aim Plus section, and the service worker's Network panel shows no requests to Supabase.
- [ ] With `config.js` filled in: Settings → Aim Plus → enter your email → **Send code**. The email arrives with a 6-digit code (check the template shows `{{ .Token }}`).
- [ ] A wrong code says "That code didn't work". The right code signs in and shows "Plan: Aim Free".
- [ ] Set the plan to plus in SQL, reload Settings: "AI use, last 24 hours" appears. **Check connection** says "Connected" and a row appears in `ai_usage`.
- [ ] Close Chrome and reopen it after more than an hour: Settings still shows you signed in (the session refreshes).
- [ ] **Sign out** returns to the email form. Signing in again works.
- [ ] YouTube behaves exactly as without an account.

### 13. Picking up where you left off

- [ ] Set an aim, watch part of a video, then **Change my aim** (menu or a "Not on your aim" card). The homepage shows the new one as **Your aim** with **Continue**, and the old one under **Recent aims** with "Last active today" and **Resume**. No example chips.
- [ ] **Resume** the old one: the video opens at about the moment you left it, and plays (it's part of that aim). The other aim is now under Recent aims.
- [ ] An aim with searches but no video resumes on its last search's results.
- [ ] Menu → **Set aside for later**: back on the homepage, no current aim, both under Recent aims (at most two show).
- [ ] **View all aims** (homepage, or the popup's All aims link) opens a page with Current, Set aside (Resume, Remove) and Completed (Start again). **Start again** opens the last video watched for it.
- [ ] Searching related things ("spark plugs", "ignition coils" for "repair my engine") stays one aim; nothing new appears under Recent aims.
- [ ] Resuming never opens TeachBack or anything AI.
- [ ] Popup: the Current card has "Set aside for later".

### 14. The librarian (signed in to an Aim account, free or Plus)

- [ ] Signed out: the homepage says "Your search becomes your aim", and nothing calls Aim's server (service worker Network panel).
- [ ] Signed in: the homepage says "Tell Aim what you want to accomplish. It'll help you find it."
- [ ] A plain search ("sourdough starter") goes straight to YouTube, as before.
- [ ] A request ("I need to replace the alternator on my 2014 Tacoma") shows "Aim is looking…", then opens YouTube results for a better search. The results bar shows the aim in your words with the librarian open: a short note, and maybe one question as choices ("2.7L / 4.0L V6") and "Also try" searches.
- [ ] Within a few seconds, "Aim's picks from these results" appears above YouTube's results: up to 3 groups, each video with a reason. YouTube's results are still below. Reloading shows the same picks immediately.
- [ ] Tapping a choice refines: new searches, same aim. "Find something that explains that last part more clearly" after watching a video understands what "that last part" was.
- [ ] A request for something unrelated starts a new aim and sets the old one aside.
- [ ] The librarian never writes instructions or long answers, only short notes and searches. Check a medical or repair question.
- [ ] Free accounts: after about 40 requests in a day, requests fall back to plain YouTube searches with a note.
- [ ] Studying ("I have a biology exam Friday on cellular respiration") on Plus shows "Studying this? Test my understanding".

### 15. Your data (signed in)

- [ ] Settings → Aim Plus → **Download my data** saves `aim-data-YYYY-MM-DD.json` with your account, AI use, TeachBack sessions and progress, and a `browser` section with your aims, history and settings. No sign-in tokens anywhere in it.
- [ ] **Delete account…** asks you to type DELETE; the button stays disabled until you do. After deleting: Settings shows the sign-in form, and in Supabase the user, profile, learners, assessments, turns, progress and AI usage rows are all gone.
- [ ] Signing in again with the same email starts a fresh, empty account.

### 16. Study sessions (Aim Plus; since 0.81, ones you already have)

- [ ] Since 0.81 a learning request offers **Make a plan for this** instead (§73). A study session you already have keeps working as below.
- [ ] A session's results for topic 1 are headed "Topic 1 of N", with its brief. Aim's picks appear; the top ones become the topic's videos.
- [ ] Open one: the sidebar shows the study plan instead of Up next, with Check yourself, Next topic and the topic list. After it plays a little, the topic counts it as watched.
- [ ] Check yourself opens TeachBack with the topic and its brief filled in. After the results, the topic shows Checked or Review.
- [ ] Next topic goes to the next topic's results; the last topic offers See summary.
- [ ] The summary page (also "Overview" in the sidebar) shows each topic's videos (✓ watched), its check, Review links for weak spots, and Worth reviewing. End study session keeps the summary; the sidebar returns to Up next.
- [ ] Set the aim aside and resume it: the study session comes back where it was.

### 17. TeachBack (Aim Plus account on the plus plan)

- [ ] Settings → Aim Plus → **Test my understanding** opens TeachBack in a new tab. On YouTube, **Done with this aim?** shows "Learned something? Test my understanding" (Plus only; not when signed out or on Free).
- [ ] Start with a topic (and optionally notes): Milo asks a first, basic question within a few seconds.
- [ ] Answer well: a follow-up goes deeper. Answer vaguely: the next question comes from a different angle, without giving the answer away.
- [ ] **Give me a hint** shows one sentence and counts down (two per question). **Skip** moves on.
- [ ] After every objective is covered (or **End session**), results show each part as Demonstrated, Developing, Needs review or Not assessed, with your own words quoted, "With hints" where you used them, and Review on YouTube links.
- [ ] Reload the TeachBack tab mid-session: the same question comes back. Reload on results: results come back.
- [ ] In Supabase, `assessments`, `assessment_turns` and `progress_events` have rows for the session; `ai_usage` has one row per AI call.

### 18. Aim Homeschool preview (Settings → Advanced → Preview a student's Today screen)

- [ ] The first time Today shows, a spotlight tour runs: 5 stops, Back, Skip tour, "Let's start". It doesn't return; "Take the tour" on Today replays it.
- [ ] YouTube's homepage shows Today instead of the usual card: Aim mark with "Homeschool", "Good morning/afternoon/evening, Alex!", Ask Aim, Today's Plan (date, about 2h, 0 of 6 done), Current Unit, Up next this week, My Dashboard. YouTube's own search box and left menu are unchanged.
- [ ] Only the next item is highlighted, with the one blue button. The project shows "Do this together".
- [ ] Start on a video lesson opens YouTube results for it; the results bar says "Today's plan". Watch a video: beside it, the plan replaces Up next (this lesson, Mark done, Next, Back to Today).
- [ ] Back on Today, that lesson shows the video's thumbnail and **Continue**, which returns to where you left off. Playing it to about 90% (or Mark done) makes it quiet: a green check, "Done", "Watch again".
- [ ] View guide on the project: materials, steps, the "do it together" note, Mark done. The circles on the left also mark items done or not done.
- [ ] TeachBack's Start opens TeachBack on the topic (needs Aim Plus); finishing it marks the item done.
- [ ] With everything done: "You're done for today.", Go deeper searches and break choices, and the last lesson is no longer the aim.
- [ ] Dark theme and a narrow window (the side column moves below). "Turn off" brings back "What brings you here?". Reset sample plan (Settings) starts the day over.

### 19. Pathways (Aim Plus; signed in for "Where could this take me?")

- [ ] After a TeachBack check and a study session's summary: "Want more of this?" (Yes / Maybe / Not really) and "Where could this take me?". The latter unfolds four fields, each with a short problem; Hint and Answer stay hidden until clicked.
- [ ] On YouTube: "Where could this take me?" in a study topic's panel and on Today's lessons opens a dialog with the same.
- [ ] Settings → Pathways (or the link at the end of "Where could this take me?"): off at first, explains what it uses, asks where you are. Turn it on.
- [ ] Type an interest → careers (or kinds of work, for middle school) → Explore this path: hero, Overview with four step cards (Try it marked most important), Quick facts with an O*NET link instead of pay figures, "You might enjoy this if…", Related paths, and "Real people. Real stories." YouTube searches. No Prepare step for middle school.
- [ ] Try it: a brief with a client, constraints, deliverable, materials, steps, a professional's rubric, and "Do this together" when it needs a parent. I did it → three reflection questions; "Not for me" ends the path and shows under "What you've found out".
- [ ] After a few "Yes"/"Maybe" answers: a theme appears on the Pathways page, and once on YouTube's homepage (or Today) as "You've been exploring … Want to see …?". Not now and Don't suggest this both stop it showing.
- [ ] Turn off Pathways and delete its data: everything goes, including the answers.

### 20. What this video covers (Aim Plus, a learning aim)

- [ ] Watch a video with chapters for a learning aim (or a study session or Today lesson): **What this video covers** is folded at the bottom of the panel beside it; opened, it says it's from the title, description and chapters, and lists the concepts. Chapter times jump the video; "likely" marks concepts not named on the page.
- [ ] Open a concept: a one-line summary and "See it in another context" searches, which open in a new tab.
- [ ] A regulated subject (a private pilot oral exam video) names its references (the FAA's Airman Certification Standards, the Pilot's Handbook of Aeronautical Knowledge) and says Aim doesn't replace a certified instructor.
- [ ] Nothing appears for music or entertainment, or without a learning aim.
- [ ] When the video ends: "Finished. Test yourself on this video?" → TeachBack on the video, with its concepts as the notes. In a study session the result goes back to the topic.
- [ ] Reloading the video doesn't ask the AI again.

### 21. Relax with a theme, and notes (signed in)

- [ ] With an aim, type "I just want to enjoy some engineering videos" on the homepage: a 30-minute break starts (the Aim button reads "Relax: …"), the aim waits, and the results have a slim "Relaxing" bar with the librarian's note and other searches. No study offers, no picks to work through, no What this video covers.
- [ ] A vague request ("engineering videos") leans toward recent aims, and the note says so.
- [ ] Beside a video: "More on <theme>" from the theme's searches, above YouTube's own suggestions (which show, as on any break). It counts against leisure time; Add 15 minutes works.
- [ ] During any break, the Aim menu lists set-aside aims as "Resume: …".
- [ ] Aim menu → Add notes: type, close, reopen: the notes are there. Suggest questions adds a few, never answers. The results bar's notes icon gets a dot.
- [ ] Notes stay with the aim through Set aside, Resume, Done with this aim and Start again, and show on the aims page.

### 22. YouTube's own AI

- [ ] What this video covers → open a concept → **Ask YouTube about this**: the question is copied. With YouTube's Ask button under the video, it's outlined for a few seconds; without it, the search bar is, and the question names the video. Paste it in: YouTube answers.
- [ ] On an aim, use Ask in the search bar. Videos in its answer play without "Is this part of your aim?", and show up in More from your search. If Ask YouTube opens a page of its own, a video picked there plays too. Note the page's address and what Aim did, for selectors.
- [ ] A video from the homepage feed, a channel page or the sidebar still asks first.

### 23. Sync and reload

- [ ] Done with this aim from the popup while a YouTube tab is on a video: that tab shows the "What brings you here?" card on the player within a few seconds.
- [ ] Two YouTube tabs: starting a break or setting an aim in one updates the other's indicator, and a card waiting on the other tab's player clears if the new state allows its video.
- [ ] Reload the extension from `chrome://extensions` with a YouTube tab open. Aim's indicator disappears from that tab, videos play normally, and the tab console shows no repeating errors. Refreshing the tab brings Aim back.

### 24. Picking up an aim, with its videos (0.36)
- [ ] Watch two or three videos for an aim, then go to YouTube's home page. Under **Pick up where you left off**, the current aim shows its last video: thumbnail, title, channel, "Stopped at m:ss", and a coral line on the thumbnail showing how far you got. Clicking it continues at that moment.
- [ ] **See more (N)** opens a row of small thumbnails of the aim's other videos, newest first; clicking one plays it from where you stopped, still on the aim. **See less** folds the row away.
- [ ] Only videos you watched for that aim appear, never YouTube's suggestions; nothing plays or previews on hover.
- [ ] An aim with no videos yet (only searches) keeps the plain text card.
- [ ] Each Recent aim shows a small thumbnail of its last video; clicking it resumes that aim.
- [ ] All aims: each aim with videos shows its last video's thumbnail (click to continue) and **See more videos (N)**.
- [ ] Light and dark themes.

### 25. Saved for later, Still looking?, Got my answer, your channels (0.37)
- [ ] Save a video for later (Aim menu → Save this video for later). YouTube's home page shows **Saved for later** with its thumbnail; hovering shows ×, which removes it.
- [ ] Clicking a saved video plays it as a one-video break (your aim's time doesn't count it). Watching it to the end removes it from the list.
- [ ] With something saved, start a 15-minute break: a notice offers your saved videos.
- [ ] With an aim, search three different ways without watching anything for more than a minute and a half: one quiet line under the results bar says **Still looking?** Signed in, **Tell Aim what you need** opens the librarian with the box focused; signed out, it gives a tip. The × puts it away.
- [ ] Ask the librarian a quick question ("how do I reset my router?"): the aim's done button says **Got my answer** (home card, results bar, Aim menu) and ends it in one tap, with no questions.
- [ ] While watching, Aim menu → **Prefer, warn about or hide this channel** → Prefer. Its videos show a **Your channel** badge in search results; it never warns or blocks. Signed in, the librarian's picks put a fitting video from it first. Settings → Advanced → **Your channels** lists it with Prefer / Warn / Hide / Remove.

### 26. Your path, strict mode (0.38)
- [ ] All aims: an aim with two or more searches shows **Your path: first → second → third**.
- [ ] Settings → Advanced → **Strict mode** on. "Add 15 minutes" (Time's up), "Continue" past a warned channel, and "Yes, it's part of it" for an unrelated search each ask why first; Continue stays disabled until you write a short sentence; "Never mind" changes nothing.
- [ ] The popup → Your activity → **Reasons you gave** lists them, newest first, with the aim. Strict mode off: no questions.

### 27. Put it to work, and a syllabus file (0.39, Plus)
- [ ] In a study session, check a topic, then open the summary: **Put it to work** offers **Suggest a project**. It suggests one small project with steps, a time estimate and what finishing it shows, aimed at what your check said to practice; regulated subjects get a safety note.
- [ ] **I did it** asks what you made or found out and keeps it with the session; **Suggest another** gives something different.
- [ ] Make a plan for this → **Upload a file**: a .docx, a .pdf exported from Word or Google Docs, and a .txt each fill the syllabus box with their text, to check before Make my plan. A scanned PDF says to paste the text instead. Over 6,000 characters, it says only the start fits.

### 28. Today, for a study session (0.40, Plus)
- [ ] With a study session going, YouTube's home page shows **Today · <session>** in the current aim's card: how many topics are checked, **Next up** with Start (goes to that topic's search).
- [ ] A day after a check that found gaps, that topic shows as **Review today**, and Review searches for what needs practice.
- [ ] With every topic checked: **Put it to work** (or See summary once you've done it).

### 29. Learning record (0.41)
- [ ] Popup → **Learning record** (also linked from All aims and a study session's summary) opens one page: totals (aims completed, time on aims, study topics checked, ideas demonstrated, projects done), then each aim you worked on, newest first.
- [ ] A finished aim that had a study session still shows its topics, what each check showed, and the Put it to work project with your note.
- [ ] **Study sessions** and **Completed** filter the list; **Print or save as PDF** prints just the record (no buttons).

### 30. Learn something (0.42; replaced by Explore in 0.50, see 39)
- [ ] With no topics chosen and no aim, YouTube's home page has one quiet line, **Learn something new? Choose topics** (opens Settings → Your YouTube → Home); its × hides it for good.
- [ ] Pick Math and Engineering: the home page shows **Learn something**, six new videos (three by two) from those channels, newest first, at most two per channel, no Shorts, each labeled with its channel and topic. The first visit takes a few seconds while feeds load; after that it's instant for a day.
- [ ] **Check every curated channel loads** (Settings lists them, each linked): a channel that never shows up has a wrong handle in content/topics.js.
- [ ] Clicking one starts the aim "Exploring: <title>"; the watch page's sidebar says **More from your topics** with the rest of the row.
- [ ] Videos you've watched aren't offered again; **Take out** a channel in Settings and its videos disappear; channels you marked Prefer join the row.
- [ ] With an aim going, the row isn't shown. Light and dark themes.

### 31. Plus page and subscribing (0.43–0.44, Plus)
- [ ] With a Plus server configured, the popup shows **Aim Plus**; it opens the Plus page. With none configured, the link isn't there.
- [ ] Signed out or on Free, the page lists the seven Plus features with no action buttons, and offers **Sign in to get started** or **Upgrade to Plus** (or "Subscriptions open soon" when billing isn't set up).
- [ ] **Upgrade to Plus** opens Stripe Checkout (test mode: card 4242 4242 4242 4242). After paying, the Plus page opens once with **Welcome to Aim Plus**, and each feature now has its button and a live line (your current study session, record totals).
- [ ] Settings → Aim Plus shows when it renews and **Manage subscription** (Stripe's portal). Cancelling there shows "Ends on …"; at the end, the plan goes back to Free.
- [ ] Deleting the account cancels the subscription in Stripe.

### 32. Sync across devices (0.45, Plus)
- [ ] Settings → Aim Plus shows **Sync across devices**, off. Turning it on says **Synced** and **Last synced just now**.
- [ ] In a second Chrome profile, sign in to the same account and turn sync on: Aims set aside appear under Set aside (one in progress elsewhere says so), finished ones and their study sessions appear on the aims page and in the learning record, and Saved for later, settings and channel rules match.
- [ ] Finish an aim in one profile, then **Sync now** in the other: it's finished there too. Remove a saved video: it's gone in both. Time per day stays separate.
- [ ] **Remove synced copy from Aim's server** turns sync off and keeps everything in this browser. Signing out turns sync off.

### 33. Shorts from your topics (0.45)
- [ ] Settings → Learn something → **Shorts from your topics** on (with a topic chosen): YouTube's home page shows **Quick review**, five Shorts from your topics' channels, upright thumbnails, no "#shorts" in titles.
- [ ] After a study session on a topic (or an aim), a Short about it comes first, labeled **Reviews: <topic>**.
- [ ] Clicking one starts the aim "Quick review: …" and the Short plays, with a bar: **Quick review · 1 of 5** and **Next**. The last one says **Done reviewing**, which finishes the aim.
- [ ] Swiping to a Short YouTube picked: it waits behind **Only Shorts from your topics**, with **Next review**.
- [ ] Turn the setting off: every Short waits again, and Quick review is gone.

### 34. Your channels (0.46)
- [ ] Settings → Your channels → **Sort your channels** opens the page: four columns, Not sorted, Learn from, For breaks, Keep out.
- [ ] **Get my subscriptions from YouTube** (signed in to YouTube) opens your subscriptions page; Aim scrolls through it and says how many it found. Back on the page, they're all under Not sorted. Signed out, it says to sign in.
- [ ] Channels Learn something already lists are suggested under their topic; one you watched for two aims is suggested too. **Accept suggestions** sorts them.
- [ ] Tap **Learn / Break / Out** on a card, or drag it to a column. Add a topic of your own (Woodworking) and drag a channel into it. × unsorts. Find a channel filters.
- [ ] Learn something on YouTube's home page now includes Learn from channels, labeled with your topic.
- [ ] On an aim, opening a video from a For breaks channel asks first, with **Just this video** as a break; on a break it just plays.
- [ ] Keep out → Hide removes its videos from the homepage, results and sidebar; Ask first asks before watching without an aim.
- [ ] Aim's menu while watching → **Sort this channel** offers Learn from, For breaks, Hide and **All your channels**.

### 35. Aim Homeschool: the parent website and the student's Chrome (0.47, pilot)
- [ ] On the website, sign in (code or link). A new family starts setup; stop halfway and Overview says **Finish setting up**.
- [ ] Setup: a student with a level per subject; "The whole plan" isn't offered; a curriculum file (.pdf, .docx or .txt) is read in the browser and can't be added without ticking the confirmation.
- [ ] **Organize my curriculum**: only what's in the file appears; lines Aim inferred say "check this". Move a unit above one it builds on: a warning, nothing blocked. Approve.
- [ ] **Propose this week**: lessons by school day with objectives and why; a TeachBack check; a project with materials and safety. Subjects without a preferred channel are one decision each; the week can't be approved until each is decided.
- [ ] Edit, move, remove, pick a video by link, "Find another", and ask for a change in plain words. Approve the week. Edit it again: "Changed since you approved it"; the student still sees the approved version; **Undo my changes** works.
- [ ] Projects & Materials: the next four weeks; tick what you own; Copy what's needed; Print; Materials ready, Completed.
- [ ] Student's Chrome: Aim's Settings → **A student? Connect to my family** → the code from the website. YouTube's homepage shows Today with that day's approved lessons. Mark one done: the parent's Overview counts it. A TeachBack from Today shows on Progress as Demonstrated, Developing or Needs review, with its evidence.
- [ ] Settings → Disconnect the browser: on its next refresh, the student's Chrome is back to plain Aim.

### 36. Design your YouTube (0.48)
- [ ] The welcome tour's Make it yours screen offers **Customize with a preview** (Design your YouTube); it opens at Step 1 of 3 with a preview of YouTube's homepage.
- [ ] Every choice changes the preview at once. Home: **A clean page with my aim** (no videos), **Videos from channels I choose** (topic picks appear under it; real thumbnails once they've loaded on YouTube), **The regular YouTube feed**. Shorts: **Hide**, **Only from selected channels** (asks for channels if none), **Show all**. Watching: the watch page, with More from your search or recommendations, and autoplay. (Time limits aren't a stage for now; they're in More settings.)
- [ ] After applying **A clean page**, YouTube's homepage shows only What brings you here?, even with topics picked.
- [ ] **Before** shows YouTube as it was. Nothing changes on YouTube until **Apply to YouTube** on the before-and-after; then YouTube matches the design.
- [ ] Settings → **Your YouTube** (0.82: Design your YouTube is part of Settings) opens a stage directly from options.html#home, #shorts or #watching. Clicking a part of the preview opens its stage. A change shows **Changes not applied yet**, with Undo.
- [ ] A student's browser connected to a family shows the design but can't change it.

### 48. References and Ways to practice (0.58)
- [ ] Library → **References** (also Settings → Your references). Add a PDF, Word or text protocol: "Read …: about Nk characters", the name filled from the file. Pick EMT, add a region, **Add to references**: it's listed with its passages and level.
- [ ] Paste text instead of a file: same result. Under 200 characters: "That document has too little text to use…".
- [ ] **See what Aim reads**: "epinephrine anaphylaxis" shows the protocol's passages on it, each with a citation like [R1.4] and its heading. A scanned PDF reads as little or no text (paste instead).
- [ ] Change a document's level from its list; Remove asks first, then it's gone.
- [ ] An aim's page has **Ways to practice**: Talk it through, Put it into practice, and Put it together (with a map) or Check yourself (study sessions); one marked **Best for this aim** (ready to put it together → that; a practice not tried → that; otherwise Talk it through). A health or EMS aim ("EMT medications") adds **Scenario**, pointing to your references.
- [ ] A "how does X work" learn aim's parts follow what's happening → why → what counteracts it; the librarian's questions follow that order and never quiz doses.

### 49. Scenarios (0.59, Aim Plus)
- [ ] An EMS or medication aim's page: **Ways to practice** marks **Scenario** best. **Run a scenario** opens the setup with the aim's name, your references' level, and your references ticked. With no references, it says doses are left out.
- [ ] **Start the call**: a title without the diagnosis, a dispatch, the scene, and the monitor (ECG and pleth traces moving at the heart rate, numbers; "--" for anything not yet assessed). The safety line is always visible.
- [ ] Say what you do: the scene responds, vitals change (changed numbers blink), and protocol citations like R1.4 open the passage underneath. **I'm stuck** asks one guiding question without the answer. Something outside your level is handled as it would be on scene.
- [ ] No dose appears that isn't written in your references (try a protocol without doses: "the dose in your protocol" instead). The debrief says how many were left out.
- [ ] Handoff or **End and debrief**: What was happening, Why, What counteracts it, What you did well, To work on. Reload mid-call: it's still there. The aim's page lists the scenario under What you've learned.
- [ ] Without Plus: the page explains scenarios are part of Aim Plus.

### 50. Scenarios for more fields, and Go deeper (0.60, Aim Plus)
- [ ] Scenario shows under Ways to practice only where it fits: an EMS or medication aim (medical), a flying aim like "engine failure procedures" (aviation), an emergency or incident aim like "swiftwater rescue" or "respond to a ransomware incident" (general). Not for history, math or the arts.
- [ ] Aviation: the setup offers pilot levels and Aircraft; the safety line says it isn't flight instruction. The panel shows airspeed, altitude, vertical speed and heading dials, engine gauges and a warning light. Call ATC: Aim answers as ATC. A procedure speed or limit that isn't in your POH reads "the number in your POH"; current indications (altitude, winds) stay.
- [ ] Other fields: a situation board (how it's going, elapsed time, the state of things now).
- [ ] **Go deeper** on a part of an aim's map, and under a scenario's debrief: each level says what's happening, why, and what counteracts it there, marked **From your references** (cited) or **General background**. The next button names the next question. At the useful floor for your level it says so, with **Go past the floor anyway**. The part shows "N levels deep" afterwards.
- [ ] **Explain it yourself** on a map part opens the librarian on YouTube asking the next why about exactly that part, one level at a time. No dose or procedure number appears in a chain. Without Plus: "Going deeper is part of Aim Plus."

### 51. Playback and reliability (0.60.1)
- [ ] From the homepage or a search, open a video for your aim (or during a break) without refreshing: it plays. Hover a result first so its preview plays, then open a different one: the one you opened plays.
- [ ] Open a Short after watching a normal video: the Short's card (or the Short) shows on the Short, not hidden.
- [ ] Reload Aim at chrome://extensions with a YouTube tab open, then click a video in that tab: it plays (the old copy of Aim stays out of the way).
- [ ] A video with a translated title (YouTube in another language) starts as quickly as any other.
- [ ] Pause a video yourself, go to the homepage and come back with Back: it stays paused.
- [ ] With an aim, search for something unrelated: its results aren't added to the aim before you answer "Is it part of your aim?".
- [ ] Finish an aim, then run the same search again: it becomes a new aim.
- [ ] With Aim Plus signed in for more than an hour: Plus features and sync keep working without opening Settings.
- [ ] A study page's note box keeps the cursor while a video plays in another tab.

### 52. One menu, two places (0.60.2)
- [ ] Click Aim's pill on YouTube and Aim's icon in Chrome's toolbar with the same aim going: both show Focus / Explore, the aim with its book and Change, Done and Set aside (the popup has Resume and Done), the session tools and the session bar, in the same words. On YouTube, "This video" adds Save for later and Sort this channel.
- [ ] On a break, and with no aim, the YouTube menu matches the popup's card. The menu never runs off the edge of the window.

### 53. Change my aim: switch or start new (0.60.3)
- [ ] With set-aside aims, Change (on YouTube's menu or the popup) offers **Switch to one you have** (each with its book and when it was set aside), **Start a new aim**, and **Open my library**.
- [ ] Switching picks the other aim up where you left off and sets this one aside; nothing is lost. From "Follow this instead", the new-aim box comes first, filled in.

### 54. One look across Aim's pages (0.61)
- [ ] Every page title (Library, an aim, Settings, References, Scenario, TeachBack, Study, Pathways, Design, Learning record, Your channels, Aim Plus, Welcome) is in the same serif; labels and controls stay in the sans.
- [ ] Coral is only the way back to your aim (Resume, Continue on YouTube, Back to my aim); every other main button is green (Start the call, Start this aim, Upgrade to Plus, End break).
- [ ] File pickers and drop-downs look like Aim's own controls. Cards side by side line up.
- [ ] TeachBack, Study and Pathways without Plus or a session: an icon, what the page does, why it's empty, and a next step.
- [ ] Aim Plus's features have drawn icons, like the rest of Aim.

### 55. The inside of a book (0.62)
- [ ] An aim's page reads like an open book: the cover and a ribbon of chapters (Overview, Learn, Understand, Practice, Notes, with counts) on the left; one paper page with a fine brass rule on the right. The ribbon follows as you scroll.
- [ ] Under the title, three separate counts: videos watched (and minutes), ideas explained in your own words, things you tried (practice and scenarios). Watching never counts as understanding.
- [ ] Learn, Explain and Apply each show this aim's real next step (the next part to explore, talking it through or putting it together, the practice or a scenario), with one marked "Next for this aim".
- [ ] Chapters are divided by a rule with a small brass mark, not boxes. Notes are lined like paper. Dark mode reads well.
- [ ] A finished aim's cover has a small check in its corner, in the Library and on its page.

### 56. The aim panel on YouTube (0.63)
- [ ] Watching a video for an aim: the top of YouTube's sidebar shows Aim's panel: your aim with how far you've got (parts explained, or study topics checked; otherwise how many videos you've watched, never a progress bar for watching), then Learn, Explain and Apply, one marked Next, then Notes, Library and Save. More from your search is folded in at the bottom (0.78: one panel, see §70).
- [ ] Learn goes to the next part to explore (a search), or to the next step. Explain opens the librarian (or Put it together when you're ready; signed out: sign in). Apply opens the practice, or a scenario for medical, flight and emergency aims.
- [ ] When the video ends, a line says now is when explaining sticks, and Explain is marked Next. The arrow at the top opens the aim's page; Change changes the aim.
- [ ] Not shown on a break, or for a Homeschool student's plan.

### 57. The learning loop (0.64, docs/SPEC.md)
- [ ] The panel on a video is quiet: "You're learning" and the aim, one **Up next** video with why it was chosen ("Next part of your aim: …", "Builds on …", "Addresses what you couldn't yet explain: …") and where it came from (YouTube's top result for a search, or the librarian's pick with Plus), **Play next**, then Explain · Try it · Notes. No progress bar. More (the arrow) shows Learn / Explain / Apply, explored / explained / applied counts, Library, Save, a break, Change aim.
- [ ] Nothing good found: "Nothing convincing came up for …" with Search it yourself, never a weak pick.
- [ ] When a video ends: "Video complete" with one action chosen by context (Explain what you learned; Keep learning on the first video of a big topic or when exploring; Try it when there's a practice; Got my answer for a quick answer; Explain it now after a gap's video), the rest as small links, and Done for now.
- [ ] In a conversation, say "I don't know": it's treated as useful. Something you couldn't explain becomes a gap: the panel's Up next looks for a video on exactly that; after watching a minute of it, Explain says "Follow up", and the next conversation opens on that gap. The aim's page lists gaps under Explain → Still to explain.
- [ ] A quick answer ("how do I reset my router") stays off the library's shelf, under Quick answers, with Keep in library.
- [ ] The aim's page chapters read Learn, Explain, Apply, Notes; its counts read explored, explained, applied.

### 58. Personalize your YouTube (0.65)
- [ ] The welcome tour's last screen offers **Personalize your YouTube**; the library's header links Personalize and Your subscriptions. Every step can be skipped ("Skip for now" goes to YouTube).
- [ ] Step 1: pick reasons (learning skills, exploring, solving problems, study, unwinding); several at once.
- [ ] Step 2 without subscriptions: **Read my subscriptions** opens YouTube's channel list, reads it, and the page refreshes with them. With them: groups suggested at once in your browser (Aviation, Woodworking, History… and Unwinding for breaks), as cards with a name you can edit, a count, Learning or For breaks, and Keep. Open a card: tick channels in or out (a channel can be in two groups) and set each one Preferred, Normal or Exclude from learning. **+ New group**. Signed in: **Suggest better groups** (sends only channel names to Aim's AI) replaces them with the AI's groups and suggests first aims.
- [ ] Step 3: two or three specific aims (the AI's, or yours), one marked Start with this. **Create aims**: they're aims in the Library (kept), the chosen one is current; the aim you had waits on the shelf. "Your library is ready" offers Start on YouTube.
- [ ] Afterwards: preferred channels lead the librarian's picks and the panel's Up next ("From …, one of your preferred channels"); excluded ones are never suggested; on search results with picks from your channels, filter **All worthwhile sources / My preferred channels / Other perspectives**. Your YouTube subscriptions themselves never change.

### 59. TeachBack with one student, spaced review, four places (0.66)
Needs a signed-in account and the server redeployed.
- [ ] Talk it through (any way in): the panel is one practice student with an engraved medallion and a role, the same one for an aim each time (Reese · The Skeptic, Mara · The Curious One, Theo · The Beginner). The question is the large text; "Question 1 of 3" above it (or "One question"). Earlier turns fold into "Earlier in this conversation".
- [ ] **Answer aloud** leads (Chrome asks once for the microphone on YouTube); your words fill the box as you speak, then **Send**. **Type instead** shows the box. **I don't know** sends that as your answer and the student explains the idea and moves on.
- [ ] The Skeptic pushes on reasons ("how do you know?"), the Curious One asks what-ifs, the Beginner asks for it simply and sometimes repeats it back slightly wrong.
- [ ] At the end: the student's closing remark, then what the conversation showed, kept apart: **Explained convincingly**, **Still uncertain**, **Possible misconceptions**, **To revisit** (each with **Study this gap**, which searches for it). No score anywhere.
- [ ] Spaced review: about a week after you explained something (a part of an aim's map, or, with Plus, something the librarian remembered), YouTube's homepage shows once: "Last week you explained … Could you still explain it?" with **Try it · 1 minute**, **Not now**, **Don't ask about this**. At most one offer a day.
- [ ] Try it: one question about that idea, a short closing remark, and "Still there" (next check in about three weeks), "Partly there" (about a week) or "Worth another look" (a few days). Free accounts get two reviews a day. Settings → The librarian → **Spaced review** turns it off.
- [ ] Every Aim page has the same four places in its header: **YouTube, Library, Pathways, Settings**, the one you're in highlighted. The Library has two tabs: **Your aims** and **Learning record**. Pages inside the Library (an aim, References, Personalize, Your subscriptions, TeachBack, study sessions, scenarios) show Library. On a phone-width window the places wrap under the name.

### 60. An aim is a goal (0.67)
The librarian part needs the server redeployed.
- [ ] Search YouTube for a bare topic ("roman empire", "tacoma alternator"): it works as before (Aim keeps you on it), but it's called a search: "Searching: roman empire" on the pill, "Searching" in the menu and popup, "Searching for" in the panel. It does **not** appear on the library's shelf; it's under **Searches and quick answers** below it.
- [ ] Say a goal on the homepage ("I want to learn automotive maintenance", "Fix my truck's AC", "Study for my biology exam", "Learn to sharpen my chisels"): it's an aim from the start, a book on the shelf. Signed in, the librarian names learning and projects as goals ("Understand why the Western Roman Empire fell"); a single question ("why is the sky blue?") or a bare topic stays a search.
- [ ] Watch three videos on a search, or come back to it another day: the panel asks "Make it an aim?" with a goal to edit ("Understand roman empire", "Learn to cut dovetails"). **Make it an aim** puts it on the shelf under that name; **Not now** waits two days; **Just searching** doesn't ask again for that search. Typing in the box survives the panel redrawing.
- [ ] Any time: the menu's "Working toward something? Make it an aim", **Make it an aim** next to the search on results pages, the library's Searches list, or the aim page's "This is a search, not an aim yet".
- [ ] An aim's page has "Not really a goal? Move it to Searches"; it moves to Searches.
- [ ] Aims from before 0.67 stay on the shelf if they were learning or a project, or have real work behind them (three videos, 20 minutes, a map, notes, practice); bare searches with little behind them move to Searches. Nothing is deleted.

### 61. Getting started is one conversation (0.68)
- [ ] Install Aim: the welcome page is a conversation. Aim's lines on the left (serif), yours on the right. It asks one thing at a time, and answers what you said before the next question. No step counter; **Skip** (top right) ends it with what's next and Open YouTube.
- [ ] Why you use YouTube: chips (pick several, then That's it) or your own words ("to relax at night" counts as unwinding). Aim's reply fits the answer ("Good mix…").
- [ ] Distractions: Sounds good / Let me choose (the four switches and a daily limit, saved as you change them, and Design it with a preview) / Leave YouTube as it is (all four off).
- [ ] Your subscriptions: "Want me to look at the channels you already follow?" Sure opens YouTube's channel list in a tab; when it's read, the conversation carries on by itself. Then the groups as tappable chips (tap to leave one out), Looks good / Suggest better groups (signed in) / Skip this. Saved as before (preferred sources, Unwinding for breaks).
- [ ] What you're working toward: type it. A goal ("I want to learn to sharpen my chisels") is named cleanly ("Learn to sharpen my chisels"); a topic ("airplane stalls") gets a suggested goal ("Understand airplane stalls"). Make it an aim / Change the wording / Never mind; up to three; the first is where you start. "Nothing specific yet" is fine.
- [ ] Without an account (where accounts exist): one optional offer of a free account. Then the wrap-up: the Aim button, the pin, Open YouTube, See my library.
- [ ] The library's **Personalize** opens the same conversation without the welcome and the distraction question.

### 62. Challenges (0.70, docs/SPEC.md Phase 1)
Needs a signed-in account and the server redeployed.
- [ ] YouTube's homepage, below "What brings you here?": "Curious, with some time?" with 15 / 30 / 60 min and **Find a challenge**. Type a subject ("aviation", "Polish", "woodworking"), pick a time, Find: three challenges, each with its kind (Understand, Build & do, Investigate), time, level, why it's interesting, and for hands-on ones what it needs. Typing a specific need and pressing the arrow still searches as before.
- [ ] Different ones (new ones, not repeats), Write my own (type your own challenge in the box, then Write my own again: it comes back tidied, with a success condition), Close.
- [ ] Open one: "You'll have done it when…" (the success condition), a short plan with rough times, materials and a safety note where relevant. **Begin challenge**: it's your aim (a book in the library), its plan steps are the map, and YouTube searches the first step.
- [ ] While watching: the panel says "Your challenge", More has **Final challenge** with the success condition; once the plan's steps are explained, the end of a video offers "Attempt the challenge".
- [ ] The Final Challenge asks for exactly the success condition. A good answer: **Challenge complete**, what you demonstrated, the evidence (your answer) kept with the aim, **Find the next challenge** and **Call it done**. A partial one: "Partly there" with what's missing and **Try again**. A thin one: "Not enough to tell yet". No scores or badges anywhere.
- [ ] Challenges are written for you each time (nothing is from a fixed list): new to a subject, they're intro; after a couple of completed challenges or several parts explained in it, intermediate. **Easier** / **Harder** under the cards ask again a level down or up. A new subject starts from its own level.
- [ ] Free accounts: six challenge suggestions a day. Signed out: "Sign in for challenges".
- [ ] Try the three test challenges from the spec: an aviation explanation, a Polish introduction, a woodworking task. Do they feel different, or like one template?

### 63. Guess first, explain after (0.71)
Needs a signed-in account and the server redeployed (questions come with new maps and challenges; older aims have none).
- [ ] Start a challenge or a learning aim, then open a video for it: the panel shows **Before you watch** with a question to guess at ("What do you think a wing does to the air around it?"), and the video waits. **Save my guess** (it's fine to be wrong) or **Skip**; the video then plays. A skipped question isn't asked again for a few hours.
- [ ] When the video ends: "Before it, you guessed: … Now explain it, in a minute." **Explain it in a minute**: one question that brings your guess back, a short reply with one gap, and **Next time**: an open question you can't answer yet.
- [ ] Back on the homepage, the open question waits under your aim ("Left open last time"). The next video for that aim asks it first, as the question to guess at.
- [ ] Pressing Done with a guess not yet explained ends with the same one-minute close.
- [ ] Settings → The librarian → **Guess before I watch** turns the questions off. Free accounts: four one-minute closes a day.

### 64. Interests, goals and paths (0.72)
Needs a signed-in account and the server redeployed to draft paths.
- [ ] Install Aim: the conversation asks what you're curious about (chips or your own words), then the goal behind it, with an example that fits ("Earn a private pilot's license"); "Just curious" points to Explore instead. Add as many as you like, then That's it.
- [ ] Signed in: Aim lays out the first path right there: the units in order, any steps outside Aim (an FAA medical), who to confirm requirements with, and your first lesson. **Start my first lesson** goes straight to it. Signed out: it says the path comes once you sign in.
- [ ] YouTube's homepage: **Focus · Break · Library** at the top (Break opens its lengths on the card; Library opens the library), "What brings you here?", then **Start a challenge** and **Explore**. The aim you're on shows under Continue; set-aside aims are in the Library.
- [ ] **Start a challenge**: a small window, not over the page, with each interest, its goal, a progress bar and "x% of the path · n lessons to: <unit>" (or the next step outside Aim), and **+** to add one (interest and goal; its path is drafted at once).
- [ ] Pick an interest: it starts the next lesson, in order (a challenge: guess first, watch, explain, then the lesson's final challenge), or continues the one in progress. After a lesson's Challenge complete, **Next lesson** goes on. When the detailed lessons run out, Aim writes the next five from what you showed and what's still a gap.
- [ ] **See the path** (or Library → Your paths): the goal, progress, the units in order with the lessons of the current one, steps outside Aim with Done boxes, and Remove this interest.

### 65. The reading room (0.73)
- [ ] YouTube's homepage is one full-screen scene (a library hall): Aim at the left, **Home · Break · Library** in the middle, and you (a person in a circle) at the right. YouTube's own bar and sidebar are under it; nothing behind scrolls.
- [ ] Continue Learning opens a panel: the aim you're on first (its last video, its name, where it stands, play; under it the study session, the map, what to try, its videos, Done and Set aside), then your paths (a picture, the interest and its goal, "Lesson n · …", a progress bar with its percent, what's left to the next checkpoint, See the path, play), and Add an interest. × closes it.
- [ ] Break (garden scene): "Take a Break", the lengths in one glass bar, then **Explore & Learn** (picks from channels that teach well, as cards) and Saved for later.
- [ ] Library opens Aim's Library in the same tab: "Library" between gold rules, the search, your subjects as picture tiles with how many aims each (a tile shows only that subject's books), then the shelf. Home and Break there go back to YouTube's homepage.
- [ ] You (on YouTube's homepage) opens Aim's menu (Set aim, Take a Break, Focus or Explore) with your account, Settings, Learning plans, Learning record, Pathways, Subscriptions and History under it.
- [ ] Every Aim page has the same bar and the dark library look, whatever Chrome's theme; Settings and the rest are under you.

### 66. Dawn (0.74)
- [ ] YouTube's homepage: mountains at dawn, navy glass, bold sans titles (Home's card is the Weekly Challenge since 0.76).
- [ ] Break: a lake at dawn. **5 Minutes · 15 Minutes · 30 Minutes** as cards (15 picked to start; longer than today's leisure left can't be picked), then **Start Break**, a Custom length, and further down "Or explore something new" and Saved for later. Breaks everywhere offer 5, 15 and 30 minutes.
- [ ] Library (0.74.1): a lantern-lit cabin, "Library", "Your personal collection of ideas, lessons, and challenges.", the search (it searches whichever part is open), then **My Library** (the shelf, with All/In progress/Completed), **Learning Plans** (your paths, each with its lesson and percent, opening its whole plan) and **Collections** (your topics as picture tiles, a tile showing that subject's books in My Library; your videos saved for later, watching one a one-video break, with × to remove; and your references). Your aims and Learning record tabs are at the bottom.
- [ ] Aim's other pages and the toolbar popup: the same navy and copper colors and bold headings; covers are clean tiles in the subject's color (0.84).
- [ ] The pictures are sharp all the way across (0.74.2): mountains behind Home, the lake behind Break, the cabin behind the Library and Aim's other pages.

### 68. The Weekly Challenge (0.76)
Needs the server redeployed and `0007_weekly.sql` run (it makes the `weekly_challenges` table and the public `weekly` picture bucket). Editors are the accounts in `AIM_EDITORS` (the old name, `AIM_DAILY_EDITORS`, still works).
- [ ] YouTube's homepage (0.83): **What are you here for?**, the search, and under it **Learning plans** (or Continue, or Today) beside **Weekly Challenge**: a round crop of its picture, the title (or "Chapter 3 of 8", or "See how it ended"), and a dot until you've opened this week's. It opens the challenge's own page: the picture, **Weekly Challenge · 35–45 min**, the title, the premise, the facts, **Accept Challenge**, then "Be familiar with" with its hints, and The Impact. ✕ goes back to Home.
- [ ] Nothing published this week (0.82.1): the latest story published before it stays; nothing published ever, or the server not reached: Aim's first story, *A Resilient Water System*, built in, with its picture. The box is never empty. Publish one mid-week and it replaces the stand-in within the hour. The editor's page says which everyone sees this week. (0.82.2) With the server down, refusing, or slow, the first story shows at once all the same.
- [ ] **Hints** (0.82.4), under **What you'll need**: each topic is a row with **Reveal a hint**; it shows one question worth looking into, with **Find a video** (a YouTube search), then **Another hint** while there are more. "n of 10 hints revealed" and **Reveal all** sit under the rows. Nothing gives an answer away. Reload: what you revealed is still revealed this week; it isn't a score and isn't sent anywhere.
- [ ] Accept: chapter 1 of 8, its area, the budget and days, the scene. A calculation: a wrong answer gets one more try; a second miss shows the answer and how it's worked out, and costs what the story says. A choice can't be made without the money for it. The budget: the total against what's left; going over is refused; a part given less than it needs shows what that costs.
- [ ] Signed in: **What your team knows** → Ask the narrator answers only from what the team knows. After a choice or a budget, the narrator says what your reasoning weighed and what it missed (signed out: "A strong answer weighs" and its points).
- [ ] Close it between chapters and reload: the card says **Continue · Chapter n of 8**, and it picks up there.
- [ ] The first story (0.76.1), nine chapters: the spring's flow, the pressure at the bottom, the pipe (PN4, PN6, PN4 with a small open tank halfway down, or steel), the morning rush, where the tank goes, the budget (whatever isn't spent stays in hand), the storm (one route climbs above the spring), and who keeps it running. Choose PN4 and a pressure test appears (**Chapter 7 of 9**): replace the bottom, add the open tank, or run it anyway. Choose PN6 and it never does.
- [ ] The end: how it ended (the story's rules: running PN4 above its rating splits; out of days, not before the dry season; a tank level with the taps, a trickle; no one to look after it, it works for a while), your decisions in a line each, your debrief (signed in), what's worth learning next with videos, and How do we know?. The card then says **See how it ended**. Next Monday, a new one.
- [ ] Settings → Account → **Weekly Challenge editor** (editors only): last week, this week and the next eight. Open a week: **Draft with Aim** (a theme if you like) or **Start from the sample story**; every part editable, from the card to the endings; a picture (resized before it's sent); **Check** lists what's missing; **Playtest on YouTube** plays the draft in a new tab, marked as a playtest, kept apart from the real one; **Publish** needs the box ticked, two sources and a picture; **Unpublish**, **Delete**.

### 69. Cleanup (0.77)
- [ ] No Daily Challenge anywhere: not on Home, not in Settings (no Challenges card), no editor link under Account.
- [ ] Learning plans (Home → Learning plans or Continue): your plans and Add an interest; no "Find a challenge of your own".
- [ ] A lesson's Final Challenge, when you've shown it: Challenge complete, then **Next lesson** and **Call it done**.
- [ ] TeachBack is on YouTube only. A video watched for a learning aim, when it ends: **Test me** opens the conversation, its first question about that video. A study topic's **Check yourself** (in the watch page's sidebar, or on the study session's page) opens it about that topic; what you show comes back as the topic's check (Checked, or Review).
- [ ] The card after Done: the friend's question, and no Test my understanding button. Settings → Aim Plus: no Test my understanding button. The Aim Plus page: TeachBack says it's on YouTube.
- [ ] Settings: no Aim Homeschool preview, and no "A student? Connect to my family" under Account. Aim's menu (You on the homepage, and on Aim's pages): **Pathways** where it said Homeschool.

### 70. One panel beside the video (0.78)
- [ ] Any video watched for an aim: one Aim panel at the top of YouTube's sidebar, and nothing else of Aim's there (no separate Up next list, study panel or In this video; no pill on the player).
- [ ] A lesson on a learning plan: the panel's first line says where it sits (**Aviation · Unit 1 · Lesson 1 of about 5**), then the lesson, its steps with the one you're on highlighted and **Show it: the Final Challenge** last, and **Then:** the next lesson. **Next step** is the next part's video.
- [ ] A study session: **Study session · Topic n of m**, the session's title, its topics as the steps (Checked or Review beside each), the topic in focus with Check yourself and Next topic, and its other videos. Overview opens the summary.
- [ ] A learning aim with a map: its parts as the steps, then Put it together.
- [ ] **What this video covers** (Aim Plus, a learning aim) and **More from your search** are folded at the bottom; open one and it stays open for the next video.
- [ ] Exploring: the Go deeper line sits in the panel, above the tiles; a video that connects to something you explained shows "This connects to…" there too.

### 71. Lessons as steps (0.79)
- [ ] Draft a new path (or Write my next lessons): each new lesson's steps mix ways of learning, not all videos. The path page shows them under each lesson ("Watch · Read · Try · Explain · Show it"). Older lessons still work: their searches are Watch steps and the last step is Show it.
- [ ] On a lesson's video, the panel's steps each say their kind; the one this video is for is marked, and the Final Challenge is last.
- [ ] **Read:** the Next step card says what to look for, with **Find it in …** (a source that fits the subject: the FAA's handbooks for flying, MedlinePlus for health, OpenStax, Khan Academy, Project Gutenberg, else Wikipedia) and **Or on Wikipedia**. Each opens a search in a new tab; no link is ever written by the AI. With a document of your own added (Settings → References) that covers it, **In your documents** shows the matching passage; it opens in place. **Done reading** moves on.
- [ ] **Try:** the task, what you'll need and any safety note, and a box for how it went (optional). **Done** keeps that line with the aim.
- [ ] **Explain** (signed in): opens a short conversation on the step's question, which knows what you read and tried. Closing it after it ends marks the step done. Signed out: Sign in to explain it, or Skip.
- [ ] **Show it:** Attempt the challenge, as before. Skip on any step marks it skipped (shown as Skipped), never done.
- [ ] Click a step in the list: a Watch step searches for its video; the others open their card. The Explain and Try it tiles open the lesson's own Explain and Try steps while those are open.
- [ ] When a lesson's video ends with no guess to come back to, the prompt offers the next step ("Read: On stalls").

### 72. Your week (0.80)
- [ ] Continue Learning → a plan's row → **Set your week**: how much time a week (30 min to 5 hours) and which days; it says about how many minutes that is on each. **Save**.
- [ ] The row then says today's piece ("Today · 40 min · Lesson 3: Read, Try"), or on a day off, the next day ("Next: Wed · …"). **Your week** reopens it; **No schedule** clears it.
- [ ] Home: the Continue chip becomes **Today · 40 min · Aviation, Lesson 3: Read, Try**; tapping it picks the lesson up where you left off. With no plan due today, it's Continue as before. In the middle of another aim (0.83.2), Continue is that aim, and today's piece is a quiet line under the two buttons (**Today** 40 min of Aviation, Lesson 3: Read, Try ›); tapping it picks the lesson up.
- [ ] The plan's page: **Your week** with the days from today and what's on each ("Lesson 3: Read, Try · Lesson 4: Watch"); **Change** edits it.
- [ ] Skip a scheduled day: the next scheduled day starts where you left off. Nothing says you missed a day; there are no streaks.
- [ ] Finish steps (watch the video, Done reading, …): today's piece shrinks to what's left, and the next steps move up.

### 73. A plan from your syllabus (0.81)
- [ ] A learning request ("I'm struggling with cellular respiration and have an exam Friday"), signed in: the results bar says **Studying this? Make a plan for this**. A repair request doesn't; a lesson on a plan doesn't.
- [ ] Make a plan for this: the goal is the aim; type an interest ("Biology"), paste or upload your syllabus or study guide (optional), **Make my plan**. "Drafting your plan…", then the first lesson's search opens, and the aim you were on waits on the shelf.
- [ ] The plan follows the syllabus: units in its order, lessons within it; an exam it names is a step outside Aim where it falls. Writing the next lessons later stays within it.
- [ ] Continue Learning → **Add an interest** → **From a syllabus or study guide** opens the same, with what you typed.
- [ ] A learning aim outside a plan (with a map): the panel beside the video has **Make a plan for this** under its parts.
- [ ] Signed out, Make my plan says to sign in. A study session you already have still opens, works, and keeps its summary.

### 74. Settings in one place (0.82)
- [ ] The welcome asks; Settings holds everything. **Your YouTube** in Settings is Design your YouTube itself: its stages, the live preview, before and after, and Apply. There's no separate Design page; old links (the welcome's "Or design it with a preview", design.html#shorts) open Settings there.
- [ ] Explore's channels in Settings has **your interests** as chips: pick one, and its channels appear under it.
- [ ] Settings change only in Settings and the welcome, apart from choices made in the moment on YouTube (an aim's time limit, a break's length, Explore's topics).

### 75. Small tweaks (0.83.1–0.83.2)
- [ ] Break is a coffee cup: the Break tab on YouTube's homepage, and Take a Break in the toolbar popup.
- [ ] Continue Learning: an aim with no video yet shows its subject's picture, the same as its book in the Library.
- [ ] Beside a lesson's video, while "Before you watch" is open, the next step waits as one line ("Next · Read · On lift"); save or skip the guess and its card opens.
- [ ] The Library is one page (0.85): your learning, then Saved. No tabs between parts.
- [ ] The toolbar popup and YouTube's Aim menu: **Change** on the aim card is the one way to change your aim (no second "Change my aim" link).

### 76. One Library (0.85)
- [ ] The Library is one page: **your learning** first, then **Saved**. Nothing to switch between.
- [ ] Your learning: your learning plans first (a card each: "Learning plan · Aviation", the goal, and today's piece, or the lesson you're on with its percent), then your aims (in progress and set aside), then what's done. A plan's lessons aren't cards of their own; they're in the plan, which a plan's card opens.
- [ ] **All**, **In progress** and **Done** cover plans and aims. With more than one subject, chips (All subjects, Aviation 1, Cooking 1…) show one subject's plans and aims.
- [ ] Saved: **Videos for later** (watching one is a one-video break) and **References**. The search at the top searches all of it.
- [ ] Old links to the Library's Collections (targets.html#collections) land on Saved.
- [ ] (0.86) Each card shows how far along it is and what's up next. A plan: a bar with "20% · 1 of about 5 lessons", and Up next today's piece or the next lesson. An aim with a map: "1 of 3 explained" and Up next "Explain: …" (something watched) or "Watch: …" (something new), then Put it together. A study session: "0 of 2 topics checked" and its next topic. Up next also brings back a question left open last time, a gap to revisit, or the thing to try. A bar only ever measures what you've shown (lessons, parts explained, topics checked); an aim without one says how many videos you've watched, in words.

### 77. Polish for launch (0.87)
- [ ] Titles and headings are the bold sans everywhere (Home, the Library, a plan, an aim, Settings, the popup, scenarios, references). The serif is only Aim's voice and its questions to you: the welcome conversation, TeachBack's question, Guess first, an open question.
- [ ] Plans are "learning plans" everywhere: the plan page ("20% of the plan", Library · Learning plans, All your learning plans), the welcome ("I'll lay out a plan for it"). Pathways saves a career with **Save this career**, listed under **Careers you're exploring**.
- [ ] The welcome: an interest it has no example for ("Medieval castles") asks for the goal "in your own words", never "like “Something you want to be able to do”".
- [ ] The learning record lists each lesson of a plan: the plan above it, every step (Watch, Read, Try, Explain, Show it) done, skipped or not yet, how a Try went in your own words, what you explained, and the Final Challenge's outcome with your answer. Totals: lessons demonstrated, ideas explained, things tried. **Lessons** filters to them. Print it: dark ink on white, labels readable, no scene or bar.
- [ ] The Aim Plus page describes what Plus adds today (learning plans with more room, Explain it back, In this video, the librarian, Go deeper and scenarios, Pathways, sync), with no study sessions.
- [ ] Settings → Your YouTube: the With Aim preview of Home is today's Home (What are you here for?, the search, Learning plans and this week's challenge).
- [ ] The Weekly Challenge's picture, if it can't load, leaves a dusk sky, not an empty box. An aim named from a search starts with a capital in the Library and the popup.

### 78. Your data, Help and the keyboard (0.88)
- [ ] Settings → **Your data** → **Download**: a file named aim-backup-<date>.json; the note under it says how many aims and plans it holds.
- [ ] Change something (add a plan), then **Choose file…** with that backup: it asks first, then the plan you added is gone and everything else is as it was. A file that isn't Aim's backup is refused, with nothing changed.
- [ ] **Erase…**: it asks first; Cancel changes nothing. OK: the welcome opens, and Aim is as if just installed, signed out. The Aim Plus account and its synced copy are untouched: signing in again brings the copy back.
- [ ] The toolbar popup and the You menu (Aim's pages, and Aim's menu on YouTube's homepage) have **Help**: how it works, the shortcut, your data, questions, how to reach us, What's new and the version.
- [ ] **Alt+Shift+A** opens Aim's popup from any tab (unless another extension has it; Help then says "Not set" and links Chrome's shortcuts page).
- [ ] After updating from 0.87, the popup shows "Aim was updated to 0.88. See what's new" once; it opens Help at What's new and doesn't come back.
- [ ] Keyboard only on YouTube's homepage: Tab reaches the scene's search, chips and You; Tab never lands on YouTube's hidden page under the scene. Enter on You opens Aim's menu with focus in it; Escape closes it and focus is back on You.
- [ ] Any Aim dialog (Take a Break, part of your aim?): focus starts inside it, Tab stays inside it, Escape (where it's dismissible) closes it and focus returns to where it was.
- [ ] With a screen reader (VoiceOver, NVDA): the menu reads as "Aim's menu", dialogs by their titles, the popup's heading as "Aim".

### 79. 1.0: the release zip, plans sync and the website

1. `node tools/build-release.mjs`: package checks pass, every suite passes, and `dist/aim-1.0.0.zip` is written. Unzip it, **Load unpacked** the folder (remove the development copy first): Aim says hello, and there's no `key` in its manifest.
2. Aim Plus on two computers (or two Chrome profiles), signed in to the same account: make a learning plan on A and do a lesson's first step. **Sync now** on A, then on B: the plan is on B with the step done. Remove it on B, sync both: it's gone on A.
3. Help → What's new lists 1.0. Help has a Privacy policy link only once `AIM_ABOUT.siteUrl` is set.
4. With `siteUrl` set: remove Aim, and the website's goodbye page opens.
5. The website (`site/index.html`), on a computer and a phone: real screenshots, three pricing tiers, Privacy and Terms in the footer, no Homeschool.

## Known issues (not regressions)

- In this test environment, "opening a video in YouTube's one page plays that video" (tests/browser.test.js) sometimes fails on timing alone; it passes on a rerun and fails the same way on 0.71.

- The word check knows words, not meanings: synonyms ("tap" vs "faucet") get the question once; answering Yes teaches it that search.
- Up next links reload the page instead of using YouTube's in-page navigation, so they're a little slower than YouTube's own.
- Hiding the Shorts menu link matches YouTube's English label ("Shorts") as well as its link; other languages rely on the link alone.
- Aim changes YouTube's own autoplay switch. If Aim is removed during an aim, autoplay stays off until you switch it back on.
- Hiding channels depends on the channel link in each video tile. Tiles that only link the channel by ID, not by @handle, may not be matched.
- Miniplayer time counting relies on YouTube's `ytd-miniplayer` element and needs checking on real YouTube.

### 37. Aims, and fewer interruptions (0.49)
- [ ] Nowhere in the extension says "Target": it's **your aim** (Set aim, Back to my aim, Change my aim, Your aims, Done with this aim).
- [ ] Each moment in docs/INTERRUPTIONS.md behaves as its "Now" column says: one-tap Done with the light card after, "Part of your aim?" asked less often and with a Yes, quiet lines for Still looking? and Learn something new?, two first-time tips, a three-screen welcome.

### 38. Polish (0.49.1)
- [ ] The homepage card is short: the question, the box, one hint, and on a first visit one line of two examples ("Try …"). No paragraph under the title.
- [ ] Settings → **Your YouTube** describes the current design in three lines (Home, Shorts, Watching), each with **Change** opening that stage. There are no separate switches for Shorts, recommendations, feeds, autoplay, strict mode or topics anywhere else in Settings.
- [ ] Settings → **Learn something channels** lists the channels behind your topics, with Take out / Put back; with no topics, it links to Choose topics.

### 39. Explore (0.50)
- [ ] YouTube's homepage: under the box and examples, one line, **Not sure what you're looking for? Explore**. No row of videos on the homepage.
- [ ] Explore with no interests: "A bit of everything", picks from several subjects. **Pick interests** shows the subjects as chips; tapping one saves it and the picks change.
- [ ] With interests: **From your interests** (newest first, taking turns between channels, no Shorts, nothing you've watched) and **Something different** (up to four from subjects you haven't picked; the subjects change daily). About twelve in all.
- [ ] The list ends with "That's today's picks." **Show others** shows ones you haven't seen; when they run out: "That's everything new for today."
- [ ] Picking one starts **Exploring <subject>**. Other picks, and other videos from the same channels, play without asking. The sidebar says **More to explore**, with **Go deeper on this? Make it my aim** at the top.
- [ ] **Make it my aim** turns it into an aim named after the video, keeping the video and its time; the chip shows the new aim and the Go deeper line goes away.
- [ ] With Shorts from your topics on, Explore shows the Quick review row.
- [ ] Set-aside aims on the homepage say what's next: "Next: review Glycolysis", "Next: Krebs cycle", or "Next: finish “…” · N min left".
- [ ] Design your YouTube → Home has two choices: a clean page (with Explore) or YouTube's feed.

### 40. Talking it through with the librarian (0.51)
Needs a signed-in account and the server redeployed with `supabase/functions/ai/talk.ts`.
- [ ] Finish a learning aim with a couple of videos watched: the card after Done asks one question about **this** session, naming something from it (a video's subject, a search, what you were trying to do). Not "What did you learn?". No "Found what you needed?" and no Test my understanding beside it.
- [ ] **Reply** opens a small panel at the bottom right. Answer in a sentence: the librarian reacts to what you said (no "Great answer!"), maybe asks one more, and ends on a remark, not a question. Focus: up to three questions. Explore: one.
- [ ] Say something wrong on purpose: it corrects it plainly, in a sentence. Ask it something it can't know from titles: it doesn't pretend to have seen the video.
- [ ] Free account: one conversation a day; a second one says "That's today's conversation." Plus: no limit.
- [ ] Plus: after it ends, "Remembered: …". Settings → **What the librarian remembers** lists it with Forget, Forget everything, and an off switch (off: nothing new is kept).
- [ ] Plus, exploring: after three videos (or 30 minutes), going back to the homepage shows one invitation at the top of the card. Maybe later: gone, and not offered again for that session; the next one waits two days.
- [ ] Plus: watch a video whose title shares a subject with something remembered from a few days ago: the sidebar shows "This connects to something you were into: …" with **Talk about it**.
- [ ] Plus, in a study session: Aim's menu → **Talk it through**; afterwards, the topics it covered show their result (Review today / the homepage's next step).
- [ ] Signed out: none of this appears.

### 41. Your understanding and the finish line (0.52)
Needs a signed-in account and the server redeployed (the librarian's map and talk.ts's Synthesis mode).
- [ ] Ask the librarian a learning goal ("I want to understand why the Western Roman Empire fell"): the homepage's current aim shows **Your understanding**: 3 to 6 parts in no particular order, each "Not yet explored", plus *How these fit together*, and "Worth exploring next: … · Search". A repair or a quick question shows no map.
- [ ] Watch a minute or more of a video on one part (found by its search, or plainly about it): that part becomes **Explored**. Nothing else moves it further.
- [ ] Talk a session through and explain a part: it becomes **Explained** (or **Getting there**). Explaining it badly later moves it back to Getting there.
- [ ] Hover a part: × removes it ("Not part of it for me").
- [ ] With two or more explained and most at least partly: **Put it together**. The librarian asks for the whole answer in a few sentences, then says what it does well and what it leaves out (or where experts disagree). If it's solid: **Call it done** ends the aim; **Explore the debates** starts a new aim on where people disagree.
- [ ] Finishing an aim that's ready (Done) asks the put-it-together question in the card after Done.
- [ ] Set-aside aims with a map say "Next: <part> · N of M explained" or "Next: put it together".
- [ ] Off-aim card: **Follow this instead** opens Change my aim with the video's subject filled in; the old aim waits.

### 42. The visual refresh (0.53)
- [ ] Popup: **Focus** and **Explore** at the top (the one you're in is filled in; Explore opens Explore on YouTube), your aim with its last video's thumbnail and **Change**, Resume / Done, **Session tools** (Take a Break, Ask the Librarian when signed in, Save for later on a video), and a Session limit bar when the aim has a limit.
- [ ] Your aims: **Active**, **Exploring** and **Completed** tabs with counts, **+ New aim**, and a progress line for aims with a map ("2 of 4 explained") or a study session.
- [ ] Settings: a menu on the left (General, YouTube experience, and The librarian / Aim Plus when they apply) that jumps to each group and marks where you are; on a narrow window it's a row of links.
- [ ] Explore: "Good morning/afternoon/evening." with subject chips (All, then each subject in today's picks) that filter the picks.
- [ ] Welcome: "Make YouTube work for you." then "What would you like to change?" with four switches on and **Set a daily time limit** off (checking it shows how long).
- [ ] The librarian's panel: a microphone next to Send (Chrome asks for the microphone once); what you say appears in the reply box.

### 43. Captions for the librarian (0.54, Aim Plus, preview)
Needs Aim Plus and the server redeployed.
- [ ] Settings → The librarian → **Video understanding (Preview)**: "Let the librarian read captions" is off. Turn it on.
- [ ] Watch two or three videos with captions for a learning aim, then Done: the librarian's question can mention what a video said, with a time that's a link ("… 0:45"). Clicking it opens that video at that moment (or jumps there, if it's the one playing).
- [ ] A video without captions: the conversation still works, from titles.
- [ ] Settings now says "Captions were there for N of the last M videos it looked at." Note what it says after a week of normal use: that's how often this can help.
- [ ] What this video covers on a captioned video: it says "From the video's captions, title, description…", and concepts have times even without chapters.
- [ ] Turn it off: no caption requests at all (DevTools → Network on YouTube: no `timedtext`).

### 44. Put it into practice (0.55)
Needs a signed-in account and the server redeployed.
- [ ] Talk through a practical aim after a few videos (cabinet doors, circuits, budgeting, photography): sometimes the closing message comes with **Put it into practice**: one small activity (under an hour, beginner tools), why it helps, **Find a project video** and **Save for later**. Often there's none; that's intended.
- [ ] A history or "why" aim gets no practice suggestion (Put it together is the application). Explore never gets one.
- [ ] Hazardous subjects (mains wiring, power tools, chemicals) only get a beginner-safe version, or none.
- [ ] **Find a project video** searches YouTube for it within the aim (no "part of your aim?" question), with the librarian's picks.
- [ ] **Save for later**: it's on the homepage under the aim. **I tried it** takes an optional note. Set-aside aims say "Next: try it · …".
- [ ] The next conversation on that aim starts by asking how it went, using your note.
- [ ] Study sessions' project step is now called **Put it into practice** too.

### 45. The library and aim pages (0.56)
- [ ] Popup → **My library** (or the homepage's **Your library**): every aim is a book: the subject's color and icon (History, Science, Craft, …), its name in a serif, and a progress line when there's something to measure. Under each: where it stands. All / In progress / Completed, a search box, and a **+ New aim** book.
- [ ] Open a book: the aim's page. The book on the left with its sections; the aim's state and name; **Continue on YouTube** / **Pick it up** / **Start again**.
- [ ] A learning aim with a map: Your understanding (each part, Search for it), **A question to explore** (or **Ready to put it together** → opens the librarian on YouTube), **Put it into practice** (Find a project video, I tried it).
- [ ] What you've learned (what you explained to the librarian about it), Key videos (thumbnails with where you stopped; click plays from there), Notes & ideas (save works for set-aside and finished aims too), your path, Related aims.
- [ ] The homepage's aim name and the popup's aim open its page. Light and dark both look right.

### 46. Popup, pill and suggested videos (0.57)
- [ ] Popup: your aim with its book (as on the library shelf), Resume / Done, and tiles for **Take a Break**, **Librarian** (signed in; opens the conversation on your YouTube tab) and **My Library**. With a time limit: "Session · 32 of 90 minutes" and a bar.
- [ ] Talking it through: sometimes, after you reply, the librarian suggests a video ("A visual explanation", "A simpler explanation", "A different perspective", "Going deeper") with why. The card is a real video (YouTube's top result for its search). Clicking it plays it as part of your aim. It never says it will draw or show something itself.

### 47. Covers (0.84; books until then)
- [ ] The Library is a grid of cards: each aim's cover (a rounded tile in its subject's color with its emblem, a slim bar for how far along, a check when it's done), its subject in small capitals, its name in full, and where it stands. **New aim** is a dashed card at the end. No shelf, no planks, no book spines.
- [ ] The same cover, larger, on an aim's page; smaller in the toolbar popup, YouTube's Aim menu and Change my aim, always with the name beside it as text. Related aims on an aim's page show the cover and the name.
- [ ] The website's library section shows four aims the same way.
