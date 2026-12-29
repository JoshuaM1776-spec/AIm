// Aim Daily in Chromium: the extension on stand-in YouTube pages, the website, the two sharing one valley,
// and axe-core's accessibility rules on all of it.
// Run: node daily/tests/browser.test.mjs [extension|spring|site|a11y]   (all four, one after another, without a name)
// Needs Playwright with full Chromium (extensions don't load in the headless shell) and, for a11y, axe-core.
// Optional: PLAYWRIGHT=/path/to/playwright  AXE=/path/to/axe.min.js
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import fs from "node:fs"; import http from "node:http"; import os from "node:os"; import path from "node:path";
import { serveYouTube } from "./youtube-pages.mjs";
const require = createRequire(import.meta.url), { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const daily = fileURLToPath(new URL("..", import.meta.url)), only = process.argv[2], tmp = n => fs.mkdtempSync(path.join(os.tmpdir(), `aim-daily-${n}-`));
let failed = 0;
const step = (name, ok, extra = "") => { console.log(`${ok ? "  ok  " : "  FAIL"} ${name}${!ok && extra !== "" ? "  — " + (typeof extra === "string" ? extra : JSON.stringify(extra)) : ""}`); if (!ok) { failed++; process.exitCode = 1; } };
const until = async (f, ms = 5000) => { const t = Date.now(); for (;;) { const v = await f().catch(() => false); if (v || Date.now() - t > ms) return v; await new Promise(r => setTimeout(r, 60)); } };
const wait = ms => new Promise(r => setTimeout(r, ms));

async function withExtension(dir, opts = {}) {
  const ctx = await chromium.launchPersistentContext(tmp("user"), { channel: "chromium", headless: true, viewport: { width: 1280, height: 800 }, ...opts, args: [`--disable-extensions-except=${dir}`, `--load-extension=${dir}`] });
  await serveYouTube(ctx, { dark: opts.colorScheme === "dark" });
  const errors = [], hear = p => { p.on("pageerror", e => errors.push(p.url() + ": " + e.message)); p.on("console", m => { if (m.type() === "error" && /aim|chrome-extension|TrustedHTML/i.test(m.text() + m.location().url)) errors.push(m.text()); }); };
  ctx.pages().forEach(hear); ctx.on("page", hear);
  const sw = ctx.serviceWorkers()[0] || await ctx.waitForEvent("serviceworker"), id = sw.url().split("/")[2];
  const valley = () => sw.evaluate(async () => (await chrome.storage.local.get("campaign")).campaign);
  const set = v => sw.evaluate(x => chrome.storage.local.set({ campaign: x }), v);
  await until(async () => ctx.pages().some(p => p.url().includes("app.html")));
  return { ctx, sw, id, valley, set, errors };
}
function serve(dir) {
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2", ".zip": "application/zip" }, missing = [];
  const s = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u.endsWith("/")) u += "index.html"; fs.readFile(path.join(dir, u), (e, d) => { if (e) { missing.push(u); r.statusCode = 404; return r.end(); } r.setHeader("content-type", types[path.extname(u)] || "text/plain"); r.end(d); }); });
  return new Promise(ok => s.listen(0, "127.0.0.1", () => ok({ s, missing, url: `http://localhost:${s.address().port}/` })));
}
const ymd = back => { const d = new Date(Date.now() - back * 864e5), n = x => String(x).padStart(2, "0"); return `${d.getFullYear()}-${n(d.getMonth() + 1)}-${n(d.getDate())}`; };
const h1 = p => p.textContent("h1"), kept = p => p.evaluate(() => JSON.parse(localStorage.getItem("aimCampaign")));
const begin = async (p, level = "m", visits = "no") => { await p.locator("#level-" + level).check(); await p.locator("#visits-" + visits).check(); await p.getByRole("button", { name: "Begin", exact: true }).click(); };
// Answers the question that's showing. state: what the page has saved.
async function answer(p, state, right = true) {
  await p.waitForSelector("main form button[type=submit]");
  const t = await p.evaluate(s => { const t = AimEngine.testFor(s, s.now); return { kind: t.kind, answer: t.answer, right: t.options?.findIndex(o => o.ok), items: t.items }; }, state), submit = p.locator("main form button[type=submit]");
  if (!right) { for (const again of [0, 1]) { if (t.kind === "pick") await p.locator("input[name=answer]:enabled").evaluateAll((l, ok) => l.find(x => +x.value !== ok).click(), t.right); else if (t.kind === "number") await p.fill("#answer", String(t.answer * 3 + 9 + again)); else if (t.kind === "dial") await p.locator("#angle").evaluate((n, v) => { n.value = v; n.dispatchEvent(new Event("input")); }, 1 + again); await submit.click(); if (!again) await p.locator(".note.bad").first().waitFor(); } return; }
  if (t.kind === "pick") await p.locator(`input[name=answer][value="${t.right}"]`).check();
  else if (t.kind === "number") await p.fill("#answer", String(t.answer));
  else if (t.kind === "dial") await p.locator("#angle").evaluate((n, v) => { n.value = v; n.dispatchEvent(new Event("input")); }, t.answer);
  else for (let i = 0; i < t.items.length; i++) for (;;) { const at = (await p.locator(".order li > span:first-child").allTextContents()).indexOf(t.items[i]); if (at <= i) break; await p.locator(".order li").nth(at).getByRole("button", { name: /up$/ }).click(); }
  await submit.click();
}
// Plays the challenge that's open. Returns what kind it was.
async function playOne(p, read, { blind = true, right = true, pick = 0, option = 0 } = {}) {
  let kind = "part";
  if (await p.locator("input[name=tech]").count()) { const l = p.locator("input[name=tech]"); await l.nth(pick % await l.count()).check(); await p.getByRole("button", { name: "Work on this" }).click(); await p.getByRole("button", { name: "Go in blind" }).waitFor(); }
  if (await p.getByRole("button", { name: "Do something" }).count()) { kind = "trouble"; if (await p.getByRole("button", { name: "Study up first" }).count()) throw Error("trouble with time to study"); await p.getByRole("button", { name: "Do something" }).click(); }
  else { if (await h1(p) === "Putting it right") kind = "rebuild"; await p.getByRole("button", { name: blind ? "Go in blind" : "Study up first" }).click(); if (!blind) await p.getByRole("button", { name: "I'm ready" }).click(); }
  await p.locator("#answer, #angle, .order, input[name=answer]").first().waitFor(); await answer(p, await read(), right);
  await p.locator("input[name=option]").first().or(p.getByText(/Done for today/)).first().waitFor();
  if (await p.locator("input[name=option]").count()) { const l = p.locator("input[name=option]"); await l.nth(option % await l.count()).check(); await p.getByRole("button", { name: "Decide", exact: true }).click(); await p.getByText("What's behind it").waitFor(); }
  return kind;
}

