// Tests for Aim's store.js against a fake chrome.storage with random async delays,
// so the races a real browser can produce actually happen here.
// Run: node tests/store.test.js
const fs = require("fs"), path = require("path"), vm = require("vm"), assert = require("assert");
// The shared pure helpers come first, as in background.js.
const SRC = ["content/guess-shared.js", "content/weekly-shared.js", "store.js"].map(f => fs.readFileSync(path.join(__dirname, "..", f), "utf8")).join("\n");
const MIN = 60 * 1000;

function makeEnv(initial = {}) {
  const local = JSON.parse(JSON.stringify(initial));
  const delay = () => new Promise(r => setTimeout(r, Math.random() * 4));
  const area = data => ({
    get: async k => { await delay(); const ks = k == null ? Object.keys(data) : [].concat(k);
      return JSON.parse(JSON.stringify(Object.fromEntries(ks.filter(x => x in data).map(x => [x, data[x]])))); },
    set: async o => { await delay(); Object.assign(data, JSON.parse(JSON.stringify(o))); },
    remove: async k => { await delay(); for (const x of [].concat(k)) delete data[x]; },
    clear: async () => { await delay(); for (const x of Object.keys(data)) delete data[x]; }
  });
  const chrome = { storage: { local: area(local), session: area({}) }, runtime: { getManifest: () => ({ name: "Aim", version: "0.0.test" }) } };
  const ctx = vm.createContext({ chrome, crypto, console, setTimeout });
  vm.runInContext(SRC, ctx);
  let clock = new Date(2026, 9, 16, 12, 0, 0).getTime();
  vm.runInContext("Date.now = () => __now(); const __RealDate = Date; Date = class extends __RealDate { constructor(...a) { super(...(a.length ? a : [__now()])); } static now() { return __now(); } };",
    Object.assign(ctx, { __now: () => clock }));
  const run = code => vm.runInContext(code, ctx);
  const env = { ctx, local, run, advance: ms => (clock += ms) };
  // One tick of `sec` seconds after letting that much time pass, optionally while a video plays.
  env.tick = async (sec = 10, video = null) => { env.advance(sec * 1000); return run(`recordTick(${sec}, ${JSON.stringify(video)})`); };
  env.ticks = async (n, sec = 10, video = null) => { let r; for (let i = 0; i < n; i++) r = await env.tick(sec, video); return r; };
  env.today = () => Object.values(local.usage).pop();
  return env;
}
const VIDEO = { id: "abc123", title: "Feeding a sourdough starter", channel: "Bread Co" };
const fresh = () => makeEnv({ schemaVersion: 5 });
const DEFAULTS = { homeCard: true, leisureMin: 60, graceMin: 15, totalMin: 0, purposeLimitMin: 0,
  hideShorts: true, hideRecs: true, hideFeeds: true, noAutoplay: true, strict: false, learnTopics: [], learnOff: [], learnShorts: false, librarianMemory: true, spacedReview: true, guessFirst: true, captions: false, myTopics: [] };

const tests = [];
const test = (name, fn) => tests.push([name, fn]);

// ---------- migrations ----------
test("migrates Waypoint 0.5 data all the way to v5", async () => {
  const env = makeEnv({
    schemaVersion: 1, level: "strict", homeCard: false, recMode: "hide",
    limits: { leisureMin: 60, totalMin: 90 },
    avoid: { "/@loud": { name: "Loud", action: "block" } },
    usage: { "2026-10-15": { leisure: 600, purposeful: 1200 } },
    session: { mode: "quick", purpose: "fix faucet", budgetMin: 15, usedSec: 120, path: [{ purpose: "fix faucet", at: 1 }], searches: ["faucet drip"] },
    sessions: [{ mode: "quick", purpose: "x", path: [] }, { mode: "explore", path: [], usedSec: 300 }],
    saved: [{ id: "abc" }], log: [{}], apiKey: "k"
  });
  await env.run("migrateStorage()");
  const d = env.local;
  assert.strictEqual(d.schemaVersion, 5);
  assert.deepStrictEqual(d.settings, { ...DEFAULTS, homeCard: false });
  assert.deepStrictEqual(d.avoid, { "/@loud": { name: "Loud", action: "hide" } });
  assert.deepStrictEqual(d.usage, { "2026-10-15": { purpose: 1800, leisure: 0, other: 0 } });
  assert.strictEqual(d.purpose.text, "fix faucet");
  assert.strictEqual(d.purpose.limitMin, null, "purposes have no timer by default");
  assert.deepStrictEqual(d.purpose.searches.map(s => s.q), ["faucet drip"]);
  assert.deepStrictEqual(d.history.map(h => h.type), ["purpose", "break"]);
  for (const k of ["session", "sessions", "level", "limits", "log", "homeCard"]) assert.ok(!(k in d), k + " should be removed");
  assert.deepStrictEqual(d.saved, [{ id: "abc" }]);
  assert.ok(!("apiKey" in d), "the personal API key is removed: Aim Free uses no AI");
  assert.deepStrictEqual(d.purpose.allowed, []);
});

test("migrates v2 (Focus/Explore) data: Explore becomes a break", async () => {
  const env = makeEnv({
    schemaVersion: 2, settings: { homeCard: true, recMode: "mark", hold: true, reminderMin: 45 },
    session: { mode: "explore", purpose: "", budgetMin: 30, usedSec: 600, startedAt: 5 },
    usage: { "2026-10-16": 900 }, sessions: [], reminderDay: "x"
  });
  await env.run("migrateStorage()");
  const d = env.local;
  assert.strictEqual(d.purpose, null);
  assert.strictEqual(d.brk.durationMin, 30);
  assert.strictEqual(d.brk.usedSec, 600);
  assert.ok(!("hold" in d.settings) && !("reminderMin" in d.settings));
  assert.ok(!("reminderDay" in d));
  await env.run("migrateStorage()"); // second run is a no-op
  assert.strictEqual(d.brk.durationMin, 30);
});

test("fresh install gets defaults", async () => {
  const env = makeEnv({});
  await env.run("migrateStorage()");
  assert.strictEqual(env.local.schemaVersion, 5);
  assert.deepStrictEqual(env.local.settings, DEFAULTS);
});

// ---------- purpose ----------
test("a purpose has no time limit by default and records searches and videos", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "learn sourdough", search: "sourdough starter" })`);
  await env.run(`addSearch("starter feeding ratio")`);
  const st = await env.ticks(6, 10, VIDEO);
  assert.strictEqual(st.purpose.limitMin, null);
  assert.strictEqual(st.stop, null);
  assert.deepStrictEqual(st.purpose.searches.map(s => s.q), ["sourdough starter", "starter feeding ratio"]);
  assert.strictEqual(st.purpose.videos.length, 1);
  assert.strictEqual(Math.round(st.purpose.videos[0].sec), 60);
  assert.strictEqual(Math.round(env.today().purpose), 60);
});

test("Change my aim sets the old aim aside, with its searches and videos, and starts fresh", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "learn sourdough", search: "sourdough starter", limitMin: 30 })`);
  await env.ticks(6, 10, { ...VIDEO, t: 95 });
  const r = await env.run(`pivotPurpose("fix my truck's AC", undefined, { id: "ac1", title: "AC recharge" })`);
  assert.strictEqual(r.purpose.text, "fix my truck's AC");
  assert.strictEqual(r.purpose.searches.length, 0, "the new aim starts fresh");
  assert.ok(r.purpose.allowed.some(v => v.id === "ac1"), "with the video that prompted it");
  assert.strictEqual(r.setAside, "learn sourdough");
  const parked = env.local.paused[0];
  assert.strictEqual(parked.text, "learn sourdough");
  assert.strictEqual(parked.videos.length, 1);
  assert.deepStrictEqual(parked.last, { id: VIDEO.id, title: VIDEO.title, t: 95, at: parked.last.at });
  assert.strictEqual(env.local.history.length, 0, "set aside, not finished");
});

test("resuming a set-aside aim restores it and returns to the video where you left off", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "learn sourdough", search: "sourdough starter" })`);
  await env.run(`allowVideos({ query: "sourdough starter", videos: [{ id: "abc123", title: "Feeding" }, { id: "zzz" }], lists: [] })`);
  await env.ticks(3, 10, { ...VIDEO, t: 412 });
  await env.run(`pausePurpose()`);
  assert.strictEqual(env.local.purpose, null);
  await env.run(`startPurpose({ text: "fix my truck's AC", search: "truck ac recharge" })`);
  const id = env.local.paused[0].id;
  const r = await env.run(`resumePurpose(${JSON.stringify(id)})`);
  assert.strictEqual(r.purpose.text, "learn sourdough");
  assert.strictEqual(r.purpose.searches[0].q, "sourdough starter");
  assert.strictEqual(r.purpose.allowed.length, 2, "what its searches found is still watchable");
  assert.strictEqual(r.url, "https://www.youtube.com/watch?v=abc123&t=412s");
  assert.deepStrictEqual(env.local.paused.map(p => p.text), ["fix my truck's AC"], "the aim you had is set aside in turn");
  // Resuming the current aim just says where to go.
  assert.strictEqual((await env.run(`resumePurpose(${JSON.stringify(r.purpose.id)})`)).url, r.url);
});

test("resuming without a video goes back to the last search; resuming ends a break", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "learn sourdough", search: "sourdough starter" })`);
  await env.run(`addSearch("starter feeding ratio")`);
  await env.run(`pausePurpose()`);
  await env.run(`startBreak({ minutes: 15 })`);
  const r = await env.run(`resumePurpose(${JSON.stringify(env.local.paused[0].id)})`);
  assert.strictEqual(r.url, "https://www.youtube.com/results?search_query=starter%20feeding%20ratio");
  assert.strictEqual(env.local.brk, null);
  assert.strictEqual(env.local.purpose.suspended, false);
});

test("a completed aim can be started again with its searches and watched videos", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "learn sourdough", search: "sourdough starter" })`);
  await env.ticks(3, 10, VIDEO);
  await env.run(`finishPurpose("yes")`);
  const done = env.local.history[0];
  const r = await env.run(`resumePurpose(${JSON.stringify(done.id)})`);
  assert.notStrictEqual(r.purpose.id, done.id, "a new aim");
  assert.strictEqual(r.purpose.text, "learn sourdough");
  assert.strictEqual(r.purpose.searches[0].q, "sourdough starter");
  assert.ok(r.purpose.allowed.some(v => v.id === VIDEO.id));
  assert.strictEqual(r.url, `https://www.youtube.com/watch?v=${VIDEO.id}`);
  assert.strictEqual(env.local.history.length, 1, "the finished record stays");
  assert.strictEqual((await env.run(`resumePurpose("nope")`)).result, "error");
});

test("set-aside aims: newest first, at most 20, removable, and searches never become aims", async () => {
  const env = fresh();
  for (let i = 0; i < 22; i++) await env.run(`startPurpose({ text: "target ${i}" })`);
  assert.strictEqual(env.local.paused.length, 20);
  assert.strictEqual(env.local.paused[0].text, "target 20");
  assert.deepStrictEqual(env.local.history.map(h => h.text), ["target 0"], "the oldest beyond 20 moves to history");
  await env.run(`dropPaused(${JSON.stringify(env.local.paused[0].id)})`);
  assert.strictEqual(env.local.paused.length, 19);
  // More searches on the same aim stay part of it.
  await env.run(`addSearch("spark plugs")`);
  await env.run(`addSearch("ignition coils")`);
  assert.strictEqual(env.local.paused.length, 19);
  assert.strictEqual(env.local.purpose.searches.length, 2);
});

test("study sessions: a plan on the aim, topic videos become watchable, watching and checks are recorded", async () => {
  const env = fresh();
  assert.strictEqual((await env.run(`startStudy({ title: "x", topics: [] })`)).result, "error", "needs an aim");
  await env.run(`startPurpose({ text: "Cellular respiration exam Friday" })`);
  const r = await env.run(`startStudy({ title: "Cellular respiration", topics: [
    { title: "Glycolysis", brief: "In the cytoplasm.", searches: ["glycolysis explained"] },
    { title: "Krebs cycle", brief: "In the mitochondria.", searches: ["krebs cycle explained", "citric acid cycle"] },
    { title: "", searches: ["dropped"] }], notes: "Unit 3" })`);
  assert.strictEqual(r.url, "https://www.youtube.com/results?search_query=glycolysis%20explained");
  const st = env.local.purpose.study;
  assert.deepStrictEqual(st.topics.map(t => t.title), ["Glycolysis", "Krebs cycle"]);
  assert.strictEqual((await env.run(`checkSearch("citric acid cycle")`)).fits, true, "topic searches are part of the aim");
  const t1 = st.topics[0].id;
  await env.run(`updateStudy({ topicId: ${JSON.stringify(t1)}, videos: [{ id: "gly1", title: "Glycolysis in 5 minutes", reason: "Short and clear" }] })`);
  assert.ok(env.local.purpose.allowed.some(v => v.id === "gly1"), "a topic's videos are watchable");
  await env.tick(10, { id: "gly1", title: "Glycolysis in 5 minutes", t: 30 });
  assert.deepStrictEqual(env.local.purpose.study.topics[0].watched, ["gly1"]);
  await env.run(`updateStudy({ topicId: ${JSON.stringify(t1)}, current: 1, check: { assessmentId: "a1", objectives: [
    { text: "Explain where glycolysis happens", status: "demonstrated" }, { text: "Explain its products", status: "bogus", search: "glycolysis products" }] } })`);
  const after = env.local.purpose.study;
  assert.strictEqual(after.current, 1);
  assert.deepStrictEqual(after.topics[0].check.objectives.map(o => o.status), ["demonstrated", "not_assessed"]);
  await env.run(`updateStudy({ end: true })`);
  assert.ok(env.local.purpose.study.endedAt, "ended, but kept for the summary");
  await env.tick(10, { id: "gly2", title: "x" });
  assert.deepStrictEqual(env.local.purpose.study.topics[0].watched, ["gly1"], "an ended session stops recording");
});

