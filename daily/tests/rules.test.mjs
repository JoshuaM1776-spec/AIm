// Spring and the rules, without a browser. Run: node daily/tests/rules.test.mjs
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import assert from "node:assert/strict";
const require = createRequire(import.meta.url), core = fileURLToPath(new URL("../extension/core/", import.meta.url));
globalThis.self = globalThis;
for (const f of ["kit", "year", "spring-1", "spring-2", "spring-3", "council", "visits", "engine", "store"]) require(core + f + ".js");
const E = AimEngine, U = AimUnits, Y = AimYear, V = AimVisits;
let n = 0;
const test = (name, f) => { const ok = () => { n++; console.log("  ok   " + name); }; const no = e => { console.log("  FAIL " + name + "\n       " + e.message); process.exitCode = 1; }; try { const r = f(); return r?.then ? r.then(ok, no) : ok(); } catch (e) { no(e); } };
const noon = d => { const t = new Date(2026, 2, 1 + d, 12).getTime(); return { now: t, today: E.dateOf(t) }; };
const solve = t => (t.kind === "pick" ? t.options.findIndex(o => o.ok) : t.kind === "order" ? t.items.map((_, i) => i) : t.answer);
const wrong = t => (t.kind === "pick" ? t.options.map((o, i) => i).filter(i => !t.options[i].ok) : t.kind === "order" ? [solve(t).reverse(), solve(t).reverse()] : [t.answer * 3 + 9, t.answer * 4 + 9]);
const must = r => { assert.ok(!r.error, r.error); return r.state; };
const same = x => JSON.stringify(x, (k, v) => (v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort()) : v));
const start = (level = "m", visits = false, seed = "a") => must(E.act(E.fresh(seed), { do: "begin", level, visits }, noon(0)));
// Plays whatever's open on day d. choose(ids) picks what to build; option(list, s) picks a decision.
function play(s, d, { right = true, mode = "study", choose = l => l[0], option = l => l[0].id } = {}) {
  const at = noon(d), go = m => { s = must(E.act(s, m, at)); };
  if (E.next(s, at.today).kind === "choose") go({ do: "choose", id: choose(E.open(s), s) });
  const ch = E.next(s, at.today);
  if (mode === "study" && ch.kind !== "trouble") { go({ do: "study" }); go({ do: "ready" }); } else go({ do: "blind" });
  const t = E.testFor(s, s.now);
  if (right) go({ do: "answer", value: solve(t) }); else for (const v of wrong(t).slice(0, 2)) go({ do: "answer", value: v });
  if (s.now) go({ do: "decide", option: option(E.optionsFor(s, s.now.id), s), why: " because " });
  return s;
}
const random = k => () => (k = (k * 16807) % 2147483647) / 2147483647;
// A whole spring, by somebody who's right this often. Calls each(before, after, day).
function spring(k, { p = .85, level = "h", blind = .3, all = false, gap = 0, each } = {}) {
  const r = random(k * 97 + 11); let s = start(level, true, "s" + k), d = 0;
  while (E.next(s, noon(d).today) && (all || !E.over(s))) {
    const was = s; s = play(s, d, { right: r() < p, mode: r() < blind ? "blind" : "study", choose: l => l[Math.floor(r() * l.length)], option: l => l[Math.floor(r() * l.length)].id });
    each?.(was, s, d); d += 1 + (r() < gap ? 5 : 0); assert.ok(s.log.length < 130, "spring never ends");
  }
  return s;
}

