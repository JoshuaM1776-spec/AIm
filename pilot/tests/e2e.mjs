// End-to-end checks against the built app (npm run build first), in Chromium at phone size.
// Run: node --experimental-strip-types --no-warnings tests/e2e.mjs [--shots <dir>]
//
// Covers the M1 acceptance checks that need a browser: a critical wrong choice stops the flight;
// resume after closing; keyboard-only answering; no sideways scroll at 360px; accessibility rules
// (axe: contrast, names, roles); grading through a mocked Claude runtime, a failing grader, and
// working offline.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import { extname, join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
import { RELEASE } from "../content/release.ts";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const here = dirname(fileURLToPath(import.meta.url));
const dist = join(here, "..", "dist");
const axePath = require.resolve("axe-core/axe.min.js");
const shotsArg = process.argv.indexOf("--shots");
const SHOTS = shotsArg > 0 ? process.argv[shotsArg + 1] : null;

const TYPES = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".json": "application/json", ".webmanifest": "application/manifest+json", ".png": "image/png" };
const server = createServer(async (req, res) => {
  const raw = decodeURIComponent(new URL(req.url, "http://x").pathname);
  const path = raw === "/" ? "/index.html" : raw;
  try {
    const body = await readFile(join(dist, path));
    res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream" });
    res.end(body);
  } catch { res.writeHead(404); res.end(); }
});
await new Promise(r => server.listen(0, r));
const URL_ = `http://localhost:${server.address().port}/`;

const browser = await chromium.launch();
const results = [];
async function check(name, fn) {
  try { await fn(); results.push(["ok", name]); console.log(`ok - ${name}`); }
  catch (e) { results.push(["FAIL", name, e]); console.log(`not ok - ${name}\n  ${String(e?.stack ?? e).split("\n").slice(0, 6).join("\n  ")}`); }
}

async function newPage(opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: "dark", ...opts.ctx });
  if (opts.init) await ctx.addInitScript(opts.init);
  // Google Fonts are optional: keep tests independent of the network.
  await ctx.route(/fonts\.(googleapis|gstatic)\.com/, r => r.abort());
  const page = await ctx.newPage();
  const errors = [];
  page.on("pageerror", e => errors.push(String(e)));
  page.on("console", m => { if (m.type() === "error" && !/fonts\.|Failed to load resource/.test(m.text())) errors.push(m.text()); });
  page.errors = errors;
  return { ctx, page };
}

async function record(page) {
  return page.evaluate(() => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith("aim-pilot:learner")) return JSON.parse(localStorage.getItem(k));
    }
    return null;
  });
}
async function state(page) {
  const r = await record(page);
  const id = r?.activeSession;
  const s = id ? r.sessions[id] : null;
  return { r, s };
}
const item = id => RELEASE.items.find(i => i.id === id);

async function onboard(page) {
  await page.goto(URL_);
  await page.getByRole("heading", { name: "Learn it by flying it." }).waitFor();
  const start = page.getByRole("button", { name: /Start Chapter 6/ });
  assert.equal(await start.isDisabled(), true, "can't start before accepting the boundaries");
  await page.getByLabel("I understand").check();
  await start.click();
  await page.getByRole("heading", { name: "The plan" }).waitFor();
}

const primary = page => page.locator(".panel .btn.primary").first();