test("migrating to v5 adds the set-aside list and when the aim was last active", async () => {
  const env = makeEnv({ schemaVersion: 4, purpose: { id: "p1", text: "learn sourdough", startedAt: 1000, usedSec: 0, searches: [], videos: [], allowed: [] } });
  await env.run(`migrateStorage()`);
  assert.strictEqual(env.local.schemaVersion, 5);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(env.local.paused)), []);
  assert.strictEqual(env.local.purpose.lastActiveAt, 1000);
});

test("a pivot is never lost to a concurrent tick (serial queue)", async () => {
  for (let i = 0; i < 40; i++) {
    const env = fresh();
    await env.run(`startPurpose({ text: "learn sourdough" })`);
    env.advance(10000);
    await Promise.all([
      env.run(`serial(() => recordTick(10, null))`),
      env.run(`serial(() => pivotPurpose("understand gluten"))`),
      env.run(`serial(() => recordTick(10, null))`)
    ]);
    assert.strictEqual(env.local.purpose.text, "understand gluten", "iteration " + i);
  }
});

test("without the queue the same race does lose changes (sanity check)", async () => {
  let lost = 0;
  for (let i = 0; i < 40; i++) {
    const env = fresh();
    await env.run(`startPurpose({ text: "learn sourdough" })`);
    await Promise.all([env.run(`recordTick(10, null)`), env.run(`pivotPurpose("understand gluten")`)]);
    if (env.local.purpose.text !== "understand gluten") lost++;
  }
  assert.ok(lost > 0, "expected the unqueued race to lose at least one pivot");
});

test("two tabs ticking out of step count real time once", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "learn sourdough" })`);
  env.advance(1000);
  for (let i = 0; i < 30; i++) {
    await env.run("serial(() => recordTick(10, null))"); env.advance(3000);
    await env.run("serial(() => recordTick(10, null))"); env.advance(7000);
  }
  const used = env.local.purpose.usedSec;
  assert.ok(used >= 295 && used <= 305, "usedSec " + used);
  assert.ok(env.today().purpose >= 295 && env.today().purpose <= 305);
});

test("purpose time limit: time up, grace for the playing video, add 15 clears it", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "learn sourdough", limitMin: 1 })`);
  const st = await env.ticks(7, 10, VIDEO);
  assert.strictEqual(st.purpose.timeUp, true);
  assert.strictEqual(st.stop.kind, "purpose");
  assert.strictEqual(st.stop.videoId, VIDEO.id);
  assert.strictEqual(st.stop.graceEndsAt - st.stop.at, 15 * MIN);
  const r = await env.run(`setPurposeLimit({ add: 15 })`);
  assert.strictEqual(r.purpose.timeUp, false);
  assert.strictEqual(env.local.stop, null);
});

test("Done archives the purpose with its outcome and leaves a reflection", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "fix a leaking faucet", search: "faucet drip fix" })`);
  await env.ticks(3, 10, VIDEO);
  const r = await env.run(`finishPurpose("yes")`);
  assert.strictEqual(env.local.purpose, null);
  assert.strictEqual(env.local.history.length, 1);
  assert.strictEqual(env.local.history[0].outcome, "yes");
  assert.strictEqual(env.local.history[0].videos[0].id, VIDEO.id);
  assert.strictEqual(env.local.reflection.id, r.record.id);
  await env.run(`ratePurpose(${JSON.stringify(r.record.id)}, "partly")`);
  assert.strictEqual(env.local.history[0].outcome, "partly");
});

// ---------- breaks ----------
test("a break suspends the purpose, counts as leisure, and resumes the purpose after", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "learn sourdough" })`);
  await env.ticks(3);
  await env.run(`startBreak({ minutes: 15 })`);
  assert.strictEqual(env.local.purpose.suspended, true);
  await env.ticks(6, 10, VIDEO);
  assert.strictEqual(Math.round(env.local.purpose.usedSec), 30, "purpose time frozen during the break");
  assert.strictEqual(Math.round(env.today().leisure), 60);
  assert.strictEqual(env.local.brk.videos[0].id, VIDEO.id);
  await env.run(`endBreak()`);
  assert.strictEqual(env.local.brk, null);
  assert.strictEqual(env.local.purpose.suspended, false);
  assert.strictEqual(env.local.history[0].type, "break");
});

test("a break that runs out ends itself; the playing video gets the grace period", async () => {
  const env = fresh();
  await env.run(`startBreak({ minutes: 1 })`);
  const st = await env.ticks(7, 10, VIDEO);
  assert.strictEqual(st.brk, null);
  assert.strictEqual(st.stop.kind, "break");
  assert.strictEqual(st.stop.videoId, VIDEO.id);
  assert.strictEqual(st.stop.graceEndsAt - st.stop.at, 15 * MIN);
  await env.run(`clearStop()`);
  assert.strictEqual(env.local.stop, null);
});

test("no grace when nothing is playing, or when the grace period is set to 0", async () => {
  let env = fresh();
  await env.run(`startBreak({ minutes: 1 })`);
  let st = await env.ticks(7);
  assert.strictEqual(st.stop.videoId, null);
  env = makeEnv({ schemaVersion: 5, settings: { graceMin: 0 } });
  await env.run(`startBreak({ minutes: 1 })`);
  st = await env.ticks(7, 10, VIDEO);
  assert.strictEqual(st.stop.videoId, null);
});

test("the daily leisure allowance caps breaks and is a hard stop", async () => {
  const env = makeEnv({ schemaVersion: 5, settings: { leisureMin: 20 } });
  let r = await env.run(`startBreak({ minutes: 30 })`);
  assert.strictEqual(r.brk.durationMin, 20, "capped to what's left today");
  assert.strictEqual(r.capped, 20);
  await env.ticks(60, 10, VIDEO); // 10 minutes
  r = await env.run(`extendBreak(30)`);
  assert.strictEqual(r.result, "error", "the break already uses the whole allowance");
  assert.match(r.message, /No leisure time left/);
  const st = await env.ticks(70, 10, VIDEO); // past 20 minutes of leisure
  assert.strictEqual(st.brk, null);
  assert.ok(["leisure", "break"].includes(st.stop.kind));
  r = await env.run(`startBreak({ minutes: 15 })`);
  assert.strictEqual(r.result, "error");
  assert.match(r.message, /leisure time is used up/);
});

test("extending a break draws on the remaining allowance", async () => {
  const env = makeEnv({ schemaVersion: 5, settings: { leisureMin: 40 } });
  await env.run(`startBreak({ minutes: 15 })`);
  let r = await env.run(`extendBreak(15)`);
  assert.strictEqual(r.added, 15);
  r = await env.run(`extendBreak(15)`);
  assert.strictEqual(r.added, 10, "only 10 of the 40 minutes were left");
});

test("a one-video break has no timer, counts as leisure, and ends on request", async () => {
  const env = fresh();
  const r = await env.run(`startBreak({ oneVideoId: "abc123" })`);
  assert.strictEqual(r.brk.durationMin, null);
  assert.strictEqual(r.brk.oneVideoId, "abc123");
  const st = await env.ticks(30, 10, VIDEO);
  assert.ok(st.brk, "no timer to run out");
  assert.strictEqual(Math.round(env.today().leisure), 300);
  await env.run(`endBreak()`);
  assert.strictEqual(env.local.history[0].oneVideo, true);
});

test("starting a purpose ends the break", async () => {
  const env = fresh();
  await env.run(`startBreak({ minutes: 15 })`);
  await env.run(`startPurpose({ text: "learn sourdough" })`);
  assert.strictEqual(env.local.brk, null);
  assert.strictEqual(env.local.history[0].type, "break");
});

// ---------- daily total ----------
test("the daily YouTube total is a hard stop for the rest of the day", async () => {
  const env = makeEnv({ schemaVersion: 5, settings: { totalMin: 1 } });
  await env.run(`startPurpose({ text: "learn sourdough" })`);
  const st = await env.ticks(7, 10, VIDEO);
  assert.strictEqual(st.stop.kind, "total");
  assert.strictEqual(st.totalReached, true);
  await env.run(`clearStop()`);
  assert.strictEqual(env.local.stop.kind, "total", "can't be cleared today");
  assert.strictEqual((await env.run(`startBreak({ minutes: 15 })`)).result, "error");
  env.advance(24 * 60 * MIN);
  const next = await env.run(`getStatus()`);
  assert.strictEqual(next.stop, null, "a new day starts fresh");
  assert.strictEqual(next.totalReached, false);
});

test("idle time counts toward the daily total but not leisure or purpose", async () => {
  const env = fresh();
  await env.ticks(6);
  assert.deepStrictEqual(Object.values(env.today()).map(Math.round), [0, 0, 60]);
});

test("migrates v3 data: drops the API key and AI setting, gives the purpose an allowed list", async () => {
  const env = makeEnv({ schemaVersion: 3, apiKey: "sk-ant-x", model: "m", settings: { homeCard: true, recMode: "hide", leisureMin: 30 },
    purpose: { id: "p1", text: "learn sourdough", searches: [], videos: [], path: [] } });
  await env.run("migrateStorage()");
  const d = env.local;
  assert.strictEqual(d.schemaVersion, 5);
  assert.ok(!("apiKey" in d) && !("model" in d));
  assert.ok(!("recMode" in d.settings));
  assert.strictEqual(d.settings.leisureMin, 30, "other settings kept");
  assert.deepStrictEqual([d.purpose.allowed, d.purpose.allowedLists], [[], []]);
});

// ---------- what a purpose allows ----------
test("search results become what the purpose allows, without duplicates", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "learn sourdough", search: "sourdough starter" })`);
  await env.run(`allowVideos({ query: "sourdough starter", videos: [{ id: "v1", title: "A" }, { id: "v2", title: "B" }], lists: ["PL1"] })`);
  await env.run(`allowVideos({ query: "sourdough starter", videos: [{ id: "v2", title: "B" }, { id: "v3", title: "C" }], lists: ["PL1"] })`);
  assert.deepStrictEqual(env.local.purpose.allowed.map(v => v.id), ["v1", "v2", "v3"]);
  assert.deepStrictEqual(env.local.purpose.allowedLists, ["PL1"]);
  assert.strictEqual(env.local.purpose.allowed[0].q, "sourdough starter");
});

test("a result's length is kept, and filled in when YouTube shows it later", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "learn sourdough", search: "sourdough starter" })`);
  await env.run(`allowVideos({ query: "sourdough starter", videos: [{ id: "v1", title: "A", length: "12:34" }, { id: "v2", title: "", length: "" }, { id: "v3", title: "C", length: "LIVE" }], lists: [] })`);
  await env.run(`allowVideos({ query: "sourdough starter", videos: [{ id: "v2", title: "B", length: "1:02:03" }, { id: "v2", title: "B", length: "1:02:03" }], lists: [] })`);
  assert.deepStrictEqual(env.local.purpose.allowed.map(v => [v.id, v.title, v.length]), [["v1", "A", "12:34"], ["v2", "B", "1:02:03"], ["v3", "C", ""]]);
});

test("relax with a theme: a break that keeps its theme and the videos its searches found", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "Prepare for my flight review" })`);
  const r = await env.run(`startBreak({ minutes: 30, theme: { text: "Aviation engineering", note: "With your flight review in mind.", searches: ["how jet engines work", "aircraft design documentary"] } })`);
  assert.strictEqual(r.result, "applied");
  assert.strictEqual(env.local.brk.theme.text, "Aviation engineering");
  assert.strictEqual(env.local.brk.durationMin, 30);
  assert.strictEqual(env.local.purpose.suspended, true, "the aim waits, as with any break");
  await env.run(`addThemeVideos([{ id: "j1", title: "How a Jet Engine Works", length: "11:30" }, { id: "ad", title: "" }, { id: "j1", title: "How a Jet Engine Works" }])`);
  assert.deepStrictEqual(env.local.brk.theme.videos.map(v => [v.id, v.length]), [["j1", "11:30"]], "untitled (sponsored) entries and repeats are skipped");
  await env.run(`endBreak()`);
  assert.strictEqual(env.local.history.at(-1).theme, "Aviation engineering");
  const one = fresh();
  await one.run(`startBreak({ oneVideoId: "x", theme: { text: "Ignored" } })`);
  assert.strictEqual(one.local.brk.theme, null, "a one-video break has no theme");
});

test("notes stay with an aim: set aside, resumed, completed and started again", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "Research Gated Rentals before my call" })`);
  await env.run(`setTargetNotes("- Ask about occupancy")`);
  const id = env.local.purpose.id;
  await env.run(`pausePurpose()`);
  assert.strictEqual(env.local.paused[0].notes, "- Ask about occupancy");
  await env.run(`resumePurpose("${id}")`);
  assert.strictEqual(env.local.purpose.notes, "- Ask about occupancy");
  await env.run(`finishPurpose("yes")`);
  assert.strictEqual(env.local.history.at(-1).notes, "- Ask about occupancy");
  await env.run(`resumePurpose("${id}")`);
  assert.strictEqual(env.local.purpose.notes, "- Ask about occupancy", "starting a finished aim again brings its notes");
  assert.strictEqual((await env.run(`setTargetNotes("x")`)).result, "applied");
});