console.log("What there is to learn");
test("the year: four seasons of twelve, and everything named needs something earlier", () => {
  assert.deepEqual(Y.seasons.map(s => s.tech.length), [12, 12, 12, 12]);
  const seen = new Set();
  for (const s of Y.seasons) for (const [id, name, branch, needs, trouble, m, h, c] of s.tech) { assert.ok(name && Y.branches[branch] && (id === "radio" || Y.disasters[trouble]) && m && h && c, id); for (const x of needs) assert.ok(seen.has(x), `${id} needs ${x}`); assert.ok(!seen.has(id)); seen.add(id); }
  for (const [id, title, what, time] of Y.projects) assert.ok(seen.has(id) && title && what && time, title);
  for (const [id] of Y.seasons[0].tech) assert.ok(Y.projects.some(x => x[0] === id), id + " has something to try for real");
});
test("spring is all written: 12 technologies of five parts, two council questions, a last chapter", () => {
  for (const [id] of Y.seasons[0].tech) { const u = E.unit(id); assert.equal(u.parts.length, 5, id); assert.ok(u.trouble.length >= 1, id); }
  assert.deepEqual(U.filter(u => u.kind !== "tech").map(u => u.kind).sort(), ["council", "council", "finale"]); assert.equal(new Set(U.map(u => u.slot)).size, U.length);
  for (const u of U) for (const [i, p] of [...u.parts, ...(u.trouble || [])].entries()) {
    const at = u.id + " " + i; assert.ok(p.title && p.scene.length >= 1, at);
    if (p.use == null) for (const l of E.LEVELS) assert.ok(p[l], at + l); else { assert.ok(u.parts[p.use]); }
    if (p.hold !== undefined || p.fall !== undefined) assert.ok(p.hold && p.fall, at);
  }
  for (const u of U) for (const l of E.LEVELS) assert.ok(u.lesson[l].length > 40, u.id);
});
test("there's something to study before every challenge, at every level", () => {
  for (const u of U) u.parts.forEach((_, part) => { for (const lv of E.LEVELS) { const list = E.ideasFor({ ...start(lv), levels: {} }, { kind: "part", id: u.id, part }); assert.ok(list.length, `${u.id}.${part}${lv}`); for (const t of list) { assert.ok(t.name && t.q.endsWith("?") && t.text.length > 100 && t.search && t.read.length === 2 && !/\s/.test(t.read[1]), t.name); assert.ok(E.onTopic(t.search, [t]), t.search); } } });
});
test("every question, with every set of numbers, has an answer, and its working gets there", () => {
  let count = 0;
  const qs = U.flatMap(u => [...u.parts.map((_, i) => u.id + "." + i), ...(u.trouble || []).flatMap((t, i) => (t.use == null ? [u.id + ".t" + i] : []))]);
  for (const key of qs) for (const lv of E.LEVELS) {
    const q = E.questionAt(key, lv), all = E.sets(q.v).length, seen = new Set();
    for (let i = 0; i < all; i++) {
      const t = E.ask(q, i), at = `${key} ${lv} #${i}: `; count++; seen.add(t.q + t.given);
      assert.ok(!/undefined|NaN|Infinity|\[object/.test(JSON.stringify([t.q, t.given, t.method])), at + t.method); assert.ok(t.q && t.method, at);
      if (t.kind === "pick") { assert.equal(t.options.filter(o => o.ok).length, 1, at); for (const o of t.options) assert.ok(o.ok || o.note, at + "say why it's wrong"); }
      else if (t.kind === "order") assert.ok(t.items.length >= 4 && t.show.some((x, j) => x !== j), at);
      else { assert.ok(Number.isFinite(t.answer) && t.answer !== 0, at + t.answer); assert.ok(t.method.includes(AimKit.F(t.answer)), at + `no ${AimKit.F(t.answer)} in “${t.method}”`); if (t.kind === "dial") assert.ok(t.answer > t.min && t.answer < t.max && Math.abs(t.start - t.answer) > t.tol, at); }
      assert.equal(E.judge(t, solve(t)).right, true, at); if (t.kind === "number") { assert.equal(E.judge(t, AimKit.F(t.answer)).right, true, at + "as it's printed"); assert.equal(E.judge(t, t.answer * 1.2).right, false, at); }
    }
    assert.equal(seen.size, all, key + lv + ": the numbers can be seen in the question");
  }
  assert.ok(count > 1000, String(count));
});
test("a few of them, worked out here by hand", () => {
  const at = (key, lv, v) => { const q = E.questionAt(key, lv); return q.f(v); }, near = (a, b) => assert.ok(Math.abs(a - b) < Math.abs(b) * .001, `${a} ${b}`);
  near(at("bridge.0", "h", { F: 400, a: 30 }), 200); near(at("bridge.0", "c", { P: 12, a: 30 }), 12); near(at("bridge.1", "h", { W: 3000, x: 2, L: 8 }), 750); near(at("bridge.3", "c", { w: 2, L: 4 }), 4); near(at("bridge.t0", "h", { W: 2400, x: 3 }), 1800);
});
test("no choice is simply better than another at the same level", () => {
  for (const u of U) for (const lv of E.LEVELS) { const c = u.parts.at(-1).choose; if (!c || u.kind === "council") continue; const list = c.options.filter(o => !o.lv || o.lv.includes(lv));
    for (const o of list) assert.ok(o.label && o.detail && o.outcome && Object.keys(o.effects).every(k => E.ALL.includes(k)), u.id + o.id);
    for (const a of list) for (const b of list) if (a !== b && same(a.effects) !== same(b.effects)) assert.ok(!E.ALL.every(k => (a.effects[k] || 0) >= (b.effects[k] || 0)), `${u.id}: ${a.id} beats ${b.id}`); }
});
test("how to decide, and how to pay: more ways at higher levels, each with history on both sides", () => {
  for (const id of ["govern", "tax"]) { const s = lv => ({ ...start(lv), levels: { [id]: lv } }); assert.equal(E.optionsFor(s("m"), id).length, 3); assert.ok(E.optionsFor(s("c"), id).length > 3); for (const o of E.unit(id).parts.at(-1).choose.options) assert.ok(o.worked.length > 60 && o.failed.length > 60, o.id); }
});
test("visits: four things to do, a harder question back, a passage each, and nothing marked right", () => {
  assert.equal(V.length, 6);
  for (const v of V) { assert.equal(v.replies.length, 4); assert.ok(v.title && v.scene.length && v.later); for (const r of v.replies) { assert.equal(r.length, 5, v.id); assert.ok(r[1].includes("?") || r[1].length > 40, v.id); assert.match(r[4], /^(\d )?[A-Z][a-z]+ \d+:\d+/); } for (const l of E.LEVELS) assert.ok(v[l].title && v[l].text.length && v[l].ask.includes("?"), v.id); assert.ok(!/"?(ok|right|correct)"?:/.test(JSON.stringify(v)), v.id); }
});

console.log("How it plays");
test("numbers are read the way people write them", () => {
  for (const [x, v] of [["34,560", 34560], ["34 560 liters", 34560], ["1.6 km", 1.6], ["1,6", 1.6], [".5", .5], ["32", 32], ["-4", -4], ["−4", -4]]) assert.equal(E.readNumber(x), v, x);
  for (const x of ["", "abc", null, "1.2.3", ","]) assert.ok(Number.isNaN(E.readNumber(x)), String(x));
});
test("you pick what to build, only what's open, and can change your mind until you've begun", () => {
  let s = start(); assert.deepEqual(E.open(s), ["bridge", "spring", "fields", "clock"]); assert.equal(E.next(s, noon(0).today).kind, "choose");
  assert.ok(E.act(s, { do: "choose", id: "levee" }, noon(0)).error); assert.ok(E.act(s, { do: "blind" }, noon(0)).error);
  s = must(E.act(s, { do: "choose", id: "clock" }, noon(0))); s = must(E.act(s, { do: "study" }, noon(0))); s = must(E.act(s, { do: "unchoose" }, noon(0))); assert.equal(s.active, null);
  s = play(s, 0); assert.ok(E.act(s, { do: "unchoose" }, noon(1)).error);
});
test("the level can change at any time, and counts from the next thing you start", () => {
  let s = play(start("m"), 0); s = must(E.act(s, { do: "level", level: "c" }, noon(0))); s = play(s, 1); assert.equal(s.log[1].lv, "m"); for (let d = 2; d < 5; d++) s = play(s, d); s = play(s, 5); assert.equal(s.log[5].lv, "c");
});
test("study is the default, blind is allowed, and the record says which", () => {
  let s = play(start(), 0); assert.equal(s.log[0].mode, "study"); s = play(s, 1, { mode: "blind" }); assert.equal(s.log[1].mode, "blind");
  s = must(E.act(s, { do: "study" }, noon(1))); s = play(s, 2, { mode: "blind" }); assert.equal(s.log[2].mode, "study", "reading it the evening before isn't blind");
});
test("one new challenge a day: the next opens at midnight, and it waits as long as it has to", () => {
  const s = play(start(), 0);
  assert.match(E.act(s, { do: "blind" }, noon(0)).error, /midnight/); assert.ok(!E.act(s, { do: "blind" }, noon(1)).error); assert.ok(!E.act(s, { do: "blind" }, noon(200)).error);
  assert.deepEqual(E.tidy(JSON.parse(JSON.stringify(s))).world, s.world);
  assert.equal(E.locked(s, noon(-1).today), true, "crossing time zones doesn't open a second one"); assert.equal(E.locked(s, noon(-30).today), false, "a clock that was wrong doesn't lock you out");
  let t = s; for (let d = 1; d < 5; d++) t = play(t, d); assert.ok(!E.act(t, { do: "choose", id: E.open(t)[0] }, noon(4)).error, "you can choose what's next the evening before");
});
test("two tries, then the answer; a right answer helps the valley and a wrong one doesn't", () => {
  let s = must(E.act(must(E.act(start("m"), { do: "choose", id: "bridge" }, noon(0))), { do: "blind" }, noon(0)));
  const t = E.testFor(s, s.now), [a, b] = wrong(t);
  let r = E.act(s, { do: "answer", value: a }, noon(0)); assert.equal(r.right, false); assert.ok(r.note); assert.equal(r.state.now.phase, "test");
  assert.ok(E.act(r.state, { do: "answer", value: a }, noon(0)).error, "not the same wrong one twice");
  r = E.act(r.state, { do: "answer", value: b }, noon(0)); assert.equal(r.state.now, null); assert.equal(r.method, t.method); assert.equal(E.askedIn(r.state, r.state.log[0]).method, t.method);
  assert.equal(play(start("m"), 0).world.people - r.state.world.people, 1);
});
test("trouble: an old lesson, no time to study, and never two in a row, first thing, or after days away", () => {
  let seen = 0, alone = 0;
  for (let k = 0; k < 12; k++) spring(k, { p: .75, level: E.LEVELS[k % 3], gap: k % 2 ? .3 : 0, each: (was, s, d) => {
    const e = s.log.at(-1), before = was.log.at(-1);
    if (e.kind !== "trouble") return; seen++;
    assert.ok(E.isBuilt(was, e.id), "only about what's been learned"); assert.equal(e.mode, "sudden"); assert.ok(was.log.length >= 5);
    const only = E.next(was, noon(d).today, true).kind === "quiet"; // nothing else can start until something's been tested
    if (!only) assert.equal(before.kind, "part"); else alone++;
    assert.ok(E.ideasFor(was, { kind: "trouble", id: e.id, which: 0 }).length === 0);
  } });
  assert.ok(seen > 100 && alone < seen * .15, `${alone} of ${seen}`);
});
test("and it's never given away the evening before", () => {
  let hidden = 0;
  for (let k = 20; k < 26; k++) spring(k, { each: (was, s, d) => { const tomorrow = E.next(s, noon(d).today, true), real = E.next(s, noon(d + 1).today); assert.notEqual(tomorrow?.kind, "trouble"); if (real?.kind === "trouble") { hidden++; assert.ok(!JSON.stringify(E.headline(s, tomorrow)).includes(E.headline(s, real).title)); assert.equal(E.current(s, noon(d).today).kind, tomorrow.kind); } } });
  assert.ok(hidden > 30);
});
test("what doesn't hold is broken until it's put right, with a chance to look it up", () => {
  let s = start("h"), d = 0; while (E.next(s, noon(d).today).kind !== "trouble") s = play(s, d++);
  const id = E.next(s, noon(d).today).id, slot = E.unit(id).slot; s = play(s, d++, { right: false });
  assert.equal(s.world.broken[slot], 1); assert.equal(E.status(s, id), "broken"); const ch = E.next(s, noon(d).today); assert.equal(ch.kind, "rebuild"); assert.ok(E.ideasFor(s, ch).length);
  const was = E.askedIn(s, s.log.at(-1)), asked = E.testFor(s, ch); assert.equal(asked.q, was.q); if (asked.kind === "number") assert.notEqual(asked.given, was.given, "the same question, with new numbers");
  s = play(s, d); assert.deepEqual(s.world.broken, {}); assert.ok(E.proven(s, id));
});
test("something has to be tested before you can build on it", () => {
  let s = start("m"); for (let d = 0; d < 5; d++) s = play(s, d); assert.equal(E.status(s, "bridge"), "built"); assert.ok(!E.open(s).includes("pulley"));
  let b = start("m"); for (let d = 0; d < 5; d++) b = play(b, d, { mode: "blind" }); assert.equal(E.status(b, "bridge"), "proven"); assert.ok(E.open(b).includes("pulley"));
});
test("the council can overrule you, says why, and never when you decide alone", () => {
  let over = 0;
  for (let k = 40; k < 70; k++) spring(k, { p: .6, each: (was, s) => { const e = s.log.at(-1); if (!e.want) return; over++; assert.notEqual(e.opt, e.want); assert.ok(was.world.built.hall && was.world.built.hall !== "steward"); const l = e.lines.find(x => x.from === "over"); assert.match(l.text, /turned it down: (water|there|people)/); assert.equal(s.world.built[E.unit(e.id).slot], e.opt); } });
  assert.ok(over >= 8, over + " times in 30 springs");
});
test("visits are kept as they were said, change nothing in the valley, and come back later", () => {
  let s = start("m", true), d = 0; while (!E.visitDue(s)) s = play(s, d++);
  const v = E.visitDue(s), at = noon(d - 1), w = same(s.world), n = s.log.length;
  assert.ok(E.act(s, { do: "visit", id: v.id, reply: 0, text: "no" }, at).error); s = must(E.act(s, { do: "visit", id: v.id, reply: 0, text: "I don't know either." }, at));
  assert.equal(E.visitDue(s), null); s = must(E.act(s, { do: "visit", id: v.id, reply: 2, text: "I changed my mind." }, at)); assert.equal(s.notes.length, 1); assert.equal(s.notes[0].reply, 2);
  assert.equal(same(s.world), w); assert.equal(s.log.length, n); assert.equal(E.revisitDue(s), null);
  while (!E.revisitDue(s)) s = play(s, d++); s = must(E.act(s, { do: "revisit", id: v.id, text: "The same." }, noon(d))); assert.equal(s.notes[0].later.text, "The same."); assert.equal(E.revisitDue(s), null);
  let off = start("m", false); for (let i = 0; i < 8; i++) off = play(off, i); assert.equal(E.visitDue(off), null);
});
test("a spring is 65 to 100 challenges, whoever plays it, and about a fifth of it is review", () => {
  for (const [name, p, lo, hi] of [["always right", 1, 65, 95], ["usually", .85, 65, 100], ["half the time", .5, 65, 100], ["never", 0, 75, 110]]) {
    let trouble = 0, total = 0;
    for (let k = 100; k < 112; k++) { const s = spring(k, { p, level: E.LEVELS[k % 3] }), c = s.log.length; assert.ok(E.over(s)); assert.ok(c >= lo && c <= hi, `${name}: ${c}`); trouble += s.log.filter(e => e.kind === "trouble").length; total += c; if (p === 1) assert.ok(s.log.every(e => e.after.slice(0, 4).every(n => n >= 1)), "nothing runs out for someone who's always right"); }
    assert.ok(trouble / total > .14 && trouble / total < .28, name + trouble / total);
  }
});
test("everything can be built, then again: new numbers, the old valley kept, saved and loaded exactly", () => {
  let s = spring(3, { all: true, each: (a, b) => { if (b.log.length % 10 === 0) assert.equal(same(E.tidy(JSON.parse(JSON.stringify(b)))), same(b)); } });
  assert.equal(E.builtTechs(s).length, 12); assert.ok(E.ended(s)); assert.ok(E.ending(s.world).title);
  const first = s.log.find(e => e.id === "bridge"), then = E.askedIn(s, first);
  s = must(E.act(s, { do: "again", level: "h" }, noon(300))); assert.equal(s.round, 1); assert.equal(s.past.length, 1); assert.deepEqual(s.world.built, {}); assert.equal(E.count(s), 0);
  s = play(s, 301, { choose: () => "bridge" }); const now = E.askedIn(s, s.log.at(-1)); assert.notEqual(now.given + now.answer, then.given + then.answer); assert.equal(same(E.tidy(JSON.parse(JSON.stringify(s)))), same(s));
});
test("every ending can happen, and knowing things does better than not", () => {
  const seen = {}, score = {};
  for (const p of [.05, .35, .6, .95]) for (let k = 0; k < 14; k++) { const s = spring(k + 200, { p }), t = E.ending(s.world).title; seen[t] = (seen[t] || 0) + 1; score[p] = (score[p] || 0) + E.METERS.reduce((a, m) => a + s.world[m], 0); }
  assert.equal(Object.keys(seen).length, 3, JSON.stringify(seen)); assert.ok(score[.95] > score[.6] && score[.6] > score[.05] * 1.3, JSON.stringify(score));
});

console.log("Around it");
test("the filter: quiet until the challenge is done, strict while studying, off after, and it does as it's told", () => {
  const at = noon(0), mode = (x, a = at) => E.filterFor(x, a).mode, set = (x, v) => must(E.act(x, { do: "filter", value: v }, at));
  assert.equal(mode(E.fresh("a")), "off", "nothing's hidden before you've begun");
  const s = must(E.act(start(), { do: "choose", id: "bridge" }, at)); assert.equal(mode(start()), "quiet"); assert.equal(mode(s), "quiet");
  const up = must(E.act(s, { do: "study" }, at)); assert.equal(mode(up), "strict"); assert.equal(mode(up, noon(1)), "quiet", "a session ends with its day"); assert.equal(mode(must(E.act(up, { do: "back" }, at))), "quiet"); assert.equal(mode(must(E.act(up, { do: "blind" }, at))), "quiet");
  const st = must(E.act(s, { do: "session", topic: 0 }, at)); assert.equal(mode(st), "strict"); assert.equal(E.youtube(st, at).study.topics.length, 1);
  assert.equal(same(E.tidy(JSON.parse(JSON.stringify(up)))), same(up));
  const done = play(s, 0); assert.equal(mode(done), "off"); assert.equal(mode(done, noon(1)), "quiet"); assert.equal(mode(must(E.act(done, { do: "study" }, at))), "off", "the evening before, YouTube stays as it is until a topic is followed"); assert.equal(mode(must(E.act(done, { do: "session", topic: 0 }, at))), "strict");
  assert.equal(mode(set(done, "always")), "quiet"); assert.equal(mode(set(s, "study")), "off"); assert.equal(mode(set(st, "study")), "strict"); assert.equal(mode(set(st, "off")), "off");
  const p = must(E.act(s, { do: "pause", minutes: 15 }, at)); assert.equal(mode(p), "off"); assert.equal(mode(p, { ...at, now: at.now + 16 * 6e4 }), "quiet");
  const all = must(E.act(s, { do: "pause", minutes: "today" }, at)); assert.equal(mode(all, { ...at, now: at.now + 11 * 36e5 }), "off"); assert.equal(mode(all, noon(1)), "quiet");
});
test("everyday distractions almost never count as on topic", () => {
  const ideas = U.flatMap(u => u.parts.flatMap((_, i) => E.LEVELS.map(l => E.ideaAt(u.id + "." + i, l)).filter(Boolean))), noise = ["Funny Cats Compilation", "I Beat the Hardest Level in Minecraft", "Celebrity gossip roundup", "My morning routine 2026", "Unboxing the new phone", "Football highlights: City 3-2 United", "He said WHAT?? Drama channel", "Lo-fi beats to relax to"];
  let hits = 0; for (const t of ideas) for (const x of noise) if (E.onTopic(x, [t])) hits++;
  assert.ok(ideas.length > 100 && hits <= ideas.length * noise.length * .02, `${hits} of ${ideas.length * noise.length} let through`);
});
test("the valley moves unless it's asked to keep still, and that's remembered", () => {
  const s = start(), on = must(E.act(s, { do: "still", value: true }, noon(0))); assert.equal(s.settings.still, false); assert.equal(E.youtube(on, noon(0)).still, true); assert.equal(E.decode(E.encode(on)).settings.still, true); assert.equal(E.tidy({ v: 2, log: [], settings: { still: "yes" } }).settings.still, false);
});
test("a valley code goes there and back, and rubbish is refused or cleaned", () => {
  let s = start(); for (let d = 0; d < 5; d++) s = play(s, d); s.log[4].why = "Čeština, 日本語, “quotes” 🙂";
  const got = E.decode(E.encode(s)); assert.equal(same(got.log), same(s.log)); assert.equal(same(got.world), same(s.world));
  for (const x of ["", "AIM2.", "AIM2.!!!", "AIM2.e30", "hello", null]) assert.equal(E.decode(x), null);
  const bad = E.tidy({ v: 2, begun: true, log: [{ id: "nope", r: 0 }, 5, null, { ...s.log[4], part: 4 }], world: { water: 99, built: { bridge: "gold", well: "closed" }, broken: { bridge: 1 } }, active: "levee", now: { id: "bridge", kind: "part", part: 3, phase: "decide" }, settings: { filter: "x" }, past: 7, due: [{ id: "bridge", at: 1 }], notes: [{ id: "x" }], allowed: ["<script>"] });
  assert.equal(bad.log.length, 0); assert.equal(bad.world.water, E.START.water); assert.deepEqual(bad.world.built, { well: "closed" }); assert.deepEqual(bad.world.broken, {}); assert.equal(bad.now, null); assert.equal(bad.active, null); assert.deepEqual(bad.due, []); assert.equal(bad.settings.filter, "until"); assert.deepEqual(bad.allowed, []);
  assert.equal(E.act(s, { do: "load", code: "junk" }, noon(0)).state, s);
});
test("when two valleys meet, the one further along is kept", () => {
  const a = play(start(), 0), b = play(play(start("h", false, "b"), 0), 1);
  assert.equal(E.further(a, b), b); assert.equal(E.further(b, a), b); assert.equal(E.further(null, a), a); assert.equal(E.further(E.fresh("z"), a), a);
});
await test("the store does one thing at a time", async () => {
  let kept = null; const at = noon(0), ask = makeAimStore({ read: async () => { await new Promise(r => setTimeout(r, 2)); return kept; }, write: async v => { await new Promise(r => setTimeout(r, 2)); kept = v; }, clock: () => at.now });
  await Promise.all([ask({ do: "begin", level: "h", visits: true }), ask({ do: "still", value: true }), ask({ do: "choose", id: "spring" }), ask({ do: "study" })]); assert.equal(kept.settings.still, true); assert.equal(kept.now.id, "spring"); assert.equal(kept.now.phase, "study");
});
console.log(process.exitCode ? "\nSome failed." : `\nAll ${n} passed.`);