// ---------------------------------------------------------------- the extension
async function extension() {
  console.log("\nThe extension");
  const x = await withExtension(path.join(daily, "extension")), { ctx, id, valley } = x, app = `chrome-extension://${id}/app.html`;
  const first = ctx.pages().find(p => p.url().includes("app.html"));
  step("installing it opens the beginning", !!first && await until(async () => (await h1(first)) === "You're the new steward"));
  const y = await ctx.newPage(), mode = () => y.evaluate(() => document.documentElement.dataset.aimDaily), seen = s => y.locator(s).first().isVisible();
  await y.goto("https://www.youtube.com/");
  step("before you've begun, YouTube is left alone", await until(async () => (await mode()) === "off") && await seen("ytd-rich-grid-renderer"));
  await begin(first); step("beginning asks what to build", await until(async () => (await h1(first)) === "What should we work on next?") && await first.locator("input[name=tech]").count() === 4);
  step("  and so does YouTube's homepage", await until(async () => await y.getByRole("button", { name: "Choose" }).isVisible() && !(await y.getByRole("button", { name: "Go in blind" }).count())));
  await first.locator("#tech-bridge").check(); await first.getByRole("button", { name: "Work on this" }).click(); await until(async () => (await h1(first)) === "The bridge is gone"); await first.close();
  step("YouTube's homepage: the challenge instead of the feed", await until(async () => (await mode()) === "quiet" && await y.getByRole("heading", { name: "The bridge is gone" }).isVisible()) && !(await seen("ytd-rich-grid-renderer")) && !(await seen("#guideShorts")) && !(await seen("#miniShorts")));
  step("  search is still there", await seen("input[name=search_query]"));
  step("  and the valley is drawn, under YouTube's Trusted Types rule", await y.evaluate(() => document.querySelector("aim-daily").shadowRoot.querySelectorAll("svg path").length > 200));
  await y.goto("https://www.youtube.com/results?search_query=anything"); await wait(400);
  step("not studying: results are left alone, except Shorts", await seen("#r-catvideo333") && !(await seen("#shelf")));
  await y.goto("https://www.youtube.com/watch?v=catvideo333");
  step("not studying: any video plays, without recommendations", await until(() => y.evaluate(() => !document.querySelector("video").paused)) && !(await seen("#related")) && await y.locator('aim-daily[data-place="side"]').isVisible() && await y.locator('aim-daily[data-place="gate"]').count() === 0);
  step("  autoplay is switched off", await until(async () => (await y.getAttribute(".ytp-autonav-toggle-button", "aria-checked")) === "false"));
  await y.goto("https://www.youtube.com/shorts/s1abcdefghi");
  step("Shorts are covered, and the Short is paused", await until(async () => await y.getByText("Shorts are resting").isVisible() && await y.evaluate(() => document.querySelector("video").paused)));
  await y.goto("https://www.youtube.com/shorts/");
  step("  so is the Shorts page before one is picked", await until(async () => await y.getByText("Shorts are resting").isVisible() && !(await y.getByText("Watch just this one").count())));
  await y.goto("https://www.youtube.com/feed/subscriptions");
  step("the subscriptions feed rests too", await until(() => y.getByText("This feed is resting").isVisible()) && !(await seen("#subsGrid")));

  const a = await ctx.newPage(); await a.goto(app);
  step("studying up is the default, going in blind is offered", (await a.locator(".row button.main").textContent()) === "Study up first" && await a.getByRole("button", { name: "Go in blind" }).isVisible());
  await a.getByRole("button", { name: "Study up first" }).click();
  await y.goto("https://www.youtube.com/results?search_query=anything");
  step("choosing to study is enough: YouTube keeps to the topic however you get there", await until(async () => (await mode()) === "strict" && !(await seen("#r-catvideo333")) && await seen("#r-trussvideo1")));
  step("the topic is open, with an answer in it", await until(async () => await a.getByText("leans into a diamond").isVisible()));
  const [r] = await Promise.all([ctx.waitForEvent("page"), a.getByRole("link", { name: "Watch on YouTube" }).first().click()]);
  await until(() => r.evaluate(() => document.documentElement.dataset.aimDaily === "strict")); await wait(300);
  const rs = s => r.locator(s).isVisible();
  step("studying: results off the topic are held back", await rs("#r-trussvideo1") && await rs("#r-archvideo22") && !(await rs("#r-catvideo333")) && !(await rs("#r-gamevideo44")) && await r.getByText("2 results that aren't").isVisible());
  await r.getByRole("button", { name: "Show them" }).click();
  step("  and one click shows them", await until(() => rs("#r-catvideo333")));
  await r.goto("https://www.youtube.com/watch?v=archvideo22");
  step("studying: a video on the topic plays", await until(() => r.evaluate(() => !document.querySelector("video").paused)) && (await wait(700), await r.locator('aim-daily[data-place="gate"]').count() === 0));
  step("  with the topic beside it", await until(async () => await r.getByRole("link", { name: /Triangles/ }).isVisible()));
  await r.evaluate(() => { ytNav("/watch?v=catvideo333"); document.querySelector("video").play(); });
  const gate = r.getByText("Is this one part of what you're studying?");
  step("studying: one off the topic waits, and asks", await until(async () => await gate.isVisible() && await r.evaluate(() => document.querySelector("video").paused)));
  await r.evaluate(() => document.querySelector("video").play().catch(() => {})); await wait(200);
  step("  and can't be started behind the question", await r.evaluate(() => document.querySelector("video").paused));
  await r.getByRole("button", { name: "Yes, watch it" }).click();
  step("  yes means yes", await until(async () => !(await gate.isVisible()) && await r.evaluate(() => !document.querySelector("video").paused)) && await until(async () => (await valley()).allowed.includes("catvideo333")));

  await a.bringToFront(); await a.reload();
  step("the study page is where you left it after a reload", await until(async () => (await h1(a)) === "What to know first"));
  await a.getByRole("button", { name: "I'm ready" }).click(); await a.locator('input[name=answer][value="1"]').check(); await a.getByRole("button", { name: "Check" }).click();
  step("a wrong answer says why, and gives one more try", await until(() => a.getByText("The corner still turns around the nail").isVisible()) && await a.locator('input[value="1"]').isDisabled());
  await a.locator('input[value="0"]').check(); await a.getByRole("button", { name: "Try again" }).click(); await a.getByText(/Done for today/).waitFor();
  const v = await valley();
  step("the answer is explained, helps the valley, and is kept", await a.getByText("The diagonal splits the square").isVisible() && v.log[0].mode === "study" && v.log[0].tries === 2 && v.world.people === 6);
  step("  what tomorrow is about, and nothing more today", await until(async () => await a.getByText("Stone, if there's time.").isVisible() && !(await a.getByRole("button", { name: "Go in blind" }).count())));
  step("done for the day: YouTube is itself again, in the open tab, autoplay too", await until(async () => await r.evaluate(() => document.documentElement.dataset.aimDaily === "off" && document.querySelector(".ytp-autonav-toggle-button").getAttribute("aria-checked") === "true") && await rs("#related")));
  await y.goto("https://www.youtube.com/"); await wait(400);
  step("  and the feed is back", await seen("ytd-rich-grid-renderer") && await y.locator("aim-daily").count() === 0);

  await a.getByRole("button", { name: "Study for tomorrow" }).click();
  step("studying ahead works, but tomorrow stays shut", await until(async () => await a.getByRole("heading", { name: "Get ready for tomorrow" }).isVisible() && await a.getByRole("button", { name: "I'm ready" }).count() === 0));
  await a.getByRole("button", { name: "Back to today" }).click();
  step("  and there's a way back", await until(async () => (await h1(a)) === "That's right"));

  await a.getByRole("link", { name: "Settings" }).click();
  await a.locator("#f-always").check();
  step("“Always” keeps YouTube quiet after the day is done", await until(async () => (await mode()) === "quiet" && await y.getByText("Nothing here to scroll").isVisible()));
  await y.getByRole("button", { name: "Show YouTube for 15 minutes" }).click();
  step("a pause brings the feed back for a while", await until(async () => (await mode()) === "off" && await seen("ytd-rich-grid-renderer")) && (await valley()).pausedUntil > Date.now() + 14 * 6e4);
  const pop = await ctx.newPage(); await pop.setViewportSize({ width: 360, height: 560 }); await pop.goto(`chrome-extension://${id}/popup.html`);
  step("the popup says it's paused, and can resume", await until(async () => await pop.getByText("back to normal until").isVisible())); await pop.getByRole("button", { name: "Resume now" }).click();
  step("  resumed", await until(async () => (await mode()) === "quiet"));

  // The next day, and the days after: the rest of the bridge.
  const nextDay = async () => { await x.set({ ...(await valley()), last: ymd(1), settings: { filter: "until", still: false } }); };
  await nextDay(); await a.goto(app + "#today"); await a.reload();
  step("the next challenge opens", await until(async () => (await h1(a)) === "Stone, if there's time"));
  await pop.reload(); step("the popup offers it", await until(async () => await pop.getByRole("button", { name: "Study up first" }).isVisible() && await pop.getByRole("button", { name: "Go in blind" }).isVisible()));
  await playOne(a, valley); step("the second one ends with the only warning about trouble", await a.getByText("something goes wrong here, and there won't be time to study").isVisible());
  for (const _ of [3, 4]) { await nextDay(); await a.getByRole("button", { name: "Go in blind" }).waitFor(); await playOne(a, valley); }
  step("  which isn't repeated", !(await a.getByText("there won't be time to study").count()));
  await nextDay(); await a.getByRole("button", { name: "Go in blind" }).click(); await a.locator("#answer, input[name=answer]").first().waitFor(); await answer(a, await valley());
  await a.locator("#o-arch").check(); await a.fill("#why", "It lasts <b>longer</b>"); await a.getByRole("button", { name: "Decide", exact: true }).click(); await a.getByText("What's behind it").waitFor();
  step("deciding changes the valley, and is kept", (await valley()).world.built.bridge === "arch" && await a.getByText("“It lasts <b>longer</b>”").isVisible());
  step("  and there's something to try for real", await a.getByText("Paper bridge").isVisible());
  await a.getByRole("link", { name: "Research" }).click(); await a.locator("#t-pulley").click();
  step("the research page shows what's open, and what it teaches", await a.getByText("Half the force, twice the distance").isVisible() && await a.locator("#t-levee.closed").count() === 1 && await a.locator("#t-bridge.proven").count() === 1);
  await a.getByRole("button", { name: "Work on this" }).click();
  step("  and you can choose there, the evening before", await until(async () => (await valley()).active === "pulley" && await a.getByRole("button", { name: "Change your mind" }).isVisible()));
  // Trouble, as the popup and YouTube tell it.
  await x.set({ ...(await valley()), last: ymd(1), due: [{ id: "bridge", at: 5 }], settings: { filter: "until", still: false } });
  step("trouble comes without a warning", await until(async () => (await h1(a)) === "Something hit the bridge") && await a.getByText("The stone hardly has a mark on it").isVisible() && !(await a.getByRole("button", { name: "Study up first" }).count()));
  await pop.reload(); await y.goto("https://www.youtube.com/");
  step("  the popup and YouTube say so, and don't offer to study", await until(async () => await pop.getByRole("heading", { name: "Something hit the bridge" }).isVisible() && await y.getByRole("button", { name: "Go and see" }).isVisible()) && !(await pop.getByRole("button", { name: "Study up first" }).count()) && !(await y.getByRole("button", { name: "Study up first" }).count()));
  await playOne(a, valley, { right: false }); step("  not knowing breaks it", (await valley()).world.broken.bridge === 1 && (await h1(a)) === "It didn't hold");
  await nextDay(); await until(async () => (await h1(a)) === "Putting it right"); await playOne(a, valley, { blind: false });
  step("  and the next day puts it right", !(await valley()).world.broken.bridge && (await h1(a)) === "Standing again");
  // Changing settings that change the game.
  await a.getByRole("link", { name: "Settings" }).click(); await a.locator("#level-c").check(); await a.locator("#visits-yes").check();
  step("the level and visits can change at any time", await until(async () => { const s = await valley(); return s.level === "c" && s.visits; }));
  await a.goto(app + "#today"); await a.getByRole("link", { name: "Go and see them" }).click(); await a.locator("#reply-0").check(); await a.getByRole("button", { name: "Do this" }).click();
  await a.fill("#say", "I don't know."); await a.getByRole("button", { name: "Say it" }).click();
  step("a visit: a hard question, your own words, and a passage to think it over with", await until(() => a.getByText("Job 2:13").first().isVisible()) && await a.getByText("hasn't been read over by a pastor").isVisible() && (await valley()).notes[0].text === "I don't know.");
  await a.getByRole("button", { name: "Done", exact: true }).click(); await a.getByRole("link", { name: "Valley", exact: true }).click(); step("  kept in the notebook", await until(() => a.getByRole("heading", { name: "Notebook" }).isVisible()));
  await a.goto(app + "#settings");
  const code = await a.inputValue("#mine"); await a.getByRole("button", { name: "Erase my valley" }).click(); await a.getByRole("button", { name: "Yes" }).click();
  await until(async () => (await valley()).log.length === 0); const gone = (await valley()).log.length === 0;
  await a.goto(app + "#settings"); await a.fill("#theirs", code); await a.getByRole("button", { name: "Load this valley" }).click(); await a.getByRole("button", { name: "Yes" }).click();
  step("erase, then bring it back from its code", gone && await until(async () => (await valley()).log.length === 7));
  step("no errors on any page", x.errors.length === 0, x.errors.slice(0, 4));
  await ctx.close();
}