test("a purpose set from a video, or a pivot from one, includes that video", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "fix my faucet", video: { id: "f1", title: "Faucet fix" } })`);
  assert.deepStrictEqual(env.local.purpose.allowed.map(v => v.id), ["f1"]);
  await env.run(`pivotPurpose("replace a faucet cartridge", undefined, { id: "f2", title: "Cartridge" })`);
  assert.deepStrictEqual(env.local.purpose.allowed.map(v => v.id), ["f2"]);
  assert.deepStrictEqual(env.local.paused[0].allowed.map(v => v.id), ["f1"], "the first video stays with the set-aside aim");
});

test("word check: searches that share a meaningful word continue the purpose", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "learn how sourdough bread works", search: "sourdough starter" })`);
  const fits = async q => (await env.run(`checkSearch(${JSON.stringify(q)})`)).fits;
  assert.strictEqual(await fits("starter feeding ratio"), true, "shares 'starter' with an earlier search");
  assert.strictEqual(await fits("Sourdough Starters"), true, "case and plurals don't matter");
  assert.strictEqual(await fits("best gaming laptop 2026"), false);
  assert.strictEqual(await fits("how to make the best"), true, "nothing but filler: nothing to judge by");
  assert.strictEqual(await fits("breads of france"), true, "plural 'breads' matches 'bread'");
  await env.run(`startPurpose({ text: "fix a leaking faucet" })`);
  assert.strictEqual(await fits("faucet leaks under sink"), true);
  assert.strictEqual(await fits("kitchen tap washer"), false, "synonyms aren't known: Aim asks");
  await env.run(`startPurpose({ text: "improve my photography" })`);
  assert.strictEqual(await fits("photographic composition"), true, "shared five-letter start");
});

test("a video the searches didn't find still fits when it's from a channel you watched or plainly on topic", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "learn how sourdough bread works", search: "sourdough starter" })`);
  await env.run(`recordTick(20, { id: "w1", title: "Starter maintenance", channel: "The Bread Code" })`);
  const fits = async v => (await env.run(`checkVideo(${JSON.stringify(v)})`)).fits;
  assert.strictEqual(await fits({ id: "c1", title: "My oven tour", channel: "The Bread Code" }), true, "same channel as a video you watched for it");
  assert.strictEqual(await fits({ id: "t1", title: "Sourdough shaping for beginners", channel: "Someone" }), true, "title shares a word");
  assert.strictEqual(await fits({ id: "n1", title: "Best gaming laptop 2026", channel: "Tech Guy" }), false);
  assert.ok(env.local.purpose.allowed.some(v => v.id === "c1") && !env.local.purpose.allowed.some(v => v.id === "n1"), "what fits is allowed like a result");
  await env.run(`setSetting("strict", true)`);
  assert.strictEqual(await fits({ id: "t2", title: "Sourdough crumb", channel: "Someone" }), false, "strict mode: only what your searches found");
});

test("exploring: any video from the channels behind today's picks plays without asking; Go deeper makes it an aim", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "Exploring History", video: { id: "h1", title: "The fall of Rome", channel: "OverSimplified" },
    learn: { topic: "History", videos: [{ id: "h2", title: "Byzantium", channel: "Kings and Generals" }] } })`);
  const fits = async v => (await env.run(`checkVideo(${JSON.stringify(v)})`)).fits;
  assert.strictEqual(await fits({ id: "k9", title: "Battle of Hastings", channel: "Kings and Generals" }), true, "a channel from the picks");
  assert.strictEqual(await fits({ id: "z9", title: "Gaming setup tour", channel: "Tech Guy" }), false);
  await env.run(`refinePurpose("The fall of Rome", true)`);
  assert.strictEqual(env.local.purpose.text, "The fall of Rome");
  assert.ok(!env.local.purpose.learn && env.local.purpose.allowed.some(v => v.id === "h1"), "no longer exploring, same videos");
});

test("a set-aside study aim knows its next step: review first, then the next topic", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "Biology exam" })`);
  await env.run(`startStudy({ title: "Biology", topics: [{ title: "Glycolysis", brief: "", searches: ["glycolysis"] }, { title: "Krebs cycle", brief: "", searches: ["krebs cycle"] }] })`);
  let p = env.local.purpose;
  assert.deepStrictEqual(JSON.parse(JSON.stringify((await env.run(`studyProgress(${JSON.stringify(p)})`)).next)), { kind: "topic", title: "Glycolysis" });
  await env.run(`updateStudy({ topicId: ${JSON.stringify(p.study.topics[0].id)}, check: { assessmentId: "a1", objectives: [{ text: "Net ATP", status: "partial" }] } })`);
  p = env.local.purpose;
  assert.deepStrictEqual(JSON.parse(JSON.stringify((await env.run(`studyProgress(${JSON.stringify(p)})`)).next)), { kind: "review", title: "Glycolysis" });
});

test("talk: the session the librarian sees is titles, time and searches (captions are added in the browser, with Plus); explore or focus", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "Why did Rome fall", search: "fall of rome" })`);
  await env.run(`recordTick(30, { id: "r1", title: "The Fall of Rome", channel: "OverSimplified", t: 590, d: 600 })`);
  await env.run(`recordTick(5, { id: "r2", title: "A glance", channel: "X" })`);
  const t = JSON.parse(JSON.stringify(await env.run(`talkSession(null)`)));
  assert.strictEqual(t.mode, "focus");
  assert.deepStrictEqual(t.session.videos, [{ id: "r1", title: "The Fall of Rome", channel: "OverSimplified", minutes: 1, finished: true }], "a glance isn't part of it");
  assert.deepStrictEqual(t.session.searches, ["fall of rome"]);
  await env.run(`startPurpose({ text: "Exploring History", learn: { topic: "History", videos: [] } })`);
  assert.strictEqual((await env.run(`talkSession(null)`)).mode, "explore");
});

test("talk: memory is kept in this browser, forgotten one by one or all, and off means nothing new", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "Roman engineering" })`);
  await env.run(`memoryAdd([{ subject: "Roman concrete", idea: "Volcanic ash reacts with seawater and keeps strengthening", understood: "solid" }], "a1")`);
  await env.run(`memoryAdd([{ subject: "Roman concrete", idea: "Volcanic ash reacts with seawater and keeps strengthening", understood: "shaky" }], "a1")`);
  let list = await env.run(`memoryList()`);
  assert.strictEqual(list.length, 1, "the same idea again updates it");
  assert.strictEqual(list[0].understood, "shaky");
  env.local.memory[0].at = (await env.run("Date.now()")) - 10 * 864e5; // the test clock, not the real one
  const m = await env.run(`memoryMatch("How self-healing concrete works")`);
  assert.strictEqual(m?.subject, "Roman concrete", "a later video that shares its subject brings it back");
  await env.run(`memoryOffered(${JSON.stringify(m.id)})`);
  assert.strictEqual(await env.run(`memoryMatch("Roman concrete secrets")`), null, "at most once a day");
  assert.strictEqual((await env.run(`memoryFor(null)`)).length, 1, "related memories go along with a conversation");
  await env.run(`setSetting("librarianMemory", false)`);
  await env.run(`memoryAdd([{ subject: "Aqueducts", idea: "Gravity and a tiny slope", understood: "solid" }], "a2")`);
  assert.strictEqual((await env.run(`memoryList()`)).length, 1, "off: nothing new is kept");
  await env.run(`memoryForget(${JSON.stringify(list[0].id)})`);
  assert.strictEqual((await env.run(`memoryList()`)).length, 0);
});

test("talk: Explore invitations wait for a real session, come once per session, and back off after Maybe later", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "Exploring Space", learn: { topic: "Space", videos: [] } })`);
  const id = env.local.purpose.id;
  const offer = async () => (await env.run(`talkOffer(${JSON.stringify(id)})`)).offer;
  assert.strictEqual(await offer(), false, "nothing watched yet");
  env.local.purpose.videos = ["s1", "s2", "s3"].map(v => ({ id: v, title: v, channel: "NASA", sec: 90, at: Date.now() }));
  assert.strictEqual(await offer(), true, "three videos in");
  await env.run(`talkOffered({ aimId: ${JSON.stringify(id)}, answer: "shown" })`);
  assert.strictEqual(await offer(), false, "once per session");
  await env.run(`talkOffered({ aimId: ${JSON.stringify(id)}, answer: "later" })`);
  assert.strictEqual(env.local.talk.wait, 2 * 864e5, "Maybe later doubles the wait");
  await env.run(`talkOffered({ aimId: ${JSON.stringify(id)}, answer: "replied" })`);
  assert.strictEqual(env.local.talk.wait, 864e5, "answering resets it");
});

test("talk: what a conversation showed about study topics becomes their check", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "Biology exam" })`);
  await env.run(`startStudy({ title: "Biology", topics: [{ title: "Glycolysis", brief: "", searches: ["glycolysis"] }, { title: "Krebs cycle", brief: "", searches: ["krebs"] }] })`);
  const id = env.local.purpose.id;
  await env.run(`talkMarks(${JSON.stringify(id)}, [{ topic: "Glycolysis", status: "partial" }, { topic: "Unknown", status: "demonstrated" }])`);
  const t = env.local.purpose.study.topics;
  assert.strictEqual(t[0].check.objectives[0].status, "partial");
  assert.ok(!t[1].check, "only topics it talked about");
  assert.deepStrictEqual(JSON.parse(JSON.stringify((await env.run(`studyProgress(${JSON.stringify(env.local.purpose)})`)).next)), { kind: "review", title: "Glycolysis" });
});

test("your understanding: a learning aim's map, explored by watching, explained only by what you say, then put together", async () => {
  const env = fresh();
  const parts = [{ title: "Political instability", brief: "Civil wars and short reigns.", search: "roman political instability crisis third century" },
    { title: "Economic pressures", brief: "Coins, taxes, trade.", search: "roman economy decline" },
    { title: "Military challenges", brief: "Armies loyal to generals.", search: "roman army late empire" }];
  await env.run(`applyLibrarian({ request: "why did rome fall", answer: { target: "Why the Western Roman Empire fell", kind: "learn", note: "", searches: ["fall of rome"], parts: ${JSON.stringify(parts)} } })`);
  let p = env.local.purpose;
  assert.deepStrictEqual(p.map.parts.map(x => [x.title, x.status]), parts.map(x => [x.title, "new"]));
  assert.strictEqual((await env.run(`checkSearch("roman economy decline")`)).fits, true, "a part's search is part of the aim");
  // Watching a minute of a video on the economy: Explored. A glance doesn't count.
  await env.run(`allowVideos({ query: "roman economy decline", videos: [{ id: "e1", title: "Why Rome ran out of money", channel: "X" }] })`);
  env.local.purpose.videos.push({ id: "e1", title: "Why Rome ran out of money", channel: "X", sec: 55, at: Date.now() });
  await env.run(`recordTick(10, { id: "e1", title: "Why Rome ran out of money", channel: "X" })`);
  p = env.local.purpose;
  assert.strictEqual(p.map.parts[1].status, "explored", "found by that part's search, watched a minute");
  assert.strictEqual(p.map.parts[0].status, "new");
  // Only what you say moves a part further.
  await env.run(`talkMarks(${JSON.stringify(p.id)}, [{ topic: "Political instability", status: "demonstrated" }, { topic: "Economic pressures", status: "partial" }])`);
  p = env.local.purpose;
  assert.deepStrictEqual(p.map.parts.map(x => x.status), ["explained", "partial", "new"]);
  assert.strictEqual((await env.run(`talkSession(null)`)).ready, false, "two parts explained needed");
  await env.run(`talkMarks(${JSON.stringify(p.id)}, [{ topic: "Military challenges", status: "demonstrated" }])`);
  const t = await env.run(`talkSession(null)`);
  assert.strictEqual(t.ready, true, "most of it explained: time to put it together");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(t.session.map.parts.map(x => x.status))), ["explained", "partial", "explained"]);
  await env.run(`talkVerdict(${JSON.stringify(p.id)}, "solid")`);
  p = env.local.purpose;
  assert.strictEqual(p.map.links, "explained");
  assert.strictEqual((await env.run(`talkSession(null)`)).ready, false, "past the finish line");
  // Not part of it for you: remove it.
  await env.run(`mapRemove("p2")`);
  assert.deepStrictEqual(env.local.purpose.map.parts.map(x => x.id), ["p1", "p3"]);
  await env.run(`finishPurpose("yes")`);
  assert.ok(env.local.history.at(-1).map?.synthesis?.verdict === "solid", "the map stays with the finished aim");
});

test("your understanding: a part you couldn't explain after all goes back to partly; non-learning aims have no map", async () => {
  const env = fresh();
  await env.run(`applyLibrarian({ request: "fix my faucet", answer: { target: "Fix a leaky faucet", kind: "project", note: "", searches: ["faucet"], parts: [] } })`);
  assert.ok(!env.local.purpose.map);
  await env.run(`applyLibrarian({ request: "how do batteries work", answer: { target: "How batteries work", kind: "learn", note: "", searches: ["batteries"],
    parts: [{ title: "Chemistry", brief: "", search: "battery chemistry" }, { title: "Charging", brief: "", search: "how charging works" }] } })`);
  const id = env.local.purpose.id;
  await env.run(`talkMarks(${JSON.stringify(id)}, [{ topic: "Chemistry", status: "demonstrated" }])`);
  await env.run(`talkMarks(${JSON.stringify(id)}, [{ topic: "Chemistry", status: "needs_review" }])`);
  assert.strictEqual(env.local.purpose.map.parts[0].status, "partial");
});

test("put it into practice: saved with the aim, tried on your word with a note, and the next conversation knows", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "Learn to build strong cabinet doors" })`);
  const id = env.local.purpose.id;
  const practice = { title: "Cut one bridle joint in scrap pine", why: "Checks your layout.", search: "bridle joint hand tools beginner" };
  await env.run(`practiceSet(${JSON.stringify(id)}, { practice: ${JSON.stringify(practice)} })`);
  assert.strictEqual(env.local.purpose.practice.title, practice.title);
  assert.strictEqual((await env.run(`checkSearch("bridle joint jig")`)).fits, true, "searching for the practice is part of the aim");
  let t = await env.run(`talkSession(null)`);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(t.session.practice)), { title: practice.title, tried: false, note: "" });
  await env.run(`practiceSet(${JSON.stringify(id)}, { tried: true, note: "shoulders came out uneven" })`);
  t = await env.run(`talkSession(null)`);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(t.session.practice)), { title: practice.title, tried: true, note: "shoulders came out uneven" });
  await env.run(`practiceSet(${JSON.stringify(id)}, { practice: ${JSON.stringify(practice)} })`);
  assert.ok(env.local.purpose.practice.triedAt, "saving the same suggestion again keeps that you tried it");
  await env.run(`finishPurpose("yes")`);
  assert.ok(env.local.history.at(-1).practice?.triedAt, "it stays with the finished aim");
});

