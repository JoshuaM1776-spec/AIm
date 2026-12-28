// Accessibility: axe-core's WCAG 2.1 A/AA and best-practice rules on Aim's own pages (with an aim, a
// plan and a lesson in them) and on what Aim adds to YouTube (the homepage scene, its menu and Break,
// the watch page's panel), on a stand-in youtube.com.
// Run: node tests/a11y.test.mjs   (needs Playwright and axe-core: npm i -g playwright axe-core)
// Optional: PLAYWRIGHT=/path/to/playwright CHROMIUM_PATH=/path/to/chrome
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const AXE = require.resolve("axe-core/axe.min.js");
const root = fileURLToPath(new URL("..", import.meta.url));
// A copy of Aim with Plus switched off and axe inside it: Aim's pages only run their own scripts.
const EXT = fs.mkdtempSync(path.join(os.tmpdir(), "aim-a11y-"));
for (const f of fs.readdirSync(root)) if (!["tests", "supabase", "docs", "tools", "site", "web", ".git", "real-youtube-report"].includes(f)) fs.cpSync(path.join(root, f), path.join(EXT, f), { recursive: true });
fs.writeFileSync(path.join(EXT, "config.js"), 'self.AIM_PLUS = { supabaseUrl: "", supabaseAnonKey: "" };');
fs.copyFileSync(AXE, path.join(EXT, "axe.min.js"));
const AXE_SRC = fs.readFileSync(AXE, "utf8");

const RULES = { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] },
  // A page's landmarks are YouTube's to set on youtube.com; Aim's pages are checked for them.
  rules: { region: { enabled: false } } };
let failed = 0;
const step = (name, violations) => {
  const ok = !violations.length;
  console.log(`${ok ? "  ok  " : "  FAIL"} ${name}`);
  for (const v of violations) {
    console.log(`         [${v.impact}] ${v.id}: ${v.help}`);
    for (const n of v.nodes.slice(0, 4)) console.log(`           ${n.target.join(" ")}  ${(n.any[0]?.message || n.all[0]?.message || n.none[0]?.message || "").slice(0, 150)}`);
  }
  if (!ok) failed++;
};

const page = (body, title = "YouTube") => `<!doctype html><html lang="en"><head><title>${title}</title></head><body><ytd-app>
<ytd-masthead><div id="end"></div></ytd-masthead>${body}</ytd-app></body></html>`;
const HOME = page(`<ytd-browse page-subtype="home"><div id="primary"><ytd-rich-grid-renderer>
  <ytd-rich-item-renderer><a href="/watch?v=v1">One</a></ytd-rich-item-renderer></ytd-rich-grid-renderer></div></ytd-browse>`);
const WATCH = id => page(`<ytd-watch-flexy video-id="${id}">
  <ytd-watch-metadata><h1 class="ytd-watch-metadata"><yt-formatted-string>Video ${id}</yt-formatted-string></h1>
  <div id="owner"><div id="channel-name"><a href="/@chan${id}">Chan ${id}</a></div></div></ytd-watch-metadata>
  <div id="movie_player"><video class="html5-main-video" src="data:video/mp4;base64," muted></video></div>
  <div id="secondary"><div id="related"></div></div></ytd-watch-flexy>`, `Video ${id} - YouTube`);

