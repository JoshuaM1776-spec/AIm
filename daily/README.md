# Aim Daily

One challenge a day, set in a mountain valley that remembers what you decide. Study up first (the default) or go in blind. The extension also keeps YouTube quiet until the day is done. The same challenge can be played on the website the extension is downloaded from.

It's separate from Aim in the folder above: its own extension, no account, no server, no AI, no dependencies.

## Try it

- **The extension:** `chrome://extensions` → Developer mode → **Load unpacked** → `daily/extension`. Needs Chrome 123 or later.
- **The website:** `npx serve daily/site`, or any other static file server, then open the address it prints.

## A day

1. **The story.** Somebody in the valley has a problem.
2. **Study up**, three topics with a short answer, a YouTube search and an article each; or **go in blind**.
3. **One question** with a right answer, two tries. Then how it works out, either way.
4. **One decision** without a right answer. It changes the picture, the four meters (water, food, power, people) and what happens on later days.

A new day opens on the next calendar date. A missed day waits. After 28 days (four seasons of seven) the year ends, one of several ways, and can begin again with new numbers; the old valley is kept.

## YouTube

| | Homepage, Shorts, recommendations, autoplay | Search and videos |
|---|---|---|
| Not started, or not studying | Resting: the day's card instead | Left alone |
| Studying | Resting | What isn't about the three topics is held back; one click lets it through |
| Done for the day | Normal | Normal |

In Settings: this (the default), always, only while studying, or off. "Show YouTube for 15 minutes" pauses it from any page. If it guesses wrong about a video, "Yes, watch it" is remembered.

The valley moves a little: people walk about, smoke drifts, sheep graze. Settings can keep it still, and it follows the computer's reduced motion setting.

## Files

| | |
|---|---|
| `extension/core/days-1.js`, `days-2.js` | The 28 days: story, topics, question, choices, what each choice does now and later |
| `extension/core/engine.js` | The rules. Pure functions: a state and an action in, a new state out |
| `extension/core/valley.js` | Paints the valley as SVG, watercolor style, from what's been built, the season, and day or night. No SVG filters: they're too slow to zoom |
| `extension/core/store.js` | Saves one change at a time: `chrome.storage` in the extension, `localStorage` on the website |
| `extension/app.*` | The app: Today, Your valley, Settings |
| `extension/youtube.*`, `popup.*`, `background.js` | The YouTube filter, the toolbar popup, the worker (the only writer of saved data) |
| `extension/bridge.js` | Lets the website's play page use the extension's valley. Only in a `--site` build |
| `site/` | The website. `site/play/`, `site/download/` and `site-config.js` are built: don't edit them |

## Changing something

Edit `extension/`, then run `node daily/tools/build.mjs` to refresh the website's copy and the download.

**A day** is one object in `days-1.js` or `days-2.js`. A choice's `slot` and `id` must have a drawing in `valley.js`. No choice may be simply better than another; the tests check that, along with the arithmetic and that every ending can be reached.

## Putting it online

1. `node daily/tools/build.mjs --site https://your-address.example` and upload `daily/site/` anywhere that serves static files. With the address, the downloaded extension and that website share one valley. Without it they're separate, and a valley moves between them with the code in Settings.
2. For the Chrome Web Store, upload the zip in `site/download/`. The store needs its own listing, screenshots, and a privacy address (`site/privacy.html`). Until then people install it with Load unpacked, as the website explains.

## Tests

```
node daily/tests/rules.test.mjs               # the days and the rules, no browser
node daily/tests/browser.test.mjs extension   # the extension on stand-in YouTube pages, and a whole year played through
node daily/tests/browser.test.mjs site        # the website, and the website with the extension
node daily/tests/browser.test.mjs a11y        # axe-core, light and dark, every season (AXE=/path/to/axe.min.js)
```

The YouTube pages in the tests are stand-ins. YouTube changes its pages without notice, so before a release, check the real one:

- [ ] Homepage: the card shows where the feed was, and search works
- [ ] A video: no recommendations beside it, autoplay is off, the valley panel fits
- [ ] A Short is covered and silent
- [ ] Study up → Watch on YouTube: sensible results stay, others are counted as hidden, "Show them" works
- [ ] Open something unrelated while studying: it waits and asks
- [ ] Finish the day: everything is back without a reload
- [ ] The same in YouTube's dark theme