// ---------- activity ----------
test("recent purposes: newest first, distinct, without the current one", async () => {
  const env = fresh();
  for (const t of ["learn sourdough", "fix my truck", "Learn Sourdough", "improve my photography"]) {
    await env.run(`startPurpose({ text: ${JSON.stringify(t)} })`);
    await env.run(`finishPurpose("yes")`);
  }
  await env.run(`startPurpose({ text: "fix my truck" })`);
  const recent = await env.run(`recentPurposes(${JSON.stringify(env.local.history)}, "fix my truck")`);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(recent)), ["improve my photography", "Learn Sourdough"]);
});

test("the week summary has 7 days of time and what came of the purposes", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "learn sourdough" })`);
  await env.ticks(6);
  await env.run(`finishPurpose("yes")`);
  await env.run(`startPurpose({ text: "fix my truck" })`);
  await env.run(`finishPurpose("no")`);
  await env.run(`startBreak({ minutes: 15 })`);
  await env.ticks(3);
  const w = await env.run(`weekSummary(${JSON.stringify(env.local.usage)}, ${JSON.stringify(env.local.history)})`);
  assert.strictEqual(w.days.length, 7);
  const today = w.days[6];
  assert.strictEqual(Math.round(today.purpose), 60);
  assert.strictEqual(Math.round(today.leisure), 30);
  assert.deepStrictEqual([w.purposes, w.found], [2, 1]);
});

// ---------- settings and channels ----------
test("settings are validated", async () => {
  const env = fresh();
  assert.strictEqual((await env.run(`setSetting("graceMin", 7)`)).result, "error");
  assert.strictEqual((await env.run(`setSetting("graceMin", 30)`)).result, "applied");
  assert.strictEqual((await env.run(`setSetting("leisureMin", 90)`)).result, "applied");
  assert.strictEqual((await env.run(`setSetting("recMode", "mark")`)).result, "error", "the AI setting is gone");
  assert.strictEqual((await env.run(`setSetting("apiKey", "x")`)).result, "error");
  assert.strictEqual((await env.run(`setSetting("hideShorts", false)`)).result, "applied");
  assert.strictEqual((await env.run(`setSetting("noAutoplay", "yes")`)).result, "error");
});

test("an aim's recent videos: the one you'd continue first, then most recently watched, with where you stopped", async () => {
  const env = fresh();
  const r = JSON.parse(env.run(`JSON.stringify(recentVideos({
    last: { id: "b", t: 120 },
    allowed: [{ id: "c", length: "10:00" }],
    videos: [
      { id: "a", title: "A", channel: "Ca", t: 30, d: 300, at: 1, lastAt: 5 },
      { id: "b", title: "B", channel: "Cb", t: 90, d: 600, at: 2, lastAt: 3 },
      { id: "c", title: "C", channel: "Cc", t: 0, at: 3, lastAt: 9 },
      { id: "", title: "no id" }
    ] }))`));
  assert.deepStrictEqual(r.map(v => v.id), ["b", "c", "a"], "the last video leads, then by when it was last watched");
  assert.strictEqual(r[0].t, 120, "the last video resumes where the aim left off");
  assert.strictEqual(r[1].d, 600, "a length YouTube showed in results fills in a missing duration");
  assert.strictEqual(r[2].t, 30);
  assert.strictEqual(env.run(`recentVideos({}).length`), 0);
});

test("an aim's path: each search once, in order, the last six", async () => {
  const env = fresh();
  const trail = JSON.parse(env.run(`JSON.stringify(searchTrail({ searches: ["truck ac recharge", "refrigerant types", "Truck AC recharge", "ac compressor", "a", "b", "c", "d"].map(q => ({ q })) }))`));
  assert.deepStrictEqual(trail, ["refrigerant types", "ac compressor", "a", "b", "c", "d"]);
  assert.strictEqual(env.run(`searchTrail({}).length`), 0);
});

test("the learning record: Aims with something to show, study sessions kept after they end, and totals", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "Cellular respiration exam", search: "cellular respiration" })`);
  await env.tick(120, { id: "v1", title: "Glycolysis", channel: "Bio", t: 100, d: 600 });
  await env.run(`startStudy({ title: "Cellular respiration", topics: [{ title: "Glycolysis", brief: "b", searches: ["glycolysis"] }, { title: "Krebs", brief: "b", searches: ["krebs"] }] })`);
  await env.run(`(async () => { const s = await readAll(); s.purpose.study.topics[0].check = { at: 5, objectives: [{ text: "Net ATP", status: "demonstrated" }, { text: "Where", status: "partial" }] };
    s.purpose.study.apply = { title: "Trace it", task: "t", doneAt: 9, note: "drew it" }; await chrome.storage.local.set({ purpose: s.purpose }); })()`);
  await env.run(`finishPurpose("yes")`);
  await env.run(`startPurpose({ text: "nothing yet" })`);
  const r = JSON.parse(await env.run(`readAll().then(s => JSON.stringify(learningRecord(s)))`));
  assert.deepStrictEqual(r.entries.map(e => e.text), ["Cellular respiration exam"], "an aim with nothing to show is left out");
  const e = r.entries[0];
  assert.strictEqual(e.state, "completed");
  assert.strictEqual(e.study.topics[0].check.objectives[1].status, "partial", "the study session is kept after the aim ends");
  assert.strictEqual(e.study.apply.note, "drew it");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(r.totals)), { targets: 1, learningSec: e.usedSec, topicsChecked: 1, lessonsDemonstrated: 0, demonstrated: 1, projects: 1 });
});

test("Learn something: topics and taken-out channels are validated", async () => {
  const env = fresh();
  assert.strictEqual((await env.run(`setSetting("learnTopics", ["math", "science"])`)).result, "applied");
  assert.strictEqual((await env.run(`setSetting("learnTopics", ["Math!"])`)).result, "error");
  assert.strictEqual((await env.run(`setSetting("learnOff", ["@numberphile"])`)).result, "applied");
  assert.strictEqual((await env.run(`setSetting("learnOff", ["numberphile"])`)).result, "error", "channels are @handles");
  await env.run(`saveLearnCache({ "@ok": { id: "UCYO_jab_esuFRV4b17AJtAw", at: 1, videos: [{ id: "abcdefg", title: "T", channel: "C", published: 2 }, { id: "x", title: "bad id" }] }, "bad": { id: "x" } })`);
  assert.deepStrictEqual(Object.keys(env.local.learn.channels), ["@ok"]);
  assert.strictEqual(env.local.learn.channels["@ok"].videos.length, 1);
});

test("channel paths are normalized", async () => {
  const env = fresh();
  await env.run(`setAvoid("/@caf%C3%A9/videos", "Café", "hide")`);
  assert.deepStrictEqual(Object.keys(env.local.avoid), ["/@café"]);
  await env.run(`setAvoid("/@café", "Café", null)`);
  assert.deepStrictEqual(env.local.avoid, {});
});

// ---------- your channels ----------
test("your channels: Learn from with a topic, For breaks, Keep out; topics stay with Learn from only", async () => {
  const env = fresh();
  await env.run(`setAvoid("/@woodshop/videos", "The Wood Shop", "prefer", "Woodworking")`);
  await env.run(`setAvoid("/@gamerguy", "Gamer Guy", "break", "Woodworking")`);
  assert.deepStrictEqual(env.local.avoid["/@woodshop"], { name: "The Wood Shop", action: "prefer", topic: "Woodworking" });
  assert.deepStrictEqual(env.local.avoid["/@gamerguy"], { name: "Gamer Guy", action: "break" }, "only Learn from has a topic");
  await env.run(`setAvoid("/@woodshop", "The Wood Shop", "prefer")`);
  assert.strictEqual(env.local.avoid["/@woodshop"].topic, "Woodworking", "kept when not given");
  await env.run(`setAvoid("/@woodshop", "The Wood Shop", "hide")`);
  assert.deepStrictEqual(env.local.avoid["/@woodshop"], { name: "The Wood Shop", action: "hide" });
  await env.run(`setAvoid("/@woodshop", "", null)`);
  assert.ok(!("/@woodshop" in env.local.avoid));
  assert.strictEqual((await env.run(`setSetting("myTopics", ["Woodworking", "x".repeat(41)])`)).result, "error");
});

test("your channels: subscriptions are kept by channel; a complete read replaces the list", async () => {
  const env = fresh();
  await env.run(`saveSubs([{ key: "/@a/videos", name: "A", avatar: "https://yt3.ggpht.com/x" }, { key: "/watch?v=1", name: "not a channel" }, { key: "/@b", name: "B", avatar: "https://evil.example/x" }], false)`);
  assert.deepStrictEqual(env.local.subs.channels, [{ key: "/@a", name: "A", avatar: "https://yt3.ggpht.com/x" }, { key: "/@b", name: "B", avatar: "" }]);
  await env.run(`saveSubs([{ key: "/@c", name: "C" }], false)`);
  assert.strictEqual(env.local.subs.channels.length, 3, "a partial read adds");
  await env.run(`saveSubs([{ key: "/@a", name: "A" }], true)`);
  assert.deepStrictEqual(env.local.subs.channels.map(c => c.key), ["/@a"], "a complete read replaces");
  assert.strictEqual(env.local.subs.complete, true);
  await env.run(`startPurpose({ text: "Turn a bowl" })`);
  await env.tick(10, { id: "v1", title: "Bowl", channel: "A" });
  const page = await env.run("channelsPage()");
  assert.strictEqual(page.watched.A, 1);
  assert.strictEqual(page.subs.channels.length, 1);
});

// ---------- sync across devices ----------
test("sync: another browser's changes merge in; the aim you're on stays yours", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "Learn to solder" })`);
  const cur = env.local.purpose;
  await env.ticks(3);
  const snap = await env.run("syncSnapshot()");
  assert.ok(snap.has(`target:${cur.id}`) && snap.has("settings:all") && snap.has("avoid:all"));
  assert.ok(!("lastCountAt" in snap.get(`target:${cur.id}`).data.record), "timer state stays local");
  const rec = (id, text, extra = {}) => ({ id, text, startedAt: 1, usedSec: 50, videos: [], searches: [], ...extra });
  await env.run(`syncMerge(${JSON.stringify([
    { kind: "target", id: cur.id, rev: 2, data: { state: "paused", record: rec(cur.id, "Learn to solder", { notes: "flux first", usedSec: 5 }) } },
    { kind: "target", id: "p1", rev: 2, data: { state: "active", record: rec("p1", "Tile a backsplash") } },
    { kind: "target", id: "h1", rev: 2, data: { state: "completed", record: rec("h1", "Bake bread", { endedAt: 5, outcome: "yes" }) } },
    { kind: "settings", id: "all", rev: 2, data: { strict: true, leisureMin: -5 } },
    { kind: "avoid", id: "all", rev: 2, data: { rules: { "/@x/videos": { name: "X", action: "hide" }, "/@y": { name: "Y", action: "bogus" } } } }
  ])}, true)`);
  assert.strictEqual(env.local.purpose.id, cur.id, "still on it here");
  assert.strictEqual(env.local.purpose.notes, "flux first");
  assert.ok(env.local.purpose.usedSec >= 30, "time spent here isn't lost");
  assert.ok(env.local.paused.some(p => p.id === "p1" && p.elsewhere), "in progress elsewhere: ready to pick up");
  assert.ok(env.local.history.some(h => h.id === "h1" && h.type === "purpose" && h.outcome === "yes"));
  assert.strictEqual(env.local.settings.strict, true);
  assert.strictEqual(env.local.settings.leisureMin, 60, "invalid settings are ignored");
  assert.deepStrictEqual(Object.keys(env.local.avoid), ["/@x"]);
  // Finished elsewhere: finished here; deleted elsewhere: gone (not the current aim).
  await env.run(`syncMerge(${JSON.stringify([{ kind: "target", id: cur.id, rev: 3, data: { state: "completed", record: rec(cur.id, "Learn to solder", { endedAt: 9, outcome: "partly" }) } },
    { kind: "target", id: "p1", rev: 3, data: null }])})`);
  assert.strictEqual(env.local.purpose, null);
  assert.ok(env.local.history.some(h => h.id === cur.id && h.outcome === "partly"));
  assert.ok(!env.local.paused.some(p => p.id === "p1"));
});

test("sync: only deliberate deletions are passed on, and only while sync is on", async () => {
  const env = fresh();
  await env.run(`saveForLater({ id: "v1aaaa", title: "A" })`);
  await env.run(`removeSaved("v1aaaa")`);
  assert.strictEqual(env.local.syncDeleted, undefined, "sync off: nothing noted");
  env.local.sync = { on: true };
  await env.run(`saveForLater({ id: "v2bbbb", title: "B" })`);
  await env.run(`removeSaved("v2bbbb")`);
  await env.run(`startPurpose({ text: "Fold a fitted sheet" })`);
  await env.run(`finishPurpose("yes")`);
  await env.run(`clearHistory()`);
  assert.deepStrictEqual(env.local.syncDeleted.map(d => d.kind), ["saved", "target"]);
});

test("references: a protocol is kept in passages with its heading, and found by what a scenario is about", async () => {
  const env = fresh();
  const filler = "Assess airway, breathing and circulation. Reassess every five minutes and document findings. ".repeat(4);
  const text = `ALLERGIC REACTION AND ANAPHYLAXIS\n\nSigns include hives, wheezing, and hypotension. Epinephrine auto-injector 0.3 mg IM for adults per medical direction.\n\nCHEST PAIN\n\n${filler}Aspirin 324 mg chewed if no allergy.\n\nSEIZURES\n\n${filler}`;
  assert.strictEqual((await env.run(`refAdd({ name: "x", text: "too short" })`)).result, "error", "too little text to be a reference");
  const r = await env.run(`refAdd(${JSON.stringify({ name: "County EMS Protocols", kind: "protocol", level: "EMT", region: "Region 5", text })})`);
  assert.strictEqual(r.result, "applied");
  assert.ok(r.reference.passages >= 3);
  assert.strictEqual(env.local.references.length, 1);
  assert.ok(!("text" in env.local.references[0]), "the list stays small; the text is kept on its own");
  const ex = await env.run(`refExcerpts([${JSON.stringify(r.reference.id)}], "epinephrine for anaphylaxis")`);
  assert.deepStrictEqual(ex.refs.map(x => x.cite), ["R1"]);
  assert.match(ex.passages[0].cite, /^R1\.\d+$/);
  assert.match(ex.passages[0].text, /Epinephrine/);
  assert.match(ex.passages[0].heading, /ANAPHYLAXIS/i);
  await env.run(`refUpdate(${JSON.stringify(r.reference.id)}, { level: "Paramedic" })`);
  assert.strictEqual(env.local.references[0].level, "Paramedic");
  await env.run(`refRemove(${JSON.stringify(r.reference.id)})`);
  assert.deepStrictEqual(env.local.references, []);
  assert.strictEqual(env.local[`ref:${r.reference.id}`], undefined, "its text goes too");
});

test("scenarios: a debrief is kept with its aim, and goes with it into history", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "EMT medications: anaphylaxis" })`);
  const id = env.local.purpose.id;
  assert.strictEqual((await env.run(`scenarioSave("nope", {})`)).result, "error");
  const r = await env.run(`scenarioSave(${JSON.stringify(id)}, { title: "Picnic in the park", level: "EMT", actions: 4,
    debrief: { happening: "Anaphylaxis.", why: "Histamine.", counteracted: "Epinephrine [R1.4].", well: ["Airway first", "", "b", "c", "d"], missed: ["Reassess"] } })`);
  assert.strictEqual(r.result, "applied");
  assert.deepStrictEqual(env.local.purpose.scenarios[0].well, ["Airway first", "b", "c"]);
  assert.strictEqual((await env.run(`aimGet(${JSON.stringify(id)})`)).aim.scenarios[0].title, "Picnic in the park");
  await env.run(`finishPurpose("yes")`);
  assert.strictEqual(env.local.history.at(-1).scenarios[0].happening, "Anaphylaxis.");
});