const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), "aim-a11y-user-")), {
  executablePath: process.env.CHROMIUM_PATH || undefined, headless: true,
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`]
});
await ctx.route(/^https:\/\/www\.youtube\.com\//, route => {
  const u = new URL(route.request().url());
  if (u.pathname === "/oembed") return route.fulfill({ contentType: "application/json", body: JSON.stringify({ title: "Video", author_name: "Chan", author_url: "https://www.youtube.com/@chan" }) });
  if (u.pathname.startsWith("/feeds/")) return route.fulfill({ status: 404, body: "" });
  route.fulfill({ contentType: "text/html", body: u.pathname === "/watch" ? WATCH(u.searchParams.get("v")) : HOME });
});
await ctx.route(/^https:\/\/(api\.anthropic\.com|i\.ytimg\.com)\//, r => r.abort());
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent("serviceworker");
const id = sw.url().split("/")[2];
await new Promise(r => setTimeout(r, 600));

// An aim with a video, and a plan with two lessons, the first one under way.
await sw.evaluate(() => serial(async () => {
  await startPurpose({ text: "how do jet engines work", search: "how do jet engines work" });
  const { purpose } = await chrome.storage.local.get("purpose");
  purpose.videos = [{ id: "jet1aaaaaaa", title: "How Jet Engines Work", channel: "Animagraffs", sec: 300, at: Date.now() }];
  purpose.usedSec = 600;
  await chrome.storage.local.set({ purpose });
  const r = await pathAdd({ interest: "Aviation", goal: "Earn a private pilot's license" });
  const lesson = (t, unit) => ({ title: t, kind: "understand", minutes: 20, success: `Explain ${t.toLowerCase()} in your own words.`, unit,
    plan: [{ do: "watch", title: "Lift", look: "", minutes: 8, search: "how wings make lift" }, { do: "try", title: "Paper wing", look: "Tilt a paper wing", minutes: 5 }, { do: "show", title: "Attempt", look: "", minutes: 3 }] });
  await pathPlanSave(r.path.id, { title: "Earn a private pilot's license", scope: "Ground knowledge.", measure: "Ground knowledge", confirm: "Confirm with your instructor.",
    units: [{ title: "How a plane flies", about: "Lift, drag", lessons: 2 }, { title: "Weather", about: "", lessons: 2 }], outside: [{ title: "FAA medical", after: 1, note: "" }],
    lessons: [lesson("How does a wing make lift?", 1), lesson("Why can a plane stall at any speed?", 1)] });
}));
const plan = (await sw.evaluate(() => pathsView()))[0];
const { purpose } = await sw.evaluate(() => chrome.storage.local.get("purpose"));

// ---------- Aim's own pages ----------
const PAGES = ["popup.html", "welcome.html", "targets.html", `aim.html?id=${encodeURIComponent(purpose.id)}`, "path.html", `path.html?id=${encodeURIComponent(plan.id)}`,
  "record.html", "options.html", "help.html", "plus.html", "pathways.html", "references.html", "channels.html", "signin.html"];
const errors = [];
for (const pg of PAGES) {
  const p = await ctx.newPage();
  p.on("pageerror", e => errors.push(`${pg}: ${e.message}`));
  await p.setViewportSize({ width: 1200, height: 900 });
  await p.goto(`chrome-extension://${id}/${pg}`);
  await p.waitForTimeout(900);
  await p.addScriptTag({ url: `chrome-extension://${id}/axe.min.js` });
  step(pg.split("?")[0] + (pg.includes("?") ? " (one)" : ""), (await p.evaluate(r => axe.run(document, r), RULES)).violations);
  await p.close();
}

// ---------- On YouTube: only what Aim adds is checked ----------
const yt = await ctx.newPage();
yt.on("pageerror", e => errors.push(`youtube: ${e.message}`));
await yt.setViewportSize({ width: 1300, height: 900 });
// The page's own title, language, landmarks and headings are YouTube's.
const YT_RULES = { ...RULES, rules: { ...RULES.rules, "landmark-one-main": { enabled: false }, "page-has-heading-one": { enabled: false },
  "document-title": { enabled: false }, "html-has-lang": { enabled: false }, "landmark-unique": { enabled: false } } };
const audit = async (name, include) => {
  await yt.waitForTimeout(500);
  if (!(await yt.evaluate(() => !!window.axe))) await yt.addScriptTag({ content: AXE_SRC });
  const found = await yt.evaluate(sel => document.querySelectorAll(sel).length, include);
  if (!found) return step(`${name} (not found: ${include})`, [{ id: "missing", impact: "n/a", help: "nothing to check", nodes: [] }]);
  step(name, (await yt.evaluate(([sel, r]) => axe.run(document.querySelectorAll(sel), r), [include, YT_RULES])).violations);
};
await yt.goto("https://www.youtube.com/");
await yt.waitForSelector("#wp-home", { timeout: 8000 }).catch(() => {});
await audit("YouTube's homepage scene", "#wp-home");
// The first-time tips: each one is checked, then passed.
for (let i = 0; i < 4 && (await yt.$(".wp-coach")); i++) {
  await audit(`a first-time tip (${i + 1})`, ".wp-coach");
  await yt.click(".wp-coach .wp-coach-next");
  await yt.waitForTimeout(300);
}
const covered = await yt.evaluate(() => document.querySelector("ytd-app").inert);
step("while the scene is up, YouTube's page under it is out of reach of the keyboard and screen readers", covered ? [] :
  [{ id: "not-inert", impact: "serious", help: "ytd-app should be inert under the scene", nodes: [] }]);