/** One step, answering correctly or as told. `answers` maps item id → option/number. */
async function step(page, answers = {}) {
  const { s } = await state(page);
  if (!s) throw new Error("no session");
  switch (s.phase) {
    case "scene": case "outcome": case "feedback": case "checkpoint":
      await primary(page).click(); break;
    case "question": {
      if (s.mapping) { await page.locator('input[name="map"]').first().check(); await page.getByRole("button", { name: "Follow this option" }).click(); break; }
      const it = item(s.itemId);
      const want = answers[it.id];
      if (it.numeric) {
        await page.locator(`[id="n-${it.id}"]`).fill(String(want ?? it.numeric.answer));
      } else {
        await page.locator(`input[name="mode-${it.id}"][value="choice"]`).check().catch(() => undefined);
        await page.locator(`input[name="opt-${it.id}"][value="${want ?? it.key[0]}"]`).check();
      }
      await page.getByRole("button", { name: "Submit answer" }).click();
      break;
    }
    case "reflection": {
      if (await page.getByRole("button", { name: "Done checking" }).count()) { await page.getByRole("button", { name: "Done checking" }).click(); break; }
      await page.locator("#ref-t").fill("The valley narrows and the ceiling lowers, so I lose room to turn and the safe option behind me shrinks. Deciding early keeps it.");
      await page.getByRole("button", { name: "Submit explanation" }).click();
      break;
    }
    case "case": {
      for (let i = 0; i < 6; i++) { const nxt = page.getByRole("button", { name: /^Next:/ }); if (!(await nxt.count())) break; await nxt.click(); }
      await page.locator("#case-t").fill("I'd set the turn-back point before entering.");
      await primary(page).click();
      break;
    }
    default: throw new Error(`stuck at ${s.phase}`);
  }
  await page.waitForFunction(prev => {
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i);
      if (k.startsWith("aim-pilot:learner")) { const r = JSON.parse(localStorage.getItem(k)); const s = r.sessions[r.activeSession]; return s && JSON.stringify([s.phase, s.itemId, s.attemptIds.length, s.reflectionIds.length, s.mapping, s.caseDone]) !== prev; }
    }
    return false;
  }, JSON.stringify([s.phase, s.itemId, s.attemptIds.length, s.reflectionIds.length, s.mapping, s.caseDone]), { timeout: 10_000 });
}

async function playUntil(page, pred, answers = {}, max = 120) {
  for (let i = 0; i < max; i++) {
    const st = await state(page);
    if (pred(st)) return st;
    if (st.s?.done) throw new Error("session finished first");
    await step(page, answers);
  }
  throw new Error("too many steps");
}
const atItem = id => ({ s }) => s?.phase === "question" && s.itemId === id && !s.mapping;

async function axe(page, label) {
  await page.addScriptTag({ path: axePath });
  const r = await page.evaluate(async () => {
    // eslint-disable-next-line no-undef
    const res = await axe.run(document, { runOnly: ["wcag2a", "wcag2aa", "wcag21aa", "best-practice"], rules: { region: { enabled: false } } });
    return res.violations.map(v => ({ id: v.id, impact: v.impact, n: v.nodes.length, sample: v.nodes[0]?.target?.join(" ") + " :: " + (v.nodes[0]?.failureSummary ?? "").split("\n")[1] }));
  });
  const bad = r.filter(v => v.impact === "serious" || v.impact === "critical");
  if (r.length) console.log(`  axe ${label}: ${r.map(v => `${v.id}(${v.impact}×${v.n}) ${v.sample}`).join("\n    ")}`);
  assert.deepEqual(bad.map(v => v.id), [], `${label}: serious accessibility violations`);
}

async function noSideScroll(page, label) {
  const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  assert.ok(sw <= cw + 1, `${label}: page scrolls sideways (${sw} > ${cw})`);
}

async function shot(page, name) {
  if (!SHOTS) return;
  await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: false });
}

// ---------------------------------------------------------------------------------------------