test("scenarios fit some fields, not everything: medical, aviation, other emergencies", async () => {
  const env = fresh();
  const dom = async text => env.run(`scenarioDomain({ text: ${JSON.stringify(text)} })`);
  assert.strictEqual(await dom("EMT medications for my exam"), "medical");
  assert.strictEqual(await dom("Engine failure procedures for my private pilot checkride"), "aviation");
  assert.strictEqual(await dom("Wilderness first aid for backpacking"), "medical");
  assert.strictEqual(await dom("Swiftwater rescue for our volunteer team"), "general");
  assert.strictEqual(await dom("Respond to a ransomware incident"), "general");
  assert.strictEqual(await dom("Why did the Roman Republic fall"), null);
  assert.strictEqual(await dom("Learn calculus derivatives"), null);
});

test("going deeper: a chain of levels is kept with its aim, updated in place, and goes into history", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "How epinephrine works in anaphylaxis" })`);
  const id = env.local.purpose.id;
  assert.strictEqual((await env.run(`chainSave(${JSON.stringify(id)}, { root: "Why pressure drops", levels: [] })`)).result, "error", "nothing to keep");
  const one = await env.run(`chainSave(${JSON.stringify(id)}, { root: "Why pressure drops", partId: "b", levels: [{ what: "Vessels leak", why: "Histamine", counter: "Epinephrine", background: true }] })`);
  assert.strictEqual(one.result, "applied");
  await env.run(`chainSave(${JSON.stringify(id)}, { id: ${JSON.stringify(one.chain.id)}, root: "Why pressure drops", partId: "b", levels: [{ what: "Vessels leak", why: "Histamine" }, { what: "Mast cells", why: "IgE", floor: true }] })`);
  assert.strictEqual(env.local.purpose.chains.length, 1, "the same chain, updated");
  assert.strictEqual(env.local.purpose.chains[0].levels.length, 2);
  assert.strictEqual(env.local.purpose.chains[0].levels[1].floor, true);
  assert.strictEqual((await env.run(`aimGet(${JSON.stringify(id)})`)).aim.chains[0].partId, "b");
  await env.run(`finishPurpose("yes")`);
  assert.strictEqual(env.local.history.at(-1).chains[0].root, "Why pressure drops");
});

test("gaps: kept with the aim, linked to a video, watched after a minute of it, resolved after following up", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "Why did Rome fall" })`);
  const id = env.local.purpose.id;
  let r = await env.run(`gapsUpdate(${JSON.stringify(id)}, { add: [{ title: "Why the East survived", what: "You explained the West, not the East", search: "eastern roman empire survival" }, { title: "", search: "x" }] })`);
  assert.strictEqual(r.gaps.length, 1, "a gap needs a title and a search");
  const g = r.gaps[0];
  await env.run(`gapsUpdate(${JSON.stringify(id)}, { add: [{ title: "why the east survived", what: "Still not", search: "byzantium" }] })`);
  assert.strictEqual(env.local.purpose.gaps.length, 1, "the same idea again replaces it");
  const g2 = env.local.purpose.gaps[0];
  await env.run(`gapsUpdate(${JSON.stringify(id)}, { videoFor: { id: ${JSON.stringify(g2.id)}, videoId: "east1234567" } })`);
  await env.ticks(3, 10, { id: "east1234567", title: "Why Byzantium lasted", channel: "C" });
  assert.ok(!env.local.purpose.gaps[0].watchedAt, "not after half a minute");
  await env.ticks(4, 10, { id: "east1234567", title: "Why Byzantium lasted", channel: "C" });
  assert.ok(env.local.purpose.gaps[0].watchedAt, "watched after a minute of the video picked for it");
  await env.run(`gapsUpdate(${JSON.stringify(id)}, { resolve: ${JSON.stringify(g2.id)} })`);
  assert.ok(env.local.purpose.gaps[0].resolvedAt);
  assert.strictEqual((await env.run(`aimGet(${JSON.stringify(id)})`)).aim.gaps.length, 1);
  assert.ok(g.id);
});

test("quick answers carry their kind, and stay out of the library", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "how do I reset my router" })`);
  const p = env.local.purpose; p.librarian = { kind: "lookup" };
  await env.run(`finishPurpose("yes")`);
  env.local.history.at(-1).kind = "lookup";
  const t = await env.run(`readAll().then(resumable)`);
  assert.strictEqual(t.completed[0].kind, "lookup");
  assert.strictEqual(t.completed[0].keep, false);
});

test("personalizing: groups put channels in one or more topics with a source preference; unwinding means breaks", async () => {
  const env = fresh();
  env.local.avoid = { "/@hidden": { name: "Hidden", action: "hide" } };
  const r = await env.run(`organizeApply({ reasons: ["skills", "bogus"], groups: [{ name: "Aviation", kind: "learn" }, { name: "Engineering", kind: "learn" }, { name: "Unwinding", kind: "unwind" }],
    channels: [{ key: "/@builder", name: "Experimental Builds", groups: ["Aviation", "Engineering"], source: "normal" },
      { key: "/@pilot", name: "Pilot Training", groups: ["Aviation"] }, { key: "/@games", name: "Games", groups: ["Unwinding"] },
      { key: "/@hidden", name: "Hidden", groups: ["Aviation"] }, { key: "not a channel", name: "x", groups: ["Aviation"] }] })`);
  assert.strictEqual(r.result, "applied");
  assert.deepStrictEqual(env.local.avoid["/@builder"], { name: "Experimental Builds", action: "prefer", topic: "Aviation", topics: ["Aviation", "Engineering"], source: "normal" });
  assert.strictEqual(env.local.avoid["/@pilot"].source, "preferred", "preferred unless you say otherwise");
  assert.strictEqual(env.local.avoid["/@games"].action, "break");
  assert.strictEqual(env.local.avoid["/@hidden"].action, "hide", "your Keep out stays as it is");
  assert.deepStrictEqual(env.local.settings.myTopics, ["Aviation", "Engineering"], "learn groups become your topics");
  assert.deepStrictEqual(env.local.personal.reasons, ["skills"]);
  await env.run(`setAvoid("/@builder", "Experimental Builds", "prefer", "Aviation")`);
  assert.deepStrictEqual(env.local.avoid["/@builder"].topics, ["Aviation", "Engineering"], "changing one topic from YouTube's menu keeps the others");
  assert.strictEqual(env.local.avoid["/@builder"].source, "normal");
});

test("spaced review: a week after explaining, once a day at most; remembered waits longer, forgotten comes back soon", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "Roman engineering" })`);
  const now = await env.run("Date.now()");
  await env.run(`memoryAdd([{ subject: "Roman concrete", idea: "Volcanic ash reacts with seawater and keeps strengthening", understood: "solid" }], ${JSON.stringify(env.local.purpose.id)})`);
  await env.run(`memoryAdd([{ subject: "Aqueducts", idea: "Gravity and a tiny slope", understood: "shaky" }])`);
  assert.strictEqual(await env.run(`reviewDue()`), null, "nothing until about a week has passed");
  for (const m of env.local.memory) m.at = now - 8 * 864e5;
  const due = await env.run(`reviewDue()`);
  assert.strictEqual(due?.subject, "Roman concrete", "only ideas explained well come back for review");
  assert.ok(due.daysAgo >= 7 && due.aimText === "Roman engineering");
  await env.run(`reviewOffered()`);
  assert.strictEqual(await env.run(`reviewDue()`), null, "at most one offer a day");
  env.local.reviews._offeredAt = now - 864e5;
  const yes = await env.run(`reviewResult(${JSON.stringify(due.key)}, "yes")`);
  assert.strictEqual(Math.round((yes.next - now) / 864e5), 21, "remembered: about three weeks");
  assert.strictEqual(await env.run(`reviewDue()`), null);
  env.local.reviews[due.key].next = now - 1;
  const no = await env.run(`reviewResult(${JSON.stringify(due.key)}, "no")`);
  assert.strictEqual(Math.round((no.next - now) / 864e5), 3, "forgotten: a few days");
  env.local.reviews[due.key].next = now - 1;
  await env.run(`reviewResult(${JSON.stringify(due.key)}, "never")`);
  assert.strictEqual(await env.run(`reviewDue()`), null, "Don't ask about this");
  assert.strictEqual((await env.run(`reviewResult("_offeredAt", "yes")`)).result, "invalid");
  // A part of an aim's map explained a week ago comes back too; and the setting turns it all off.
  env.local.purpose.map = { parts: [{ id: "p1", title: "Arches", brief: "Why a round arch carries weight", status: "explained", at: now - 9 * 864e5 }] };
  const part = await env.run(`reviewDue()`);
  assert.strictEqual(part?.idea, "Why a round arch carries weight");
  await env.run(`setSetting("spacedReview", false)`);
  assert.strictEqual(await env.run(`reviewDue()`), null);
});

test("an aim is a goal: searches stay sessions, goals become books, and a session can become an aim", async () => {
  const env = fresh();
  const shaped = async t => env.run(`goalShaped(${JSON.stringify(t)})`);
  for (const t of ["I want to learn automotive maintenance", "Understand why the Western Roman Empire fell", "Fix my truck's AC", "Learn to sharpen woodworking hand tools", "Study for my biology exam", "I'm preparing for my private pilot checkride"])
    assert.strictEqual(await shaped(t), true, t);
  for (const t of ["roman empire", "how do I change a tire", "why is the sky blue", "funny cat videos", "best budget headphones 2026", "tacoma"])
    assert.strictEqual(await shaped(t), false, t);
  assert.strictEqual(await env.run(`suggestGoal("how to cut dovetails")`), "Learn to cut dovetails");
  assert.strictEqual(await env.run(`suggestGoal("Why is the sky blue?")`), "Understand why is the sky blue");
  assert.strictEqual(await env.run(`suggestGoal("roman empire")`), "Understand roman empire");

  await env.run(`startPurpose({ text: "roman empire", search: "roman empire" })`);
  const id = env.local.purpose.id;
  let lib = await env.run(`readAll().then(resumable)`);
  assert.strictEqual(lib.current.goal, false, "a bare search is a session, not a book");
  assert.strictEqual(lib.current.suggestion, "Understand roman empire");
  assert.strictEqual(await env.run(`goalOffer()`), null, "nothing to offer yet");
  env.local.purpose.videos = [1, 2, 3].map(i => ({ id: `v${i}`, title: `Rome ${i}`, sec: 120, at: 1 }));
  const offer = await env.run(`goalOffer()`);
  assert.strictEqual(offer?.suggestion, "Understand roman empire", "three videos in: Make this an aim?");
  await env.run(`goalAnswer(${JSON.stringify(id)}, "later")`);
  assert.strictEqual(await env.run(`goalOffer()`), null, "Not now waits");
  env.local.purpose.goalAskAt -= 3 * 864e5;
  assert.ok(await env.run(`goalOffer()`), "and asks again a couple of days later");
  await env.run(`goalAnswer(${JSON.stringify(id)}, "no")`);
  env.local.purpose.goalAskAt -= 30 * 864e5;
  assert.strictEqual(await env.run(`goalOffer()`), null, "Just searching: never again for this session");
  const r = await env.run(`aimGoal(${JSON.stringify(id)}, true, "Understand why the Roman Empire fell")`);
  assert.strictEqual(r.text, "Understand why the Roman Empire fell");
  lib = await env.run(`readAll().then(resumable)`);
  assert.ok(lib.current.goal && env.local.purpose.keep, "made an aim: a book, with the goal's words");
  await env.run(`aimGoal(${JSON.stringify(id)}, false)`);
  assert.strictEqual((await env.run(`readAll().then(resumable)`)).current.goal, false, "and can be taken off the shelf again");

  // A second day on the same session also counts; a stated goal is an aim from the start.
  await env.run(`startPurpose({ text: "dovetail joints" })`);
  env.local.purpose.days = ["2026-10-15", "2026-10-16"];
  assert.strictEqual((await env.run(`goalOffer()`))?.why, "days");
  await env.run(`startPurpose({ text: "I want to learn to fly gliders" })`);
  assert.strictEqual((await env.run(`readAll().then(resumable)`)).current.goal, true);
  // Aims from before: named as learning, or with real work behind them, stay on the shelf.
  assert.strictEqual(await env.run(`isAim({ text: "tacoma alternator", librarian: { kind: "project" } })`), true);
  assert.strictEqual(await env.run(`isAim({ text: "tacoma alternator", videos: [{}, {}, {}] })`), true);
  assert.strictEqual(await env.run(`isAim({ text: "tacoma alternator", videos: [{}] })`), false);
  assert.strictEqual(await env.run(`isAim({ text: "how to change a tire", librarian: { kind: "lookup" } })`), false);
});

