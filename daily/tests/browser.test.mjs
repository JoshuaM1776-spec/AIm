// Aim Daily in Chromium: the extension on stand-in YouTube pages, the website, the two sharing one valley,
// and axe-core's accessibility rules on all of it.
// Run: node daily/tests/browser.test.mjs [extension|site|a11y]   (all three, one after another, without a name)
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
  const valley = () => sw.evaluate(async () => (await chrome.storage.local.get("valley")).valley);
  const set = v => sw.evaluate(x => chrome.storage.local.set({ valley: x }), v);
  await until(async () => ctx.pages().some(p => p.url().includes("app.html")));
  return { ctx, sw, id, valley, set, errors };
}
function serve(dir) {
  const types = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".png": "image/png", ".woff2": "font/woff2", ".zip": "application/zip" }, missing = [];
  const s = http.createServer((q, r) => { let u = decodeURIComponent(q.url.split("?")[0]); if (u.endsWith("/")) u += "index.html"; fs.readFile(path.join(dir, u), (e, d) => { if (e) { missing.push(u); r.statusCode = 404; return r.end(); } r.setHeader("content-type", types[path.extname(u)] || "text/plain"); r.end(d); }); });
  return new Promise(ok => s.listen(0, "127.0.0.1", () => ok({ s, missing, url: `http://localhost:${s.address().port}/` })));
}
// Plays the day that's open, answering right.
async function playDay(p, { blind = true, choose = 0 } = {}) {
  await p.getByRole("button", { name: blind ? "Go in blind" : "Study up first" }).click();
  if (!blind) await p.getByRole("button", { name: "I'm ready" }).click();
  await p.waitForSelector("form");
  const kind = await p.evaluate(() => { const t = AimEngine.days().find(d => document.querySelector(".when").textContent === d.title).test; return { kind: t.kind, answer: t.answer, right: t.options?.findIndex(o => o.ok), items: t.items }; });
  if (kind.kind === "pick") await p.locator(`input[name=answer][value="${kind.right}"]`).check();
  else if (kind.kind === "number") await p.fill("#answer", String(kind.answer));
  else if (kind.kind === "dial") await p.locator("#angle").evaluate((n, v) => { n.value = v; n.dispatchEvent(new Event("input")); }, kind.answer);
  else for (let i = 0; i < kind.items.length; i++) for (;;) { const at = (await p.locator(".order li > span:first-child").allTextContents()).indexOf(kind.items[i]); if (at <= i) break; await p.locator(".order li").nth(at).getByRole("button", { name: /up$/ }).click(); }
  await p.locator("form button[type=submit]").click();
  await p.locator("input[name=option]").nth(choose).check();
  await p.getByRole("button", { name: "Decide", exact: true }).click();
  await p.getByText("What's behind it").or(p.getByText("The year in numbers")).waitFor();
}