await check("standalone: onboarding, a full chapter, critical stop, rewind, case and checkpoints", async () => {
  const { ctx, page } = await newPage();
  await onboard(page);
  await shot(page, "01-scene");
  await axe(page, "scene");
  await step(page); // scene → question
  await shot(page, "02-question");
  await axe(page, "question");
  await noSideScroll(page, "question");

  await playUntil(page, atItem("06.02-a"));
  await shot(page, "03-figure-question");
  await playUntil(page, atItem("06.04-a"));
  await step(page, { "06.04-a": "B" });
  await page.getByRole("alert").filter({ hasText: "Simulation stopped" }).waitFor();
  assert.equal(await page.locator(".art.frozen").count(), 1, "the after-state is frozen");
  await shot(page, "04-critical");
  await axe(page, "critical outcome");
  await step(page); // → reflection
  await step(page); // explanation, no grader here → pending
  await page.getByRole("heading", { name: "Your explanation is saved" }).waitFor();
  await shot(page, "05-pending-explanation");
  await step(page); // self-check → feedback
  await shot(page, "06-feedback");
  await axe(page, "feedback");
  let { s } = await state(page);
  assert.equal(s.phase, "feedback");
  const label = await primary(page).innerText();
  assert.match(label, /case|Rewind/i);
  await playUntil(page, ({ s }) => s.phase === "case");
  await shot(page, "07-case");
  await axe(page, "case");
  await playUntil(page, atItem("06.04-a"));
  assert.match(await page.locator(".banner.rewind").innerText(), /Rewound/);
  await playUntil(page, ({ s }) => s.done || s.phase === "complete");
  ({ s } = await state(page));
  assert.equal(s.done, true);
  assert.deepEqual(page.errors, [], "no script errors");
  await ctx.close();
});

await check("resume after closing: same question, same draft", async () => {
  const { ctx, page } = await newPage();
  await onboard(page);
  await playUntil(page, atItem("06.02-b"));
  await page.locator('input[name="mode-06.02-b"][value="typed"]').check();
  await page.locator('[id="t-06.02-b"]').fill("Three miles and 500 below, 1,000 above, 2,000 horizontal");
  await page.waitForTimeout(800); // the draft saves after a pause in typing
  await page.reload();
  await page.getByRole("tab", { name: "Flight" }).or(page.getByRole("link", { name: "Flight" })).first().click();
  await page.locator('[id="t-06.02-b"]').waitFor();
  assert.match(await page.locator('[id="t-06.02-b"]').inputValue(), /Three miles/);
  await ctx.close();
});

await check("keyboard only: answer a question and move on", async () => {
  const { ctx, page } = await newPage();
  await onboard(page);
  await primary(page).focus();
  await page.keyboard.press("Enter"); // scene → question
  await page.locator('input[name="opt-06.01-a"]').first().waitFor();
  await page.locator('input[name="opt-06.01-a"]').first().focus();
  await page.keyboard.press("ArrowDown"); // move to B
  await page.keyboard.press("ArrowUp");   // back to A
  await page.keyboard.press("Space");
  assert.equal(await page.locator('input[name="opt-06.01-a"][value="A"]').isChecked(), true);
  await page.keyboard.press("Enter"); // submits the form
  await page.locator(".outcome").waitFor();
  const focused = await page.evaluate(() => document.activeElement?.id);
  assert.equal(focused, "out-h", "focus moves to the new screen's heading");
  await ctx.close();
});

await check("small screens: no sideways scroll at 360px across screens", async () => {
  const { ctx, page } = await newPage({ ctx: { viewport: { width: 360, height: 740 } } });
  await onboard(page);
  await noSideScroll(page, "scene 360");
  await playUntil(page, atItem("06.02-a"));
  await noSideScroll(page, "figure question 360");
  for (const r of ["home", "review", "library", "preferences"]) {
    await page.goto(`${URL_}#${r}`);
    await page.waitForTimeout(150);
    await noSideScroll(page, `${r} 360`);
  }
  await ctx.close();
});

await check("other screens pass accessibility checks, dark and light", async () => {
  for (const scheme of ["dark", "light"]) {
    const { ctx, page } = await newPage({ ctx: { colorScheme: scheme, viewport: scheme === "light" ? { width: 720, height: 900 } : { width: 390, height: 844 } } });
    await onboard(page);
    await playUntil(page, atItem("06.02-a"), { "06.01-a": "B" });
    for (const r of ["home", "review", "library", "preferences"]) {
      await page.goto(`${URL_}#${r}`);
      await page.locator("main h1, main h2").first().waitFor();
      await axe(page, `${r} (${scheme})`);
      await shot(page, `10-${r}-${scheme}`);
    }
    await ctx.close();
  }
});

