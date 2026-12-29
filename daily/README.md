# Aim Daily

A campaign of short challenges, one new one a day at most, in a mountain valley that remembers what you decide. You pick what the village builds, learn what it takes, and decide how to do it. Study up first (the default) or go in blind. The extension also keeps YouTube quiet until the day's challenge is done. The same challenge can be played on the website the extension is downloaded from.

It's separate from Aim in the folder above: its own extension, no account, no server, no AI, no dependencies.

## Try it

- **The extension:** `chrome://extensions` → Developer mode → **Load unpacked** → `daily/extension`. Needs Chrome 123 or later.
- **The website:** `npx serve daily/site`, or any other static file server, then open the address it prints.

## How it plays

**What's written: Spring.** 12 technologies, two council questions and a last chapter, each at three levels (middle school, high school, college): about 70 to 95 challenges. Summer, autumn and winter are planned, up to the radio (`core/year.js`), and shown in the app as not written yet. The whole campaign is meant to last about a year.

1. **Pick what to build** from what's open. A technology is five challenges.
2. **Study up** (one idea: a short answer, a YouTube search, an article) or **go in blind**.
3. **One question** with a right answer, two tries, then how it works out. The same question has new numbers each time it comes back.
4. The fifth challenge ends with **a decision** without a right answer. It changes the picture and the meters (water, food, power, people, and coins once there's a tax).

| | |
|---|---|
| **Trouble** | About a fifth of the challenges. Something you've built is tested, with no time to study: that's the review. Get it wrong and it's broken until you put it right, with study allowed. Mentioned once, after the second challenge, and never announced |
| **Tested** | Something has to be tested before you can build on it: by holding in trouble, or by working out its last step blind, first time |
| **The council** | How the valley decides, then how it pays. Every option has real cases where it worked and where it didn't. Unless you kept the power for yourself, a vote can turn down a plan that spends what the village is short of |
| **Visits** | Optional. Somebody asks for advice, and there's Christian teaching to think it over with. You write an answer; nothing marks it, and it changes nothing. The six in `core/visits.js` are **drafts, to be read by a pastor or another trusted reader** |
| **Projects** | Something to try for real once a technology's tested. Nothing in the game depends on them |

Everything is counted in challenges played, not days, so nothing happens while you're away. The level can change at any time, from the next thing you start.

## YouTube

| | Homepage, Shorts, recommendations, autoplay | Search and videos |
|---|---|---|
| Not started, or not studying | Resting: the challenge's card instead | Left alone |
| Studying | Resting | What isn't about what you're building is held back; one click lets it through |
| Done for the day | Normal | Normal |

In Settings: this (the default), always, only while studying, or off. "Show YouTube for 15 minutes" pauses it from any page. If it guesses wrong about a video, "Yes, watch it" is remembered.

The valley moves a little: people walk about, smoke drifts, sheep graze. Settings can keep it still, and it follows the computer's reduced motion setting.

## Files

| | |
|---|---|
| `extension/core/year.js` | The whole campaign: every technology, what it needs, and what each level learns |
| `extension/core/spring-1.js` to `spring-3.js`, `council.js` | Spring's lessons, questions, choices and trouble. `kit.js` says how they're written |
| `extension/core/visits.js` | The visits |
| `extension/core/engine.js` | The rules. Pure functions: a state and an action in, a new state out |
| `extension/core/valley.js` | Paints the valley as SVG, watercolor style, from what's been built, what's broken, the season, and day or night. No SVG filters: they're too slow to zoom |
| `extension/core/store.js` | Saves one change at a time: `chrome.storage` in the extension, `localStorage` on the website |
| `extension/app.*` | The app: Today, Research, Valley, Settings |
| `extension/youtube.*`, `popup.*`, `background.js` | The YouTube filter, the toolbar popup, the worker (the only writer of saved data) |
| `extension/bridge.js` | Lets the website's play page use the extension's valley. Only in a `--site` build |
| `site/` | The website. `site/play/`, `site/download/` and `site-config.js` are built: don't edit them |

## Changing something

Edit `extension/`, then run `node daily/tools/build.mjs` to refresh the website's copy and the download.

**A lesson** is one object in a `spring-*.js` file; the comment at the top of `kit.js` explains the pieces. A choice's `slot` and `id` must have a drawing in `valley.js`. No choice may be simply better than another. The tests check that, every set of numbers in every question, and the pacing of whole springs.

The history in `council.js` and the facts in the lessons were written without a source beside each one. Check them before a public release.

## Putting it online

1. `node daily/tools/build.mjs --site https://your-address.example` and upload `daily/site/` anywhere that serves static files. With the address, the downloaded extension and that website share one valley. Without it they're separate, and a valley moves between them with the code in Settings.
2. For the Chrome Web Store, upload the zip in `site/download/`. The store needs its own listing, screenshots, and a privacy address (`site/privacy.html`). Until then people install it with Load unpacked, as the website explains.

## Tests

```
node daily/tests/rules.test.mjs               # every question, and the rules, no browser
node daily/tests/browser.test.mjs extension   # the extension on stand-in YouTube pages
node daily/tests/browser.test.mjs spring      # every challenge of spring, played through the page at each level
node daily/tests/browser.test.mjs site        # the website, and the website with the extension
node daily/tests/browser.test.mjs a11y        # axe-core, light and dark, every kind of page (AXE=/path/to/axe.min.js)
```

The YouTube pages in the tests are stand-ins. YouTube changes its pages without notice, so before a release, check the real one:

- [ ] Homepage: the card shows where the feed was, and search works
- [ ] A video: no recommendations beside it, autoplay is off, the valley panel fits
- [ ] A Short is covered and silent
- [ ] Study up → Watch on YouTube: sensible results stay, others are counted as hidden, "Show them" works
- [ ] Open something unrelated while studying: it waits and asks
- [ ] Finish the challenge: everything is back without a reload
- [ ] The same in YouTube's dark theme