test("challenges: a challenge becomes a goal whose plan is the map; the Final Challenge keeps its evidence", async () => {
  const env = fresh();
  assert.strictEqual((await env.run(`challengeStart({ title: "x" })`)).result, "error", "a challenge needs its goal and plan");
  const ch = { title: "How can an airplane fly upside down?", kind: "investigate", minutes: 30, difficulty: "intro", interest: "aviation",
    success: "Explain how a wing makes lift upside down, including angle of attack.",
    plan: [{ title: "What lift is", look: "How a wing turns air down", minutes: 8, search: "how wings make lift" },
      { title: "Inverted flight", look: "The angle, upside down", minutes: 12, search: "how planes fly upside down" },
      { title: "Attempt the challenge", look: "", minutes: 10, search: "" }] };
  const r = await env.run(`challengeStart(${JSON.stringify(ch)})`);
  assert.strictEqual(r.result, "applied");
  assert.strictEqual(r.url, "https://www.youtube.com/results?search_query=how%20wings%20make%20lift", "it starts with the first step's search");
  const p = env.local.purpose;
  assert.ok(p.goal && p.keep && p.challenge.status === "active", "a challenge is an aim, on the shelf");
  assert.deepStrictEqual(p.map.parts.map(x => x.title), ["What lift is", "Inverted flight"], "the learning steps are the map; the last step is the challenge itself");
  assert.strictEqual(p.librarian.kind, "learn");
  assert.strictEqual((await env.run(`talkSession(null)`)).session.challenge.success, ch.success, "conversations know the success condition");
  await env.run(`challengeResult(${JSON.stringify(p.id)}, { outcome: "partly", answer: "The angle." })`);
  assert.strictEqual(env.local.purpose.challenge.status, "active", "partly: still going");
  await env.run(`challengeResult(${JSON.stringify(p.id)}, { outcome: "demonstrated", answer: "Upside down, the pilot holds the nose up so the wing meets the air at a positive angle.", shown: ["Angle of attack makes lift either way up"] })`);
  const done = env.local.purpose.challenge;
  assert.ok(done.status === "completed" && done.attempts.length === 2 && done.attempts[1].answer.startsWith("Upside down"), "completed, with the answer kept as evidence");
  assert.strictEqual((await env.run(`challengeResult(${JSON.stringify(p.id)}, { outcome: "mastered" })`)).result, "error", "no other outcomes");
  const k = await env.run(`challengeKnown("aviation")`);
  assert.ok(k.known.includes("Completed: How can an airplane fly upside down?"), "new challenges can build on it");
  assert.strictEqual(k.level, "intro", "one completed challenge: still intro");
  assert.strictEqual((await env.run(`challengeKnown("woodworking")`)).known.length, 0, "only the same subject counts");
  await env.run(`finishPurpose("yes")`);
  assert.strictEqual(env.local.history.at(-1).challenge.status, "completed", "it goes into history with the aim");
  // Ability from evidence: a second completed challenge in the subject suggests intermediate.
  const r2 = await env.run(`challengeStart(${JSON.stringify({ ...ch, title: "Why can a plane stall at any speed?" })})`);
  await env.run(`challengeResult(${JSON.stringify(r2.purpose.id)}, { outcome: "demonstrated", answer: "It's the angle of attack." })`);
  assert.strictEqual((await env.run(`challengeKnown("aviation")`)).level, "intermediate", "ability follows what they've demonstrated");
});

test("lessons as steps (0.79): watch and read are the map, try and explain are marked done, and the librarian hears what was read and tried", async () => {
  const env = fresh();
  const ch = { title: "Why can a plane stall at any speed?", kind: "understand", minutes: 25, success: "Explain why a stall depends on angle of attack.",
    plan: [{ do: "read", title: "On stalls", look: "Why the air separates", minutes: 8, search: "stall angle of attack", source: "faa" },
      { do: "watch", title: "Angle of attack", look: "", minutes: 8, search: "angle of attack explained", guess: "What makes a wing stop lifting?" },
      { do: "read", title: "Nothing to find", look: "", minutes: 3, search: "", source: "openstax" },
      { do: "explain", title: "Why angle", look: "Why is a stall about angle, not speed?", minutes: 2 },
      { do: "show", title: "Attempt", look: "", minutes: 3 }] };
  const r = await env.run(`challengeStart(${JSON.stringify(ch)})`);
  assert.strictEqual(r.url, "https://www.youtube.com/results?search_query=angle%20of%20attack%20explained", "a lesson starts on YouTube with its first video");
  let p = env.local.purpose;
  assert.deepStrictEqual(p.challenge.plan.map(x => x.do), ["read", "watch", "try", "explain", "show"], "a read step with nothing to search becomes a try");
  assert.deepStrictEqual([p.challenge.plan[0].source, p.challenge.plan[0].guess], ["faa", ""]);
  assert.deepStrictEqual(p.map.parts.map(x => x.title), ["On stalls", "Angle of attack"], "what the watch and read steps cover is the map, to explain");
  assert.strictEqual((await env.run(`lessonStep(${JSON.stringify(p.id)}, 9)`)).result, "error");
  await env.run(`lessonStep(${JSON.stringify(p.id)}, 0)`);
  await env.run(`lessonStep(${JSON.stringify(p.id)}, 2, { note: "It stopped lifting past about 15 degrees." })`);
  await env.run(`lessonStep(${JSON.stringify(p.id)}, 3, { skip: true })`);
  p = env.local.purpose;
  assert.ok(p.challenge.plan[0].doneAt && p.challenge.plan[2].doneAt && p.challenge.plan[2].note.startsWith("It stopped"), "done, with a line on how the try went");
  assert.ok(p.challenge.plan[3].skippedAt && !p.challenge.plan[3].doneAt, "skipped isn't done");
  const t = await env.run(`talkSession(null)`);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(t.session.read)), ["On stalls"], "what they read");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(t.session.practice)), { title: "Nothing to find", tried: true, note: "It stopped lifting past about 15 degrees." }, "what they tried");
  // An older lesson: searches are videos, and the last step is the challenge.
  const old = await env.run(`tidyChallengeIn(${JSON.stringify({ ...ch, plan: [{ title: "Lift", search: "how wings make lift" }, { title: "Attempt", search: "" }] })})`);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(old.plan.map(x => x.do))), ["watch", "show"]);
});

test("the learning record (0.87): a lesson's steps, how a Try went, what was explained and the Final Challenge, as evidence", async () => {
  const env = fresh();
  const ch = { title: "Why can a plane stall at any speed?", kind: "understand", minutes: 25, success: "Explain why a stall depends on angle of attack.",
    plan: [{ do: "watch", title: "Angle of attack", look: "", minutes: 8, search: "angle of attack explained" },
      { do: "try", title: "Paper wing", look: "Tilt a paper wing in front of a fan", minutes: 5 },
      { do: "explain", title: "Why angle", look: "Why is a stall about angle, not speed?", minutes: 2 },
      { do: "show", title: "Attempt", look: "", minutes: 3 }] };
  await env.run(`challengeStart(${JSON.stringify(ch)})`);
  const id = env.local.purpose.id;
  await env.run(`lessonStep(${JSON.stringify(id)}, 1, { note: "It dropped when I tilted it past about 15 degrees." })`);
  await env.run(`lessonStep(${JSON.stringify(id)}, 2, { skip: true })`);
  let rec = await env.run(`(async () => learningRecord({ ...(await readAll()), paths: [] }))()`);
  let l = rec.entries[0].lesson;
  assert.ok(rec.entries.length === 1 && l.title === ch.title, "a lesson with a step done is in the record, even before a minute of watching");
  assert.deepStrictEqual(JSON.parse(JSON.stringify(l.steps.map(s => [s.do, s.done, s.skipped]))), [["watch", false, false], ["try", true, false], ["explain", false, true], ["show", false, false]]);
  assert.strictEqual(l.steps[1].note, "It dropped when I tilted it past about 15 degrees.", "how the try went, in their words");
  await env.run(`challengeResult(${JSON.stringify(id)}, { outcome: "demonstrated", answer: "Past a critical angle the air separates, whatever the speed.", shown: ["angle, not speed"] })`);
  rec = await env.run(`(async () => learningRecord({ ...(await readAll()), paths: [] }))()`);
  l = rec.entries[0].lesson;
  assert.ok(l.result.outcome === "demonstrated" && l.result.shown[0] === "angle, not speed" && l.steps[3].done, "the Final Challenge's outcome, with what it showed");
  assert.ok(rec.totals.lessonsDemonstrated === 1 && rec.totals.projects === 1, "totals count lessons demonstrated and things tried");
  assert.ok(!/score|points|streak/i.test(JSON.stringify(rec)), "evidence only");
});

test("your data (0.88): a backup holds everything but this browser's own sync state; restoring replaces; erasing starts fresh", async () => {
  const env = fresh();
  await env.run(`startPurpose({ text: "how do jet engines work", search: "how do jet engines work" })`);
  await env.tick(70, { id: "jet1", title: "How Jet Engines Work", channel: "Animagraffs" });
  await env.run(`pathAdd({ interest: "Aviation", goal: "Earn a private pilot's license" })`);
  env.local.sync = { on: true, device: "dev-here", cursor: 9, hashes: { "aim:x": "h" }, lastAt: 1 };
  env.local.weeklyCache = { at: 1 };
  const b = await env.run(`backupExport()`);
  assert.ok(b.app === "aim" && b.kind === "backup" && b.version === "0.0.test" && b.schemaVersion >= 1 && b.counts.aims === 1 && b.counts.plans === 1);
  assert.ok(b.data.purpose?.text === "how do jet engines work" && b.data.paths.length === 1, "the aims and plans are in it");
  assert.ok(!("sync" in b.data) && !("weeklyCache" in b.data), "not this browser's sync state, nor caches");
  const backup = JSON.parse(JSON.stringify(b));
  // Something changes after the backup; restoring brings back the backup's version.
  await env.run(`pathAdd({ interest: "Woodworking", goal: "Build a small hardwood box" })`);
  assert.strictEqual(env.local.paths.length, 2);
  assert.strictEqual((await env.run(`backupImport({ app: "other" })`)).result, "error", "only Aim's backups");
  assert.strictEqual((await env.run(`backupImport(${JSON.stringify({ ...backup, data: { ...backup.data, schemaVersion: 999 } })})`)).message.includes("newer"), true, "not one from a newer Aim");
  const r = await env.run(`backupImport(${JSON.stringify(backup)})`);
  assert.ok(r.result === "applied" && r.aims === 1 && r.plans === 1 && env.local.paths.length === 1 && env.local.purpose.text === "how do jet engines work", "restored as it was");
  assert.ok(env.local.sync.device === "dev-here" && Object.keys(env.local.sync.hashes).length === 0, "this browser keeps its place in sync, and sends everything again");
  await env.run(`eraseAll()`);
  assert.ok(!env.local.purpose && !env.local.paths?.length && !env.local.sync && env.local.schemaVersion >= 1, "erased: a fresh start, sync off here");
});