// A stand-in for the Claude artifact runtime: sample.json grades by reading the schema's enums,
// db keeps one document in memory, user has an id.
const MOCK = ({ mode }) => {
  const docs = new Map();
  const doc = path => ({
    async get() { return { exists: docs.has(path), data: () => docs.get(path) }; },
    async set(v) { docs.set(path, JSON.parse(JSON.stringify(v))); },
    async delete() { docs.delete(path); }
  });
  const sample = async () => { throw { code: "not_granted" }; };
  sample.json = async input => {
    window.__sampleCalls = (window.__sampleCalls ?? 0) + 1;
    if (mode === "down") throw { code: "rate_limited", message: "slow down" };
    await new Promise(r => setTimeout(r, 300)); // a slow network
    const schema = JSON.parse(input.slice(input.lastIndexOf("\n{") + 1));
    const crit = schema.properties.criteria.items.properties.id.enum;
    const opts = schema.properties.matched_option.enum.filter(o => o !== "none");
    const answer = /<learner_response>\n([\s\S]*?)\n<\/learner_response>/.exec(input)?.[1] ?? "";
    return {
      verdict: "correct", matched_option: opts[0] ?? "none",
      criteria: crit.map(id => ({ id, status: "met", quote: answer.split(" ").slice(0, 3).join(" ") })),
      misconceptions: [], unsafe_flags: [], cited_sources: [], feedback: "You named the key points.", next_question: "", escalate: false
    };
  };
  window.claude = { use: async name => name === "sample" ? sample : name === "db" ? { doc } : name === "user" ? { id: async () => "u1" } : null };
};

await check("artifact runtime: Claude grades typed answers and explanations; evidence follows", async () => {
  const { ctx, page } = await newPage({ init: `(${MOCK})({ mode: "up" })` });
  await onboard(page);
  await page.locator(".status.ready").waitFor();
  await playUntil(page, atItem("06.04-a"));
  await page.locator('input[name="mode-06.04-a"][value="typed"]').check();
  await page.locator('[id="t-06.04-a"]').fill("Turn around now toward the clear weather behind me.");
  await page.getByRole("button", { name: "Submit answer" }).click();
  await page.locator(".outcome").waitFor();
  await step(page); // → reflection
  await step(page); // graded explanation
  await page.locator(".feedback").waitFor();
  await shot(page, "08-graded-feedback");
  const { r } = await state(page);
  const kinds = r.evidence.filter(e => e.itemId === "06.04-a").map(e => e.kind).sort();
  assert.deepEqual(kinds, ["recall", "understanding"], `evidence ${kinds}`);
  assert.ok(await page.evaluate(() => window.__sampleCalls >= 2));
  await ctx.close();
});

await check("artifact runtime, grader failing: typed answers wait, nothing is marked wrong", async () => {
  const { ctx, page } = await newPage({ init: `(${MOCK})({ mode: "down" })` });
  await onboard(page);
  await playUntil(page, atItem("06.01-a"));
  await page.locator('input[name="mode-06.01-a"][value="typed"]').check();
  await page.locator('[id="t-06.01-a"]').fill("all available information about the flight");
  await page.getByRole("button", { name: "Submit answer" }).click();
  await page.getByRole("heading", { name: /closest to what you wrote/ }).waitFor();
  await shot(page, "09-mapping");
  const { r } = await state(page);
  assert.equal(r.attempts.at(-1).status, "pending");
  assert.equal(r.evidence.filter(e => e.itemId === "06.01-a").length, 0);
  await ctx.close();
});

await check("offline after load: the app keeps working and saving", async () => {
  const { ctx, page } = await newPage();
  await onboard(page);
  await ctx.setOffline(true);
  await playUntil(page, atItem("06.02-a"));
  await page.reload().catch(() => undefined); // offline reload fails without the service worker over http
  await ctx.setOffline(false);
  await page.goto(URL_ + "#flight");
  await page.locator('input[name="opt-06.02-a"]').first().waitFor();
  await ctx.close();
});

await browser.close();
server.close();
const failed = results.filter(r => r[0] === "FAIL");
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
