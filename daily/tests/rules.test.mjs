// The days and the rules, without a browser. Run: node daily/tests/rules.test.mjs
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url), core = fileURLToPath(new URL("../extension/core/", import.meta.url));
globalThis.self = globalThis;
for (const f of ["days-1", "days-2", "engine", "store"]) require(core + f + ".js");
const E = AimEngine, days = AimDays;
let n = 0;
const test = (name, f) => { const ok = () => { n++; console.log("  ok   " + name); }; const no = e => { console.log("  FAIL " + name + "\n       " + e.message); process.exitCode = 1; }; try { const r = f(); return r?.then ? r.then(ok, no) : ok(); } catch (e) { no(e); } };
const noon = d => { const t = new Date(2026, 2, 1 + d, 12).getTime(); return { now: t, today: E.dateOf(t) }; };
const solve = t => (t.kind === "pick" ? t.options.findIndex(o => o.ok) : t.kind === "order" ? t.items.map((_, i) => i) : t.answer);
const wrong = t => (t.kind === "pick" ? t.options.map((o, i) => i).filter(i => !t.options[i].ok) : t.kind === "order" ? [solve(t).reverse(), solve(t).reverse()] : [t.answer * 3 + 9, t.answer * 4 + 9]);
const must = r => { assert.ok(!r.error, r.error); return r.state; };
function play(s, d, { choose = 0, right = true, mode = "study" } = {}) {
  const day = E.nextDay(s), at = noon(d);
  if (mode === "study") s = must(E.act(s, { do: "study" }, at));
  s = must(E.act(s, { do: mode === "study" ? "ready" : "blind" }, at));
  const t = E.testFor(s, day);
  if (right) s = must(E.act(s, { do: "answer", value: solve(t) }, at)); else for (const v of wrong(t).slice(0, 2)) s = must(E.act(s, { do: "answer", value: v }, at));
  return must(E.act(s, { do: "decide", option: day.decide.options[typeof choose === "function" ? choose(day, s) : choose].id, why: " because " }, at));
}
const year = (s, from, opt) => { let d = from; while (!E.ended(s)) s = play(s, d++, opt); return s; };