test("guess first, explain after: a question before a part's video, the guess kept, the close leaves an open question for next time", async () => {
  const env = fresh();
  const ch = { title: "How can an airplane fly upside down?", kind: "investigate", minutes: 30, success: "Explain inverted lift, including angle of attack.",
    plan: [{ title: "What lift is", look: "", minutes: 8, search: "how wings make lift", guess: "What do you think a wing does to the air?" },
      { title: "Inverted flight", look: "", minutes: 12, search: "how planes fly upside down", guess: "How could a wing lift upside down?" },
      { title: "Attempt the challenge", look: "", minutes: 10, search: "" }] };
  const { purpose } = await env.run(`challengeStart(${JSON.stringify(ch)})`);
  let p = env.local.purpose;
  let pre = await env.run(`preQuestion(${JSON.stringify(p)})`);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(pre)), { partId: "p1", q: "What do you think a wing does to the air?", title: "What lift is" }, "the first part's question");
  assert.strictEqual(await env.run(`preQuestion(${JSON.stringify(p)}, false)`), null, "off in Settings: no question");
  await env.run(`guessSave(${JSON.stringify(purpose.id)}, { partId: "p1", text: "It pushes air down?" })`);
  p = env.local.purpose;
  assert.strictEqual((await env.run(`preQuestion(${JSON.stringify(p)})`)).partId, "p2", "a guessed part isn't asked again");
  const ct = await env.run(`closeTarget(${JSON.stringify(p)})`);
  assert.ok(ct.partId === "p1" && ct.guess === "It pushes air down?", "the close brings the guess back");
  assert.strictEqual((await env.run(`talkSession(null)`)).close.guess, "It pushes air down?", "Done ends with the close when a guess waits");
  await env.run(`guessSave(${JSON.stringify(purpose.id)}, { partId: "p2", skip: true })`);
  p = env.local.purpose;
  assert.strictEqual(await env.run(`preQuestion(${JSON.stringify(p)})`), null, "skipped: not asked again for a while");
  await env.run(`closeSave(${JSON.stringify(purpose.id)}, { partId: "p1", next: "So why does pushing the nose down fix a stall?" })`);
  p = env.local.purpose;
  assert.ok(p.map.parts[0].closedAt && p.openQuestion.q.startsWith("So why"), "closed, with an open question kept");
  pre = await env.run(`preQuestion(${JSON.stringify(p)})`);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(pre)), { partId: "open", q: "So why does pushing the nose down fix a stall?", open: true }, "next session starts with last time's open question");
  await env.run(`guessSave(${JSON.stringify(purpose.id)}, { partId: "open", text: "It lowers the angle." })`);
  assert.strictEqual((await env.run(`closeTarget(${JSON.stringify(env.local.purpose)})`)).partId, "open", "the newest guess is what the close is about");
  assert.strictEqual((await env.run(`guessSave(${JSON.stringify(purpose.id)}, { partId: "p1", text: "" })`)).result, "error", "a guess needs words, or a skip");
  await env.run(`finishPurpose("yes")`);
  assert.ok(env.local.history.at(-1).openQuestion.q, "the open question goes into history with the aim");
});

test("a plan from your syllabus (0.81): kept with the plan, and sent whenever lessons are drafted", async () => {
  const env = fresh();
  const { path } = await env.run(`pathAdd({ interest: "Biology", goal: "Pass the unit 3 exam", syllabus: "Unit 3\\r\\n- glycolysis\\n- Krebs cycle  " + "x".repeat(7000) })`);
  assert.ok(path.syllabus.startsWith("Unit 3\n- glycolysis") && path.syllabus.length === 6000, "the first 6,000 characters");
  assert.ok((await env.run(`pathContext(${JSON.stringify(path.id)})`)).syllabus.startsWith("Unit 3"), "drafting sends it");
  const plain = (await env.run(`pathAdd({ interest: "Aviation", goal: "Fly" })`)).path;
  assert.ok(!("syllabus" in plain) && !("syllabus" in (await env.run(`pathContext(${JSON.stringify(plain.id)})`))), "only when there is one");
});

test("what's up next for an aim (0.86): the question left open, a gap, a study topic, the next part to explain or watch, putting it together, the thing to try", async () => {
  const env = fresh();
  const run = p => JSON.parse(JSON.stringify(env.run(`aimNext(${JSON.stringify(p)}, "active")`)));
  const map = statuses => ({ parts: statuses.map((st, i) => ({ id: `p${i}`, title: `Part ${i + 1}`, status: st })), synthesis: null });
  assert.deepStrictEqual(run({ openQuestion: { q: "Why does it stop at a steep angle?" }, gaps: [{ title: "Stall" }], map: map(["new"]) }), { kind: "open", text: "Left open: Why does it stop at a steep angle?" });
  assert.strictEqual(run({ openQuestion: { q: "x", closedAt: 1 }, gaps: [{ title: "Stall" }, { title: "Done one", resolvedAt: 1 }] }).text, "Revisit: Stall");
  assert.strictEqual(run({ map: map(["explained", "explored", "new"]) }).text, "Explain: Part 2", "something watched comes before something new");
  assert.strictEqual(run({ map: map(["explained", "new"]) }).text, "Watch: Part 2");
  assert.strictEqual(run({ map: map(["explained", "explained"]) }).text, "Put it together");
  assert.strictEqual(run({ map: map(["explained"]), challenge: { title: "x" } }).text, "Attempt the challenge");
  assert.strictEqual(run({ practice: { title: "Feed a starter" } }).text, "Try: Feed a starter");
  assert.strictEqual(env.run(`aimNext({ practice: { title: "x" } }, "completed")`), null, "nothing next once it's done");
  assert.strictEqual(env.run(`aimNext({}, "active")`), null);
  await env.run(`startPurpose({ text: "Learn how sourdough starters work" })`);
  const p = env.local.purpose;
  p.practice = { title: "Feed a starter" };
  assert.strictEqual(JSON.parse(JSON.stringify(env.run(`summary(${JSON.stringify(p)}, "active")`))).next.text, "Try: Feed a starter", "the Library's data carries it");
});

test("your week (0.80): time and days; the next steps laid on them from today; a missed day rolls forward; no streaks", async () => {
  const env = fresh(); // Friday 16 October 2026
  const { path } = await env.run(`pathAdd({ interest: "Aviation", goal: "Fly" })`);
  const lesson = t => ({ title: t, kind: "understand", minutes: 20, success: `Explain ${t.toLowerCase()} in your own words.`, unit: 1,
    plan: [{ title: "Watch", look: "", minutes: 12, search: t.toLowerCase() }, { title: "Attempt", look: "", minutes: 8, search: "" }] });
  await env.run(`pathPlanSave(${JSON.stringify(path.id)}, ${JSON.stringify({ title: "Fly", units: [{ title: "How a plane flies", lessons: 3 }, { title: "Weather", lessons: 2 }, { title: "Airspace", lessons: 2 }],
    lessons: [lesson("How does a wing make lift?"), lesson("Why can a plane stall?"), lesson("How do clouds form?")] })})`);
  const id = JSON.stringify(path.id);
  assert.strictEqual((await env.run(`pathWeekSet(${id}, { minutes: 45, days: [1] })`)).result, "error", "a set amount of time");
  assert.strictEqual((await env.run(`pathWeekSet(${id}, { minutes: 120, days: [] })`)).result, "error", "and at least one day");
  await env.run(`pathWeekSet(${id}, { minutes: 120, days: [5, 1, 3, 3, 9] })`);
  assert.deepStrictEqual(env.local.paths[0].week, { minutes: 120, days: [1, 3, 5] }, "two hours over Mon, Wed, Fri");
  let wk = (await env.run(`pathGet(${id})`)).week;
  assert.ok(wk.today && wk.today.minutes === 40 && wk.today.lesson === 1 && wk.today.kinds.join() === "Watch,Show it" && wk.today.more === 1,
    "today (a Friday): about 40 minutes, lesson 1 and the start of lesson 2");
  assert.ok(wk.next.dow === 1 && wk.next.lesson === 3, "Monday picks up where today leaves off");
  // Saturday, with nothing done: no day is missed; everything moves to the next day.
  env.advance(86400000);
  wk = (await env.run(`pathGet(${id})`)).week;
  assert.ok(!wk.today && wk.next.dow === 1 && wk.next.lesson === 1 && wk.next.minutes === 40, "a missed day rolls forward");
  assert.strictEqual((await env.run(`weekToday()`)).length, 0, "nothing today on a day off");
  // Monday: lesson 1 begun and its video watched; what's left of it comes first.
  env.advance(2 * 86400000);
  await env.run(`pathLessonBegin(${id}, "l1")`);
  env.local.purpose.map.parts[0].status = "explored";
  const today = await env.run(`weekToday()`);
  assert.ok(today.length === 1 && today[0].interest === "Aviation" && today[0].lesson === 1 && today[0].kinds.join() === "Show it" && today[0].minutes === 8 + 12 + 8 + 12,
    JSON.stringify(today));
  const view = (await env.run(`pathsView()`))[0];
  assert.ok(view.today && view.week.minutes === 120, "the plans list carries the week");
  assert.ok(!JSON.stringify(env.local.paths).match(/streak|missed|behind/i), "nothing records missed days");
  await env.run(`pathWeekSet(${id}, null)`);
  assert.ok(!env.local.paths[0].week && !(await env.run(`pathsView()`))[0].today, "no schedule");
});

test("paths: an interest with a goal, an ordered plan, lessons as challenges, and progress by lessons demonstrated", async () => {
  const env = fresh();
  assert.strictEqual((await env.run(`pathAdd({ interest: "" })`)).result, "error");
  const { path } = await env.run(`pathAdd({ interest: "Aviation", goal: "Earn a private pilot's license" })`);
  assert.strictEqual((await env.run(`pathAdd({ interest: "aviation", goal: "Earn a private pilot's license" })`)).existed, true, "the same interest and goal once");
  assert.strictEqual((await env.run(`pathNext(${JSON.stringify(path.id)})`)).needs, "plan", "a new interest needs its plan drafted");
  const lesson = (t, unit) => ({ title: t, kind: "understand", minutes: 20, success: `Explain ${t.toLowerCase()} in your own words.`, unit,
    plan: [{ title: "Watch", look: "", minutes: 12, search: t.toLowerCase(), guess: "What do you think?" }, { title: "Attempt", look: "", minutes: 8, search: "" }] });
  const plan = { title: "Earn a private pilot's license", scope: "The ground knowledge; flying needs an instructor.", measure: "Ground knowledge",
    confirm: "Requirements change: confirm them with your flight instructor and the FAA.",
    units: [{ title: "How a plane flies", about: "Lift, drag, thrust", lessons: 2 }, { title: "Weather", about: "", lessons: 2 }, { title: "Airspace", about: "", lessons: 2 }],
    outside: [{ title: "Get an FAA medical certificate", after: 1, note: "From an aviation medical examiner." }],
    lessons: [lesson("How does a wing make lift?", 1), lesson("Why can a plane stall at any speed?", 1), lesson("How do clouds form?", 2)] };
  const saved = await env.run(`pathPlanSave(${JSON.stringify(path.id)}, ${JSON.stringify(plan)})`);
  assert.strictEqual(saved.path.lessons.length, 3);
  let g = await env.run(`pathGet(${JSON.stringify(path.id)})`);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(g.progress)), { percent: 0, done: 0, total: 6, next: { title: "How a plane flies", outside: false, left: 2, unit: 1 }, unitIndex: 0, measure: "Ground knowledge" });
  const next = await env.run(`pathNext(${JSON.stringify(path.id)})`);
  assert.strictEqual(next.lesson.title, "How does a wing make lift?", "picking it up: the first lesson, in order");
  const begun = await env.run(`pathLessonBegin(${JSON.stringify(path.id)}, "l1")`);
  assert.ok(begun.result === "applied" && env.local.purpose.pathRef.lessonId === "l1" && env.local.purpose.challenge.status === "active", "a lesson runs as a challenge on an aim");
  assert.strictEqual((await env.run(`pathNext(${JSON.stringify(path.id)})`)).resume, env.local.purpose.id, "picking it up again resumes the lesson in progress");
  await env.run(`challengeResult(${JSON.stringify(env.local.purpose.id)}, { outcome: "partly", answer: "Air goes over it." })`);
  g = await env.run(`pathGet(${JSON.stringify(path.id)})`);
  assert.strictEqual(g.progress.done, 0, "only what's demonstrated counts");
  await env.run(`challengeResult(${JSON.stringify(env.local.purpose.id)}, { outcome: "demonstrated", answer: "It turns air down." })`);
  g = await env.run(`pathGet(${JSON.stringify(path.id)})`);
  assert.ok(g.progress.done === 1 && g.progress.percent === 17 && g.progress.next.left === 1, "a sixth of the path; one lesson to the first checkpoint");
  await env.run(`pathLessonBegin(${JSON.stringify(path.id)}, "l2")`);
  await env.run(`challengeResult(${JSON.stringify(env.local.purpose.id)}, { outcome: "demonstrated", answer: "Angle." })`);
  g = await env.run(`pathGet(${JSON.stringify(path.id)})`);
  assert.deepStrictEqual(JSON.parse(JSON.stringify(g.progress.next)), { title: "Get an FAA medical certificate", outside: true, left: 0 }, "the next checkpoint can be a step outside Aim");
  await env.run(`pathOutsideDone(${JSON.stringify(path.id)}, "o1")`);
  assert.strictEqual((await env.run(`pathGet(${JSON.stringify(path.id)})`)).progress.next.title, "Weather", "marked done: on to the next unit");
  const ctx = await env.run(`pathContext(${JSON.stringify(path.id)})`);
  assert.ok(ctx.existing.units.length === 3 && ctx.existing.done.length === 2 && ctx.existing.done.every(d => d.outcome === "demonstrated"), "continuing sends the units and what was done");
  await env.run(`pathLessonBegin(${JSON.stringify(path.id)}, "l3")`);
  await env.run(`challengeResult(${JSON.stringify(env.local.purpose.id)}, { outcome: "demonstrated", answer: "Cooling air." })`);
  assert.strictEqual((await env.run(`pathNext(${JSON.stringify(path.id)})`)).needs, "lessons", "out of detailed lessons: time for the next five");
  await env.run(`pathPlanSave(${JSON.stringify(path.id)}, ${JSON.stringify({ lessons: [lesson("What is a front?", 2), lesson("How does a wing make lift?", 1)] })})`);
  assert.deepStrictEqual((await env.run(`pathGet(${JSON.stringify(path.id)})`)).path.lessons.map(l => l.title).slice(-1), ["What is a front?"], "new lessons are added once each; the plan's big picture stays");
  assert.strictEqual(JSON.parse(JSON.stringify(await env.run(`pathsView()`)))[0].progress.done, 3);
  await env.run(`pathRemove(${JSON.stringify(path.id)})`);
  assert.strictEqual((await env.run(`pathsView()`)).length, 0);
});