// ---------------------------------------------------------------- the extension
async function extension() {
  console.log("\nThe extension");
  const x = await withExtension(path.join(daily, "extension")), { ctx, id, valley } = x, app = `chrome-extension://${id}/app.html`;
  const first = ctx.pages().find(p => p.url().includes("app.html"));
  step("installing it opens the first day", !!first && await until(async () => (await first.textContent("h1")) === "The bridge is gone"));
  await first.close();
  const y = await ctx.newPage(), mode = () => y.evaluate(() => document.documentElement.dataset.aimDaily), seen = s => y.locator(s).first().isVisible();
  await y.goto("https://www.youtube.com/");
  step("YouTube's homepage: the day instead of the feed", await until(async () => (await mode()) === "quiet" && await y.getByRole("heading", { name: "The bridge is gone" }).isVisible()) && !(await seen("ytd-rich-grid-renderer")) && !(await seen("#guideShorts")) && !(await seen("#miniShorts")));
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
  step("choosing to study is enough: YouTube keeps to the topics however you get there", await until(async () => (await mode()) === "strict" && !(await seen("#r-catvideo333")) && await seen("#r-trussvideo1")));
  await a.locator("summary").first().click();
  step("a topic opens with an answer in it", await until(async () => await a.getByText("leans into a diamond").isVisible()));
  const [r] = await Promise.all([ctx.waitForEvent("page"), a.getByRole("link", { name: "Watch on YouTube" }).first().click()]);
  await until(() => r.evaluate(() => document.documentElement.dataset.aimDaily === "strict")); await wait(300);
  const rs = s => r.locator(s).isVisible();
  step("studying: results off the topic are held back", await rs("#r-trussvideo1") && await rs("#r-archvideo22") && !(await rs("#r-catvideo333")) && !(await rs("#r-gamevideo44")) && await r.getByText("2 results that aren't").isVisible());
  await r.getByRole("button", { name: "Show them" }).click();
  step("  and one click shows them", await until(() => rs("#r-catvideo333")));
  await r.goto("https://www.youtube.com/watch?v=archvideo22");
  step("studying: a video on the topic plays", await until(() => r.evaluate(() => !document.querySelector("video").paused)) && (await wait(700), await r.locator('aim-daily[data-place="gate"]').count() === 0));
  step("  with the three topics beside it", await until(async () => await r.getByRole("link", { name: /Pushing and pulling/ }).isVisible()));
  await r.evaluate(() => { ytNav("/watch?v=catvideo333"); document.querySelector("video").play(); });
  const gate = r.getByText("Is this one part of today's study?");
  step("studying: one off the topic waits, and asks", await until(async () => await gate.isVisible() && await r.evaluate(() => document.querySelector("video").paused)));
  await r.evaluate(() => document.querySelector("video").play().catch(() => {})); await wait(200);
  step("  and can't be started behind the question", await r.evaluate(() => document.querySelector("video").paused));
  await r.getByRole("button", { name: "Yes, watch it" }).click();
  step("  yes means yes", await until(async () => !(await gate.isVisible()) && await r.evaluate(() => !document.querySelector("video").paused)) && await until(async () => (await valley()).allowed.includes("catvideo333")));

  await a.bringToFront(); await a.reload();
  step("the study page is where you left it after a reload", await until(async () => (await a.textContent("h1")) === "What to know first") && await a.locator(".tick.done").count() === 1);
  await a.getByRole("button", { name: "I'm ready" }).click(); await a.locator('input[name=answer][value="1"]').check(); await a.getByRole("button", { name: "Check" }).click();
  step("a wrong answer says why, and gives one more try", await until(() => a.getByText("The corner still turns around the nail").isVisible()) && await a.locator('input[value="1"]').isDisabled());
  await a.locator('input[value="0"]').check(); await a.getByRole("button", { name: "Try again" }).click();
  await a.locator("#o-arch").check(); await a.fill("#why", "It lasts <b>longer</b>"); await a.getByRole("button", { name: "Decide", exact: true }).click();
  await a.getByText("What's behind it").waitFor();
  const v = await valley();
  step("deciding changes the valley, and is kept", v.world.built.bridge === "arch" && v.log[0].mode === "study" && v.log[0].tries === 2 && v.world.people === 7 && await a.getByText("“It lasts <b>longer</b>”").isVisible());
  step("  what tomorrow is about, and nothing more today", await until(async () => await a.getByText("Dr. Halloran wants to know").isVisible() && !(await a.getByRole("button", { name: "Go in blind" }).count())));
  step("done for the day: YouTube is itself again, in the open tab, autoplay too", await until(async () => await r.evaluate(() => document.documentElement.dataset.aimDaily === "off" && document.querySelector(".ytp-autonav-toggle-button").getAttribute("aria-checked") === "true") && await rs("#related")));
  await y.goto("https://www.youtube.com/"); await wait(400);
  step("  and the feed is back", await seen("ytd-rich-grid-renderer") && await y.locator("aim-daily").count() === 0);

  await a.getByRole("button", { name: "Study for tomorrow" }).click();
  step("studying ahead works, but the day stays shut", await until(async () => await a.getByRole("heading", { name: "Get ready for tomorrow" }).isVisible() && await a.getByRole("button", { name: "I'm ready" }).count() === 0));
  await a.getByRole("button", { name: "Back to today" }).click();
  step("  and there's a way back", await until(async () => (await a.textContent("h1")) === "A stone arch"));

  await a.getByRole("link", { name: "Settings" }).click();
  await a.locator("#f-always").check();
  step("“Always” keeps YouTube quiet after the day is done", await until(async () => (await mode()) === "quiet" && await y.getByText("Nothing here to scroll").isVisible()));
  await y.getByRole("button", { name: "Show YouTube for 15 minutes" }).click();
  step("a pause brings the feed back for a while", await until(async () => (await mode()) === "off" && await seen("ytd-rich-grid-renderer")) && (await valley()).pausedUntil > Date.now() + 14 * 6e4);
  const pop = await ctx.newPage(); await pop.setViewportSize({ width: 360, height: 560 }); await pop.goto(`chrome-extension://${id}/popup.html`);
  step("the popup says it's paused, and can resume", await until(async () => await pop.getByText("back to normal until").isVisible())); await pop.getByRole("button", { name: "Resume now" }).click();
  step("  resumed", await until(async () => (await mode()) === "quiet"));

  // Yesterday's valley: the next day is open.
  await x.set({ ...(await valley()), last: "2026-01-01", settings: { filter: "until" } }); await a.goto(app + "#today"); await a.reload();
  step("the next day opens", await until(async () => (await a.textContent("h1")) === "A bucket and a watch"));
  await pop.reload(); step("the popup offers the day", await until(async () => await pop.getByRole("button", { name: "Study up first" }).isVisible() && await pop.getByRole("button", { name: "Go in blind" }).isVisible()));
  // A whole year through the page itself: every kind of question, every picture.
  let days = 1;
  while (days < 28) { await playDay(a, { blind: days % 2 === 0, choose: days % 3 }); days++; if (days < 28) { await x.set({ ...(await valley()), last: "2026-01-01" }); await until(async () => await a.getByRole("button", { name: "Go in blind" }).isVisible()); } }
  step("a whole year can be played, and ends", (await valley()).log.length === 28 && await a.getByRole("button", { name: "Begin the year again" }).isVisible());
  await a.getByRole("button", { name: "Begin the year again" }).click(); await a.goto(app + "#valley");
  step("starting again keeps the old valley on the shelf", await until(() => a.getByText(/^Year 1: /).isVisible()) && (await valley()).telling === 1);
  await a.goto(app + "#settings");
  const code = await a.inputValue("#mine"); await a.getByRole("button", { name: "Erase my valley" }).click(); await a.getByRole("button", { name: "Yes" }).click();
  await until(async () => (await valley()).log.length === 0); const gone = (await valley()).log.length === 0;
  await a.goto(app + "#settings"); await a.fill("#theirs", code); await a.getByRole("button", { name: "Load this valley" }).click(); await a.getByRole("button", { name: "Yes" }).click();
  step("erase, then bring it back from its code", gone && await until(async () => (await valley()).log.length === 28));
  step("no errors on any page", x.errors.length === 0, x.errors.slice(0, 4));
  await ctx.close();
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
  await playDay(p, { choose: 2 });
  step("today's challenge can be played on the website", await p.getByText("By the next evening you can walk across").isVisible());
  await p.reload(); step("  and is kept there", await until(async () => (await p.textContent("h1")) === "A rope footbridge"));
  // Movement: people walk about, unless the setting or the computer says not to.
  const moves = async q => { const at = () => q.evaluate(() => [...document.querySelectorAll("#picture svg:last-of-type .aimv-a")].map(n => getComputedStyle(n).transform).join()); await until(async () => (await q.locator("#picture svg").count()) === 1); await wait(1700); const one = await at(); await wait(900); return one !== await at(); };
  const alive = await moves(p); await p.goto(w.url + "play/#settings"); await p.locator("#still-true").check(); const kept = !(await moves(p)); await p.reload(); step("the valley moves, until you ask it to keep still", alive && kept && !(await moves(p)) && await p.locator("#still-true").isChecked());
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
    const E = AimEngine; let s = E.fresh("site"); for (const d of [1, 2]) { const at = { now: new Date(2026, 0, d, 12).getTime(), today: `2026-01-0${d}` }, day = E.nextDay(s), t = E.testFor(s, day); s = E.act(s, { do: "blind" }, at).state; s = E.act(s, { do: "answer", value: t.kind === "pick" ? t.options.findIndex(o => o.ok) : t.answer }, at).state; s = E.act(s, { do: "decide", option: day.decide.options[0].id }, at).state; }
    localStorage.setItem("aimDaily", JSON.stringify(s)); });
  await q.goto(w2.url + "play/");
  step("the downloaded extension picks up the valley you'd started on the website", await until(async () => (await x.valley())?.log.length === 2) && await until(async () => (await q.textContent("h1")) === "Five houses"));
  await playDay(q);
  step("a day played on the website is played in the extension", (await x.valley()).log.length === 3);
  await x.set({ ...(await x.valley()), last: "2026-01-04" });
  step("  and the page keeps up with the extension", await until(async () => (await q.textContent("h1")) === "What the wheat took"));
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
    // One day of each season, so every accent color is checked, and between them every kind of question.
    for (const [i, day] of [[0, "bridge"], [5, "clock"], [7, "mill"], [16, "cabbage"], [23, "ice"]]) {
      await p.goto(w.url + "play/"); await p.evaluate(n => { const E = AimEngine, s = E.fresh("a"); for (const d of E.days().slice(0, n)) { s.world.built[d.slot] = d.decide.options[0].id; s.log.push({ t: 0, id: d.id, date: "2026-01-01", mode: "study", right: true, tries: 1, opt: d.decide.options[0].id, why: "", before: [1, 1, 1, 1], after: [2, 2, 2, 2], lines: [{ from: "choice", text: "It worked.", effects: { food: 1, water: -1 } }] }); } if (n) s.last = "2026-01-01"; localStorage.setItem("aimDaily", JSON.stringify(s)); }, i);
      await p.reload(); await p.waitForSelector("h1"); await check(day + ": the story");
      await p.getByRole("button", { name: "Study up first" }).click(); await p.locator("summary").first().click(); await check(day + ": studying");
      await p.getByRole("button", { name: "I'm ready" }).click(); await p.waitForSelector("form"); await check(day + ": the question");
      await p.getByRole("button", { name: "Read the story again" }).count(); await p.goto(w.url + "play/");
      await p.evaluate(() => { const s = JSON.parse(localStorage.getItem("aimDaily")); s.now.phase = "decide"; s.now.test = { right: true, tries: 1 }; localStorage.setItem("aimDaily", JSON.stringify(s)); }); await p.reload(); await p.waitForSelector("#why"); await check(day + ": the decision");
      await p.locator("input[name=option]").first().check(); await p.getByRole("button", { name: "Decide", exact: true }).click(); await p.getByText("What's behind it").waitFor(); await wait(1100); await check(day + ": the result");
      if (i === 5) { await p.goto(w.url + "play/#valley"); await p.locator(".log button").first().click(); await wait(200); await check("your valley"); await p.goto(w.url + "play/#settings"); await wait(200); await check("settings"); }
    }
    await b.close(); w.s.close();
  }));
}
if (!only || only === "extension") await extension();
if (!only || only === "site") await site();
if (!only || only === "a11y") await a11y();
console.log(failed ? `\n${failed} failed.` : "\nAll passed.");