// ---------------------------------------------------------------- all of spring, through the page itself
async function spring() {
  console.log("\nA whole spring");
  await Promise.all([["m", 1], ["h", 2], ["c", 3]].map(async ([level, k]) => {
    const w = await serve(path.join(daily, "extension")), b = await chromium.launch(), p = await b.newPage({ viewport: { width: 1100, height: 760 }, reducedMotion: "reduce" }), errors = []; p.on("pageerror", e => errors.push(e.message)); p.on("console", m => m.type() === "error" && errors.push(m.text()));
    let day = new Date(2027, 2, 1, 9).getTime(), n = 0; const kinds = {};
    await p.clock.install({ time: day }); await p.goto(w.url + "app.html"); await begin(p, level, k === 3 ? "yes" : "no"); await p.evaluate(() => { location.hash = "#settings"; }); await p.locator("#still-true").check(); await p.evaluate(() => { location.hash = "#today"; });
    while (n < 130) {
      if (await p.getByRole("heading", { name: "Play spring again" }).count()) break;
      const kind = await playOne(p, () => kept(p), { blind: n % 3 === 0, right: (n * 7 + k) % 6 !== 0, pick: n + k, option: n + k }); kinds[kind] = (kinds[kind] || 0) + 1; n++;
      if (/undefined|NaN|\[object/.test(await p.textContent("main"))) errors.push("challenge " + n + ": " + await p.textContent("main"));
      if (n % 10 === 0) for (const page of ["#research", "#valley", "#settings", "#today"]) { await p.evaluate(h => { location.hash = h; }, page); await p.locator("h1").waitFor(); }
      await p.clock.setSystemTime(day += 864e5); await p.clock.runFor(20500);
      await p.locator("input[name=tech]").first().or(p.getByRole("button", { name: /Go in blind|Do something|Begin spring again/ })).first().waitFor();
    }
    const s = await kept(p), all = await p.evaluate(s => AimEngine.ended(s), s);
    step(`every challenge of spring can be played, ${{ m: "middle school", h: "high school", c: "college" }[level]}`, all && Object.keys(s.world.built).length === 15 && s.log.length === n && kinds.trouble > 10, { n, kinds, built: Object.keys(s.world.built).length });
    await p.getByRole("button", { name: "Begin spring again" }).click(); await p.locator("input[name=tech]").first().waitFor(); await p.getByRole("link", { name: "Valley", exact: true }).click();
    step("  and begun again, with the old valley kept", await until(async () => await p.locator(".shelf figure").count() === 1 && (await kept(p)).round === 1)); step("  without an error", errors.length === 0, errors.slice(0, 3));
    await b.close(); w.s.close();
  }));
}

// ---------------------------------------------------------------- the website, alone and with the extension
async function site() {
  console.log("\nThe website");
  let ok = true; try { execFileSync(process.execPath, [path.join(daily, "tools/build.mjs"), "--check"], { stdio: "pipe" }); } catch { ok = false; }
  // A copy that --site was used on is fine too: only the extension's own files have to match.
  step("its copy of the app and the download are up to date", ok, "run node daily/tools/build.mjs");
  const w = await serve(path.join(daily, "site")), b = await chromium.launch(), outside = [];
  const c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), errors = [];
  p.on("pageerror", e => errors.push(e.message)); p.on("request", r => { if (!r.url().startsWith(w.url)) outside.push(r.url()); });
  for (const u of ["", "privacy.html", "play/"]) { await p.goto(w.url + u); await wait(300); step(`/${u} fits a phone`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
  await begin(p); await p.getByRole("heading", { name: "What should we" }).waitFor(); await playOne(p, () => kept(p));
  step("today's challenge can be played on the website", (await h1(p)) === "That's right");
  await p.reload(); step("  and is kept there", await until(async () => (await h1(p)) === "That's right"));
  for (const u of ["#today", "#research", "#valley", "#settings"]) { await p.goto(w.url + "play/" + u); await wait(150); step(`  ${u.slice(1)} fits a phone`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); }
  // Movement: people walk about, unless the setting or the computer says not to.
  const moves = async q => { await q.evaluate(() => scrollTo(0, 0)); // out of sight, it rests
     const at = () => q.evaluate(() => [...document.querySelectorAll("#picture svg:last-of-type .aimv-a")].map(n => getComputedStyle(n).transform).join()); await until(async () => (await q.locator("#picture svg").count()) === 1); await wait(1700); const one = await at(); await wait(900); return one !== await at(); };
  const alive = await moves(p); await p.goto(w.url + "play/#settings"); await p.locator("#still-true").check(); const held = !(await moves(p)); await p.reload(); step("the valley moves, until you ask it to keep still", alive && held && !(await moves(p)) && await p.locator("#still-true").isChecked());
  await p.locator("#still-false").check(); const again = await moves(p); await p.emulateMedia({ reducedMotion: "reduce" }); step("  and it keeps still for reduced motion", again && !(await moves(p))); await p.emulateMedia({ reducedMotion: "no-preference" });
  await p.goto(w.url); step("  and the front page shows it", (await p.textContent("#play")) === "Carry on in your valley");
  step("the filter example hides what's off topic", await p.locator("#results li:not(.hidden)").count() === 3); await p.locator("#filter").uncheck(); step("  and shows it when it's off", await p.locator("#results li").count() === 5);
  for (const h of await p.locator("a[href]").evaluateAll(l => [...new Set(l.map(a => a.href.split("#")[0]))])) { const r = await p.request.get(h); if (!r.ok()) step("link: " + h, false); }
  step("every link and file is there, and nothing loads from anywhere else", w.missing.length === 0 && outside.length === 0 && errors.length === 0, [w.missing, outside, errors]);
  await b.close();

  console.log("\nThe website and the extension together");
  // A build for this address, in a copy, so the real site/ isn't touched.
  const copy = tmp("linked"); for (const f of ["extension", "site", "tools"]) fs.cpSync(path.join(daily, f), path.join(copy, f), { recursive: true });
  const w2 = await serve(path.join(copy, "site"));
  execFileSync(process.execPath, [path.join(copy, "tools/build.mjs"), "--site", w2.url]);
  const un = tmp("zip"); execFileSync("unzip", ["-q", path.join(copy, "site/download/aim-daily.zip"), "-d", un]);
  const x = await withExtension(path.join(un, "aim-daily")), q = await x.ctx.newPage();
  await q.goto(w2.url); await q.evaluate(async () => { // someone who'd already played here for two days
    const E = AimEngine; let s = E.fresh("site"); for (const d of [1, 2]) { const at = { now: new Date(2026, 0, d, 12).getTime(), today: `2026-01-0${d}` }; if (d === 1) { s = E.act(s, { do: "begin", level: "m" }, at).state; s = E.act(s, { do: "choose", id: "bridge" }, at).state; } s = E.act(s, { do: "blind" }, at).state; const t = E.testFor(s, s.now); s = E.act(s, { do: "answer", value: t.options.findIndex(o => o.ok) }, at).state; }
    localStorage.setItem("aimCampaign", JSON.stringify(s)); });
  await q.goto(w2.url + "play/");
  step("the downloaded extension picks up the valley you'd started on the website", await until(async () => (await x.valley())?.log.length === 2) && await until(async () => (await h1(q)) === "What pulls, what pushes"));
  await playOne(q, x.valley);
  step("a challenge played on the website is played in the extension", (await x.valley()).log.length === 3);
  await x.set({ ...(await x.valley()), last: "2026-01-04" });
  step("  and the page keeps up with the extension", await until(async () => (await h1(q)) === "The gate and the roof"));
  await q.goto(w2.url + "play/#settings"); step("  the filter can be set from the website", await q.locator("#f-until").isChecked());
  step("no errors", x.errors.length === 0, x.errors.slice(0, 4));
  await x.ctx.close(); w.s.close(); w2.s.close();
}

// ---------------------------------------------------------------- accessibility
async function a11y() {
  console.log("\nAccessibility (axe-core, WCAG 2.1 A and AA)");
  const src = fs.readFileSync(process.env.AXE || require.resolve("axe-core/axe.min.js"), "utf8");
  await Promise.all(["light", "dark"].map(async scheme => {
    const w = await serve(path.join(daily, "site")), b = await chromium.launch(), c = await b.newContext({ colorScheme: scheme, viewport: { width: 1280, height: 800 } }), p = await c.newPage();
    const check = async (name, page = p) => { const v = await page.evaluate(async s => { if (!window.axe) (0, eval)(s); return (await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] })).violations.map(v => v.id + ": " + v.nodes.slice(0, 3).map(n => n.target.join(" ") + " " + (n.any[0]?.message || "")).join("; ")); }, src); step(`${name}, ${scheme}`, v.length === 0, v); };
    await p.goto(w.url); await wait(400); await check("front page"); await p.goto(w.url + "privacy.html"); await check("privacy");
    const see = async (name, hash = "") => { await p.goto(w.url + "play/" + hash); await p.reload(); await p.waitForSelector("h1"); await wait(250); await check(name); };
    await see("the beginning"); await begin(p, "h", "yes"); await p.locator("#tech-clock").waitFor(); await check("choosing");
    await p.locator("#tech-clock").check(); await p.getByRole("button", { name: "Work on this" }).click(); await p.getByRole("button", { name: "Study up first" }).waitFor(); await check("the story");
    await p.getByRole("button", { name: "Study up first" }).click(); await p.getByRole("button", { name: "I'm ready" }).waitFor(); await check("studying");
    // Then somebody's saved game, partway through, put at each kind of moment.
    const put = (script, arg) => p.evaluate(([body, arg]) => { const E = AimEngine, d = back => { const t = new Date(Date.now() - back * 864e5); return { now: +t, today: E.dateOf(+t) }; }; const solve = t => (t.kind === "pick" ? t.options.findIndex(o => o.ok) : t.kind === "order" ? t.items.map((_, i) => i) : t.answer);
      let s = E.act(E.fresh("axe"), { do: "begin", level: "h", visits: true }, d(99)).state, k = 60; const go = (m, at = d(k)) => { const r = E.act(s, m, at); if (r.error) throw Error(m.do + ": " + r.error); s = r.state; };
      const one = (right = true) => { const c = E.next(s, d(k).today); if (c.kind === "choose") go({ do: "choose", id: E.open(s)[0] }); go({ do: "blind" }); const t = E.testFor(s, s.now); if (right) go({ do: "answer", value: solve(t) }); else { const w = t.kind === "pick" ? t.options.map((_, i) => i).filter(i => !t.options[i].ok) : [t.answer * 3 + 9, t.answer * 4 + 9]; go({ do: "answer", value: w[0] }); go({ do: "answer", value: w[1] }); } if (s.now) go({ do: "decide", option: E.optionsFor(s, s.now.id)[1].id, why: "Because." }); k--; };
      const done = new Function("E", "one", "now", "arg", body)(E, one, () => ({ s, c: E.next(s, d(k).today) }), arg); s.last = done === "today" ? d(0).today : d(1).today; localStorage.setItem("aimCampaign", JSON.stringify(s)); }, [script, arg]);
    const kinds = { pick: 0, order: 0, dial: 0 };
    for (const kind of Object.keys(kinds)) { await put(`const s = now().s; for (const u of E.units().filter(u => u.kind === "tech")) for (const l of E.LEVELS) for (let i = 0; i < 4; i++) { const q = E.questionAt(u.id + "." + i, l); if (q.kind === arg) { s.active = u.id; s.levels[u.id] = l; for (let j = 0; j < i; j++) s.log.push({ r: 0, kind: "part", id: u.id, part: j, lv: l, q: u.id + "." + j, date: "2026-01-01", mode: "study", right: true, tries: 1, before: [1, 1, 1, 1, null], after: [1, 1, 1, 1, null], lines: [] }); return; } }`, kind); await p.reload(); await p.getByRole("button", { name: "Go in blind" }).click(); await p.waitForSelector("main form"); await check("a question: " + kind); }
    await put("while (now().c.kind !== 'trouble') one();"); await see("trouble"); await p.getByRole("button", { name: "Do something" }).click(); await p.waitForSelector("main form"); await check("a question: number");
    await put("while (now().c.kind !== 'trouble') one(); one(false); return 'today'"); await see("the result, broken"); await see("research", "#research"); await p.locator(".topics summary").first().click(); await check("research, later seasons"); await see("visiting", "#visit"); await p.locator("#reply-1").check(); await p.getByRole("button", { name: "Do this" }).click(); await p.fill("#say", "I really don't know."); await check("what you say"); await p.getByRole("button", { name: "Say it" }).click(); await p.locator("blockquote").first().waitFor(); await p.locator(".others summary").click(); await check("a passage");
    await see("your valley", "#valley"); await p.locator(".log button").first().click(); await wait(200); await check("your valley, one open"); await see("settings", "#settings");
    await put("while (now().c.id !== 'govern' || now().c.part !== 1) one(); one(); return 'today'"); await see("the council's result");
    await put("while (!now().s.world.built.road) one(); return 'today'"); await see("the end of spring"); await see("research, at the end", "#research");
    await put("const u = () => now().c; while (!(u().kind === 'part' && u().part === 4 && now().s.world.coins != null)) one(); now().s.now = { ...u(), phase: 'decide', mode: 'blind', seen: false, tried: [1], test: { right: true, tries: 1 } };"); await see("deciding");
    await b.close(); w.s.close();
  }));
}
if (!only || only === "extension") await extension();
if (!only || only === "spring") await spring();
if (!only || only === "site") await site();
if (!only || only === "a11y") await a11y();
console.log(failed ? `\n${failed} failed.` : "\nAll passed.");