// The keyboard: Aim's menu opens with focus in it, and Escape puts focus back on the button.
await yt.focus("#wp-home .wp-scene-me");
await yt.keyboard.press("Enter");
await yt.waitForSelector(".wp-dropdown");
const inMenu = await yt.evaluate(() => !!document.activeElement?.closest(".wp-dropdown") &&
  document.querySelector("#wp-home .wp-scene-me").getAttribute("aria-expanded") === "true");
await audit("Aim's menu on the homepage", ".wp-dropdown");
await yt.keyboard.press("Escape");
const backOnButton = await yt.evaluate(() => !document.querySelector(".wp-dropdown") && document.activeElement === document.querySelector("#wp-home .wp-scene-me") &&
  document.activeElement.getAttribute("aria-expanded") === "false");
step("the menu from the keyboard: Enter opens it with focus inside, Escape closes it and focus is back on its button", inMenu && backOnButton ? [] :
  [{ id: "focus", impact: "serious", help: `focus in menu: ${inMenu}, back on button: ${backOnButton}`, nodes: [] }]);
// A dialog: announced as one, named by its title, focus inside, Tab kept inside, focus back after.
await yt.click("#wp-home .wp-scene-me");
await yt.click(".wp-dropdown .wp-dd-tool:has-text('Take a Break')");
await yt.waitForSelector(".wp-scrim [role=dialog]", { timeout: 4000 }).catch(() => {});
const dlg = await yt.evaluate(() => { const d = document.querySelector(".wp-scrim [role=dialog]"); return d && { modal: d.getAttribute("aria-modal"),
  named: !!(d.getAttribute("aria-labelledby") && document.getElementById(d.getAttribute("aria-labelledby"))?.textContent.trim()), focusIn: d.contains(document.activeElement) }; });
for (let i = 0; i < 25; i++) await yt.keyboard.press("Tab");
const stillIn = await yt.evaluate(() => !!document.activeElement?.closest(".wp-scrim"));
await audit("the Take a Break dialog", ".wp-scrim");
step("a dialog is announced as one, named by its title, with focus inside, and Tab stays in it", dlg?.modal === "true" && dlg.named && dlg.focusIn && stillIn ? [] :
  [{ id: "dialog", impact: "serious", help: JSON.stringify({ ...dlg, stillIn }), nodes: [] }]);
await yt.keyboard.press("Escape");
await yt.waitForTimeout(300);
// Continue (your plans and aims) and the Weekly Challenge's page.
await yt.click("#wp-home .wp-home-continue");
await yt.waitForSelector("#wp-home .wp-cl", { timeout: 4000 }).catch(() => {});
await audit("Continue: your plans and aims", "#wp-home");
await yt.goto("https://www.youtube.com/");
await yt.waitForSelector("#wp-home .wp-home-weekly", { timeout: 8000 }).catch(() => {});
await yt.click("#wp-home .wp-home-weekly");
await yt.waitForSelector("#wp-home .wp-wk-card", { timeout: 4000 }).catch(() => {});
await audit("the Weekly Challenge's page", "#wp-home");
await yt.goto("https://www.youtube.com/");
await yt.waitForSelector("#wp-home", { timeout: 8000 }).catch(() => {});
const brk = await yt.$("#wp-home .wp-scene-tab:has-text('Break')");
if (brk) { await brk.click(); await yt.waitForSelector("#wp-home .wp-home-break", { timeout: 4000 }).catch(() => {}); await audit("Break on the homepage", "#wp-home"); }
await yt.goto("https://www.youtube.com/watch?v=jet1aaaaaaa");
await yt.waitForSelector("#wp-aimpanel", { timeout: 8000 }).catch(() => {});
await audit("the panel beside a video", "#wp-aimpanel");
await audit("Aim's button in YouTube's bar (light theme)", "#wp-chip");
await yt.close();

console.log(errors.length ? `  FAIL page errors: ${errors.join(" | ")}` : "  ok   no page errors");
if (errors.length) failed++;
await ctx.close();
console.log(failed ? `${failed} failed` : "all passed");
process.exit(failed ? 1 : 0);