test("paths for Continue Learning (0.73): the lesson you're on and a subject for its picture", async () => {
  const env = fresh();
  await env.run(`pathAdd({ interest: "Ancient Rome", goal: "Explain how the Roman Republic worked" })`);
  let [v] = JSON.parse(JSON.stringify(await env.run(`pathsView()`)));
  assert.ok(v.subject === "history" && v.lesson === null, "no plan yet: no lesson");
  const lesson = (title, unit) => ({ title, kind: "understand", minutes: 20, difficulty: "intro", why: "x", success: "Explain it in your own words.", materials: [], safety: "", unit,
    plan: [{ title: "Watch", look: "", minutes: 12, search: "rome", guess: "" }, { title: "Attempt", look: "", minutes: 8, search: "", guess: "" }] });
  await env.run(`pathPlanSave(${JSON.stringify(v.id)}, ${JSON.stringify({ title: "The Republic", scope: "", measure: "", confirm: "", units: [{ title: "Kings to consuls", about: "", lessons: 2 }, { title: "The plebs", about: "", lessons: 2 }], outside: [],
    lessons: [lesson("Why did Rome throw out its last king?", 1), lesson("Why two consuls?", 1)] })})`);
  env.local.paths[0].lessons[0].status = "completed";
  [v] = JSON.parse(JSON.stringify(await env.run(`pathsView()`)));
  assert.deepStrictEqual(v.lesson, { n: 2, title: "Why two consuls?" }, "the next lesson, numbered");
});

test("the Weekly Challenge (0.76): the story's rules decide every path; this week's story and your playthrough are kept for the week", async () => {
  const env = fresh();
  const sample = fs.readFileSync(path.join(__dirname, "..", "weekly-sample.json"), "utf8");
  const r = (code) => JSON.parse(JSON.stringify(env.run(code)));
  env.run(`var S = wkTidy(${sample}, { forPublish: true }).story;`);
  assert.ok(env.run("S") && env.run("S.chapters.length") === 9 && env.run("S.sources.length") === 6, "the first story is ready to publish");
  // A calculation: two tries, then the answer and its method; a wrong one costs what the story says.
  env.run("var P = wkEnter(S, wkStart(S));");
  assert.deepStrictEqual(r("wkProgress(S, P)"), { n: 1, of: 8 }, "eight chapters, unless a choice adds one");
  let x = r("wkCalculate(S, P, 'lots')");
  assert.ok(x.error, "not a number");
  x = r("(P = wkCalculate(S, P, 5000).play, wkCalculate(S, P, 6000))");
  assert.ok(!x.right && x.answer === 6912 && /0\.08/.test(x.method) && x.play.vars.days === 85 && x.play.chapter === 1, JSON.stringify(x));
  env.run("P = wkCalculate(S, wkEnter(S, wkStart(S)), '6,912').play");
  assert.ok(env.run("P.log[0].right && P.vars.days === 90"), "right the first time, with a comma");
  // A choice can't spend money you don't have.
  env.run("P = wkCalculate(S, wkEnter(S, P), 441).play");
  env.run("var Q = wkCopy(P); Q.vars.budget = 1000;");
  assert.ok(r("wkChoose(S, wkEnter(S, Q), 'pn6', 'x')").error, "too expensive");
  // PN4 brings a chapter of its own: the pressure test, where it can still be put right.
  env.run("var B = wkChoose(S, wkEnter(S, P), 'pn6').play; P = wkChoose(S, wkEnter(S, P), 'pn4', 'cheapest').play;");
  assert.ok(env.run("P.flags.includes('underRated') && P.vars.budget === 31000 && P.vars.days === 55"));
  assert.deepStrictEqual(r("wkProgress(S, P)"), { n: 4, of: 9 }, "PN4: the pressure test is ahead");
  assert.deepStrictEqual(r("wkProgress(S, B)"), { n: 4, of: 8 }, "PN6: it isn't");
  // The morning rush, then where the tank goes.
  env.run("P = wkCalculate(S, wkEnter(S, P), 1224).play; P = wkChoose(S, wkEnter(S, P), 'knoll').play;");
  // The budget: over what's left is refused; a part left short is flagged; what isn't spent stays in hand.
  env.run("P = wkEnter(S, P)");
  assert.ok(r("wkAllocate(S, P, { tank: 40000 })").error, "more than what's left");
  x = r("wkAllocate(S, P, { tank: 10000, taps: 6000, labor: 4000 }, 'cut labor')");
  assert.ok(x.short.length === 1 && x.short[0].id === "labor" && x.play.vars.days === 40 && x.play.vars.budget === 11000 && x.play.flags.includes("short-labor"), JSON.stringify(x.short));
  env.run("P = wkAllocate(S, P, { tank: 10000, taps: 6000, labor: 8000 }).play;");
  assert.strictEqual(env.run("wkChapterOf(S, P).id"), "test", "PN4: the pressure test comes next");
  assert.strictEqual(env.run("wkChapterOf(S, wkAllocate(S, wkEnter(S, wkChoose(S, wkEnter(S, wkCalculate(S, wkEnter(S, B), 1224).play), 'knoll').play), { tank: 10000, taps: 6000, labor: 8000 }).play).id"), "storm",
    "PN6: straight on to the storm");
  // Put right with an open tank halfway down: the best ending is still there.
  env.run(`var F = wkChoose(S, wkEnter(S, P), "breaktank").play; F = wkChoose(S, wkEnter(S, F), "secure").play; F = wkChoose(S, wkEnter(S, F), "caretakers").play;`);
  assert.ok(env.run("F.done") && env.run("wkEnding(S, F).title") === "Water before the dry season" && env.run("F.vars.budget") === 4700);
  // Run above its rating: it splits, whatever else goes well.
  env.run(`var R = wkChoose(S, wkEnter(S, P), "run").play; R = wkChoose(S, wkEnter(S, R), "secure").play; R = wkChoose(S, wkEnter(S, R), "caretakers").play;`);
  assert.strictEqual(env.run("wkEnding(S, R).title"), "A split at the bottom", "the first ending that holds");
  // Over the ridge: water can't climb above its source; nearly four weeks lost.
  env.run(`var G = wkChoose(S, wkEnter(S, wkAllocate(S, wkEnter(S, wkChoose(S, wkEnter(S, wkCalculate(S, wkEnter(S, B), 1224).play), "knoll").play), { tank: 10000, taps: 6000, labor: 8000 }).play), "ridge").play;`);
  assert.ok(env.run("G.vars.days") === 31 && env.run("G.flags.includes('overRidge')"));
  // A tank level with the taps, and no one to look after it.
  env.run(`var L = wkChoose(S, wkEnter(S, wkCalculate(S, wkEnter(S, B), 1224).play), "square").play; L = wkAllocate(S, wkEnter(S, L), { tank: 10000, taps: 6000, labor: 8000 }).play;
    L = wkChoose(S, wkEnter(S, L), "secure").play;`);
  assert.strictEqual(env.run("wkEnding(S, wkChoose(S, wkEnter(S, L), 'caretakers').play).title"), "Water at a trickle");
  env.run(`var K = wkChoose(S, wkEnter(S, wkCalculate(S, wkEnter(S, B), 1224).play), "knoll").play; K = wkAllocate(S, wkEnter(S, K), { tank: 10000, taps: 6000, labor: 8000 }).play;
    K = wkChoose(S, wkEnter(S, K), "secure").play;`);
  assert.strictEqual(env.run("wkEnding(S, wkChoose(S, wkEnter(S, K), 'leave').play).title"), "It worked, for a while");
  // A recount, steel, too few hands and a storm push it past the dry season.
  env.run(`P = wkStart(S); P = wkCalculate(S, wkEnter(S, P), 1).play; P = wkCalculate(S, wkEnter(S, P), 1).play; P = wkCalculate(S, wkEnter(S, P), 441.45).play;
    P = wkChoose(S, wkEnter(S, P), "steel").play; P = wkCalculate(S, wkEnter(S, P), 1224).play; P = wkChoose(S, wkEnter(S, P), "knoll").play;
    P = wkAllocate(S, wkEnter(S, P), { tank: 10000, taps: 4000, labor: 0 }).play; P = wkChoose(S, wkEnter(S, P), "push").play;`);
  assert.ok(r("wkAffordable(P, S.chapters[8].options[0])") === false, "nothing left for caretakers");
  env.run(`P = wkChoose(S, wkEnter(S, P), "district").play;`);
  assert.strictEqual(env.run("wkEnding(S, P).title"), "Not before the dry season");
  // Only if: the first chapter is for everyone; a later one keeps its condition.
  const only = r(`wkTidy({ ...S, chapters: S.chapters.map((c, i) => i === 0 ? { ...c, when: { flags: ["x"] } } : c) })`).draft;
  assert.ok(!only.chapters[0].when && only.chapters[6].when.flags[0] === "underRated");
  // Checking a story: what's missing is listed; a picture and two sources only to publish.
  const t = r(`wkTidy({ title: "T", premise: "P", chapters: [{ kind: "choose", title: "a", scene: "b", options: [{ label: "x" }] }], endings: [] }, { forPublish: true })`);
  assert.ok(!t.story && t.problems.some(p => /two options/.test(p)) && t.problems.some(p => /ending/.test(p)) && t.problems.some(p => /picture/.test(p)), JSON.stringify(t.problems));
  assert.ok(!r(`wkTidy({ ...S, image: "javascript:alert(1)" })`).draft.image, "only https or bundled pictures");
  assert.strictEqual(env.run(`wkWeekOf("2026-11-26")`), "2026-11-23", "a Thursday's week starts Monday");
  assert.strictEqual(env.run(`wkWeekOf("2026-11-23")`), "2026-11-23");
  // This week's story, cached for the week; a stand-in, asked about again hourly.
  const week = env.run("wkWeekOf(localDay())");
  let c = JSON.parse(JSON.stringify(await env.run("weeklyCached()")));
  assert.ok(c.week === week && !c.fresh && c.story === null && c.state === null);
  await env.run(`weeklyCacheSave(${JSON.stringify(week)}, null)`);
  assert.ok(!(await env.run("weeklyCached()")).fresh, "an empty answer (as older versions kept) is never fresh: ask again (0.82.1)");
  // A story standing in (the first one, built in, or one carried from an earlier week): asked about again hourly (0.82.1).
  await env.run(`weeklyCacheSave(${JSON.stringify(week)}, S, "first")`);
  assert.ok((await env.run("weeklyCached()")).fresh && (await env.run("weeklyCached()")).from === "first", "a stand-in, for now");
  env.advance(61 * MIN);
  assert.ok(!(await env.run("weeklyCached()")).fresh, "an hour later, ask whether one's been published");
  await env.run(`weeklyCacheSave(${JSON.stringify(week)}, S)`);
  c = JSON.parse(JSON.stringify(await env.run("weeklyCached()")));
  assert.ok(c.fresh && c.story.title === "A Resilient Water System");
  env.advance(3 * 60 * MIN);
  assert.ok((await env.run("weeklyCached()")).fresh, "published for this week: kept all week");
  // Your playthrough: kept for the week, within reason; a new week starts fresh.
  assert.strictEqual((await env.run(`weeklyPlaySave({ week: "nope" })`)).result, "invalid");
  assert.strictEqual((await env.run(`weeklyPlaySave({ week: ${JSON.stringify(week)}, big: "x".repeat(70000) })`)).result, "too-large");
  await env.run(`weeklyPlaySave({ week: ${JSON.stringify(week)}, ids: "flow", play: P })`);
  assert.ok((await env.run("weeklyCached()")).state.play.done);
  env.local.weeklyPlay.week = "2000-01-03"; env.local.weeklyCache.week = "2000-01-03";
  c = JSON.parse(JSON.stringify(await env.run("weeklyCached()")));
  assert.ok(c.state === null && c.story === null && !c.fresh, "a new week starts fresh");
  // An editor's playtest: kept apart from the real playthrough, for six hours.
  assert.strictEqual((await env.run(`weeklyPlaySave({ week: ${JSON.stringify(week)}, play: P }, true)`)).result, "invalid", "no playtest to save into");
  await env.run(`weeklyPlaytestSet(${JSON.stringify(week)}, S)`);
  await env.run(`weeklyPlaySave({ week: ${JSON.stringify(week)}, play: P }, true)`);
  const pt = JSON.parse(JSON.stringify(await env.run("weeklyPlaytestGet()")));
  assert.ok(pt.story.title && pt.state.play.done && env.local.weeklyPlay.week === "2000-01-03", "the real playthrough wasn't touched");
  env.advance(7 * 60 * MIN);
  assert.strictEqual(await env.run("weeklyPlaytestGet()"), null, "a playtest lasts six hours");
});

test("subjects: EMS and medications read as health", async () => {
  const env = fresh();
  assert.strictEqual((await env.run(`aimSubject({ text: "Understand how airplane stalls work" })`)).id, "aviation", "airplane is aviation, not just plane");
  assert.strictEqual((await env.run(`aimSubject({ text: "Fly a glider solo" })`)).id, "aviation");
  assert.strictEqual((await env.run(`aimSubject({ text: "EMT medications for my cert exam" })`)).id, "health");
  assert.strictEqual((await env.run(`aimSubject({ text: "How nitroglycerin works for cardiac chest pain" })`)).id, "health");
});

(async () => {
  let failed = 0;
  for (const [name, fn] of tests) {
    try { await fn(); console.log("  ok  " + name); }
    catch (e) { failed++; console.log("  FAIL " + name + "\n       " + e.message); }
  }
  console.log(failed ? `${failed} failed` : `all ${tests.length} passed`);
  process.exit(failed ? 1 : 0);
})();