test("28 days, seven a season, in order, each changing its own part of the valley", () => {
  assert.equal(days.length, 28);
  assert.deepEqual(days.map(d => d.season), E.SEASONS.flatMap(k => Array(7).fill(k)));
  assert.equal(new Set(days.map(d => d.id)).size, 28); assert.equal(new Set(days.map(d => d.slot)).size, 28);
});
test("every day is complete: a story, three topics to study, a question, three choices, a lesson", () => {
  for (const d of days) {
    assert.ok(d.title && d.teaser && d.subject && d.scene.length >= 2 && d.lesson, d.id);
    assert.equal(d.topics.length, 3, d.id); assert.equal(d.decide.options.length, 3, d.id);
    for (const t of d.topics) assert.ok(t.name && t.q.endsWith("?") && t.primer.length > 120 && t.search && t.read.length === 2 && /^[\w():,'\-]+$/.test(t.read[1]), d.id + " " + t.name);
    for (const o of d.decide.options) { assert.ok(o.label && o.detail && o.outcome, d.id + " " + o.id); assert.ok(Object.values(o.effects).some(Boolean) && Object.keys(o.effects).every(k => E.METERS.includes(k)), d.id + " " + o.id); }
    assert.ok(d.test.method && d.test.gain, d.id);
    if (d.test.kind === "pick") { assert.equal(d.test.options.filter(o => o.ok).length, 1, d.id); for (const o of d.test.options) assert.ok(o.ok || o.note, d.id + ": say why it's wrong"); }
  }
});
test("no choice is simply better than another on the same day", () => {
  for (const d of days) for (const a of d.decide.options) for (const b of d.decide.options) if (a !== b)
    assert.ok(!E.METERS.every(k => (a.effects[k] || 0) >= (b.effects[k] || 0)) || a.alts || b.alts || JSON.stringify(a.effects) === JSON.stringify(b.effects), `${d.id}: ${a.id} beats ${b.id}`);
});
test("every condition names something earlier that exists", () => {
  for (const [i, d] of days.entries()) for (const c of [...(d.echo || []), ...d.decide.options.flatMap(o => o.alts || [])]) {
    const m = c.if.match(/^(\w+)=([\w|]+)$/);
    if (!m) { assert.match(c.if, /^(water|food|power|people)(<|>=)\d+$/); continue; }
    const from = days.findIndex(x => x.slot === m[1]);
    assert.ok(from >= 0 && from < i, `${d.id}: ${c.if}`);
    for (const id of m[2].split("|")) assert.ok(days[from].decide.options.some(o => o.id === id), `${d.id}: ${c.if}`);
  }
});
test("the numbers are right, worked out again from what the day tells you, for every set of numbers", () => {
  // Each formula reads only the numbers on the page.
  const F = { spring: ([l, t]) => l / t * 86400, seed: ([s, k]) => 1200 / (k / s), flood: ([m, t, w, d]) => m / t * w * d, mill: ([q, , h]) => q * h * 9.81, meadow: ([g, e]) => g * 2 / 3 / e, music: ([, , l]) => l * 2 / 3,
    count: ([p, d]) => p * .5 * d, timber: ([o, s, l]) => l / s * o, warm: ([a, u, d]) => a * u * d, lights: ([b, k, w]) => b / (k * w), pass: ([c, , r]) => c * r / 1e5, fever: x => x, beacon: x => x };
  let sets = 0;
  for (const d of days.filter(x => x.test.kind === "number")) {
    assert.ok(F[d.id], d.id);
    const all = [d.test];
    if (d.test.vary) for (let i = 0; i < 8; i++) all.push({ ...d.test, ...d.test.vary(l => l[i % l.length]) });
    for (const t of all) {
      const nums = s => [...s.replace(/(\d),(\d{3})/g, "$1$2").matchAll(/\d+(\.\d+)?/g)].map(m => +m[0]);
      let want;
      if (d.id === "beacon") want = 2 ** { four: 4, five: 5, six: 6, seven: 7 }[t.q.match(/four|five|six|seven/)[0]];
      else if (d.id === "fever") want = nums(t.givens[1])[0] ** { three: 3, four: 4, five: 5, six: 6 }[t.q.match(/three|four|five|six/)[0]];
      else if (d.id === "music") want = nums(t.q)[0] * 2 / 3;
      else if (d.id === "pass") want = nums(t.givens[0])[0] * 25000 / 1e5;
      else if (d.id === "mill") { const g = t.givens.map(nums); want = g[0][0] * g[1][0] * 9.81; }
      else want = F[d.id](t.givens.flatMap(nums));
      assert.ok(Math.abs(want - t.answer) <= Math.abs(want) * .001 + 1e-9, `${d.id}: ${t.givens?.join(" ")} → ${want}, not ${t.answer}`);
      assert.ok(t.method.replace(/,/g, "").includes(String(t.answer)), `${d.id}: the method should reach ${t.answer}: ${t.method}`);
      sets++;
    }
  }
  assert.ok(sets > 80);
  for (const d of days.filter(x => x.test.kind === "dial")) assert.ok(d.test.answer > d.test.min && d.test.answer < d.test.max && Math.abs(d.test.start - d.test.answer) > d.test.tol);
});
test("the one-true-note puzzle has exactly one answer, and it's the ash", () => {
  const ok = ["gate", "ash", "trough"].filter(p => [p === "gate", p !== "ash", p !== "gate"].filter(Boolean).length === 1);
  assert.deepEqual(ok, ["ash"]);
});
test("numbers are read the way people write them", () => {
  for (const [x, v] of [["34,560", 34560], ["34 560 liters", 34560], ["1.6 km", 1.6], ["1,6", 1.6], [".5", .5], ["32", 32], ["-4", -4]]) assert.equal(E.readNumber(x), v, x);
  for (const x of ["", "abc", null, "1.2.3", ","]) assert.ok(Number.isNaN(E.readNumber(x)), String(x));
});
test("study is the default, blind is allowed, and the record says which", () => {
  let s = E.fresh("a");
  s = play(s, 0); assert.equal(s.log[0].mode, "study"); assert.equal(s.log[0].why, "because");
  s = play(s, 1, { mode: "blind" }); assert.equal(s.log[1].mode, "blind");
});
test("one day a day: the next opens at midnight, missed days wait, and studying ahead is fine", () => {
  let s = play(E.fresh("a"), 0);
  assert.match(E.act(s, { do: "blind" }, noon(0)).error, /midnight/);
  const ahead = must(E.act(s, { do: "study" }, noon(0)));
  assert.equal(ahead.now.id, days[1].id); assert.match(E.act(ahead, { do: "ready" }, noon(0)).error, /midnight/);
  assert.ok(!E.act(ahead, { do: "ready" }, noon(1)).error); assert.ok(!E.act(s, { do: "ready" }, noon(9)).error);
  assert.equal(E.locked(s, noon(-1).today), true, "crossing time zones doesn't open a second day"); assert.equal(E.locked(s, noon(-30).today), false, "a clock that was wrong doesn't lock you out");
});
test("two tries, then the answer; a right answer helps the valley and a wrong one doesn't", () => {
  let s = must(E.act(E.fresh("a"), { do: "blind" }, noon(0)));
  const t = E.testFor(s, days[0]), [a, b] = wrong(t);
  let r = E.act(s, { do: "answer", value: a }, noon(0)); assert.equal(r.right, false); assert.ok(r.note); assert.equal(r.state.now.phase, "test");
  assert.ok(E.act(r.state, { do: "answer", value: a }, noon(0)).error, "not the same wrong one twice");
  r = E.act(r.state, { do: "answer", value: b }, noon(0)); assert.equal(r.state.now.phase, "decide"); assert.equal(r.state.now.test.right, false);
  assert.ok(E.act(r.state, { do: "decide", option: "nonsense" }, noon(0)).error);
  const no = must(E.act(r.state, { do: "decide", option: "truss" }, noon(0))), yes = play(E.fresh("a"), 0);
  assert.equal(yes.world.people - no.world.people, 1);
});
test("earlier decisions come back: the flood and the harvest depend on the bridge and the fields", () => {
  const after = (bridge, slot) => { let s = E.fresh("a"), d = 0; for (;;) { const x = E.nextDay(s); s = play(s, d++, { choose: x.id === "bridge" ? bridge : x.id === "fields" ? 1 : 0 }); if (x.id === slot) return s.log.at(-1); } };
  assert.match(JSON.stringify(after(2, "flood").lines), /rope bridge and takes it/); assert.match(JSON.stringify(after(1, "flood").lines), /stone arch stands/);
  assert.match(JSON.stringify(after(2, "count").lines), /thin and pale.*sacks, on backs/);
});
test("a whole year, then again: new numbers, last year's choice remembered, the old valley kept", () => {
  let s = year(E.fresh("a"), 0, { choose: 1 });
  assert.equal(s.log.length, 28); assert.equal(Object.keys(s.world.built).length, 28); assert.ok(E.ending(s.world).title);
  s = must(E.act(s, { do: "again" }, noon(28)));
  assert.equal(s.telling, 1); assert.equal(s.past.length, 1); assert.deepEqual(s.world.built, {});
  assert.equal(E.lastTime(s, "bridge").opt, "arch");
  const spring = days[1]; assert.notEqual(E.testFor(s, spring).answer, spring.test.answer);
  s = year(s, 30, { choose: 2 }); assert.equal(s.log.length, 56);
  assert.deepEqual(E.tidy(JSON.parse(JSON.stringify(s))), s, "a saved year comes back exactly");
});
test("every ending can happen, and care does better than carelessness", () => {
  const seen = {}, score = {}; let k = 7; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (const [name, right] of [["careless", .1], ["careful", .95]]) for (let i = 0; i < 150; i++) {
    let s = E.fresh(name + i), d = 0; while (!E.ended(s)) s = play(s, d++, { choose: () => Math.floor(rnd() * 3), right: rnd() < right });
    const t = E.ending(s.world).title; seen[t] = (seen[t] || 0) + 1; score[name] = (score[name] || 0) + E.METERS.reduce((a, m) => a + s.world[m], 0);
  }
  assert.ok(score.careful > score.careless * 1.15, JSON.stringify(score)); assert.equal(Object.keys(seen).length, 4, JSON.stringify(seen));
});
test("the filter: quiet until the day is done, strict while studying, off after, and it does as it's told", () => {
  let s = E.fresh("a"); const at = noon(0), mode = (x, a = at) => E.filterFor(x, a).mode;
  assert.equal(mode(s), "quiet");
  const st = must(E.act(s, { do: "session", topic: 1 }, at)); assert.equal(mode(st), "strict"); assert.equal(mode(st, noon(1)), "quiet", "a session ends with its day");
  const up = must(E.act(s, { do: "study" }, at)); assert.equal(mode(up), "strict", "studying starts with the study page"); assert.equal(mode(must(E.act(up, { do: "back" }, at))), "quiet"); assert.equal(mode(must(E.act(up, { do: "blind" }, at))), "quiet");
  assert.deepEqual(E.tidy(JSON.parse(JSON.stringify(up))), up); assert.equal(mode(must(E.act(play(s, 0), { do: "study" }, at))), "off", "the evening before, YouTube stays as it is until a topic is followed");
  assert.equal(mode(play(st, 0)), "off"); assert.equal(mode(play(st, 0), noon(1)), "quiet");
  const set = (x, v) => must(E.act(x, { do: "filter", value: v }, at));
  assert.equal(mode(set(play(s, 0), "always")), "quiet"); assert.equal(mode(set(s, "study")), "off"); assert.equal(mode(set(st, "study")), "strict"); assert.equal(mode(set(st, "off")), "off");
  const p = must(E.act(s, { do: "pause", minutes: 15 }, at)); assert.equal(mode(p), "off"); assert.equal(mode(p, { ...at, now: at.now + 16 * 6e4 }), "quiet");
  const all = must(E.act(s, { do: "pause", minutes: "today" }, at)); assert.equal(mode(all, { ...at, now: at.now + 11 * 36e5 }), "off"); assert.equal(mode(all, noon(1)), "quiet");
});
test("the valley moves unless it's asked to keep still, and that's remembered", () => {
  const s = E.fresh("a"), on = must(E.act(s, { do: "still", value: true }, noon(0)));
  assert.equal(s.settings.still, false); assert.equal(E.youtube(on, noon(0)).still, true); assert.equal(E.decode(E.encode(on)).settings.still, true);
  assert.equal(must(E.act(on, { do: "still", value: false }, noon(0))).settings.still, false); assert.equal(E.tidy({ v: 1, log: [], settings: { still: "yes" } }).settings.still, false);
});
test("every topic's own search and name count as on topic; everyday distractions almost never do", () => {
  for (const d of days) for (const t of d.topics) assert.ok(E.onTopic(t.search, d), d.id + " " + t.search);
  const noise = ["Funny Cats Compilation", "I Beat the Hardest Level in Minecraft", "Celebrity gossip roundup", "My morning routine 2026", "Unboxing the new phone", "Football highlights: City 3-2 United", "He said WHAT?? Drama channel", "Lo-fi beats to relax to"];
  let hits = 0; for (const d of days) for (const x of noise) if (E.onTopic(x, d)) hits++;
  assert.ok(hits <= days.length * noise.length * .05, `${hits} of ${days.length * noise.length} let through`);
});
test("a valley code goes there and back, and rubbish is refused or cleaned", () => {
  let s = play(play(E.fresh("a"), 0, {}), 1, {}); s.log[0].why = "Čeština, 日本語, “quotes” 🙂";
  const got = E.decode(E.encode(s)); assert.deepEqual(got.log, s.log); assert.deepEqual(got.world, s.world);
  for (const x of ["", "AIM1.", "AIM1.!!!", "AIM1.e30", "hello", null]) assert.equal(E.decode(x), null);
  const bad = E.tidy({ v: 1, log: [{ id: "nope", t: 0 }, 5, null], world: { water: 99, built: { bridge: "gold", well: "closed" } }, now: { id: "bridge", phase: "decide" }, settings: { filter: "x" }, past: 7, allowed: ["<script>"] });
  assert.equal(bad.log.length, 0); assert.equal(bad.world.water, E.START.water); assert.deepEqual(bad.world.built, { well: "closed" }); assert.equal(bad.now.phase, "test"); assert.equal(bad.settings.filter, "until"); assert.deepEqual(bad.allowed, []);
  assert.equal(E.act(s, { do: "load", code: "junk" }, noon(0)).state, s);
});
test("when two valleys meet, the one further along is kept", () => {
  const a = play(E.fresh("a"), 0), b = play(play(E.fresh("b"), 0), 1);
  assert.equal(E.further(a, b), b); assert.equal(E.further(b, a), b); assert.equal(E.further(null, a), a); assert.equal(E.further(E.fresh("z"), a), a);
});
await test("the store does one thing at a time", async () => {
  let kept = null; const at = noon(0), ask = makeAimStore({ read: async () => { await new Promise(r => setTimeout(r, 2)); return kept; }, write: async v => { await new Promise(r => setTimeout(r, 2)); kept = v; }, clock: () => at.now });
  await Promise.all([0, 1, 2].map(topic => ask({ do: "seen", topic }))); assert.deepEqual(kept.now.seen, [0, 1, 2]);
});
console.log(process.exitCode ? "\nSome failed." : `\nAll ${n} passed.`);
