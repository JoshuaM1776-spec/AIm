// Aim Daily: the rules. Pure functions, no DOM and no storage, so the extension's background, the app
// (in the extension and on the website) and the tests all run the same ones.
//
// A season is a tree of units (kit.js says how they're written). You pick a technology, work through its five parts,
// one challenge a day, and build it. What you've built is tested later, without warning, by a disaster: an old lesson
// with new numbers. Two council questions come up along the way, and a last chapter once most of the season is built.
// Everything is counted in challenges played, never in days, so nothing happens while you're away.
//
// The state (one object, saved whole):
//   { v, seed, begun, level, visits (wanted?), round (0 = the first time through),
//     world: { water, food, power, people, coins (null until there's a tax), built: { slot: option }, broken: { slot: 1 } },
//     active (the unit being worked on), levels: { unit: level it was learned at }, due: [{ id, at }] (disasters, by count),
//     rebuild (a unit to put right first), last (local date of the last challenge, or null),
//     now (the challenge being played, or null), ahead ("unit.part" studied the evening before),
//     log[], past[], notes[] (visits), session (studying: { date, key, topic }), allowed[], settings: { filter, still },
//     pausedUntil, updated }
// A log entry: { r (round), kind: "part" | "trouble" | "rebuild", id, part, lv, q, date, mode: "study" | "blind" | "sudden",
//   right, tries, opt?, want? (what you chose, if the council overruled it), why?, before, after, lines[] }
self.AimEngine = (() => {
  const METERS = ["water", "food", "power", "people"], ALL = [...METERS, "coins"];
  const METER_NAMES = { water: "Water", food: "Food", power: "Power", people: "People", coins: "Coins" };
  const LEVELS = ["m", "h", "c"], LEVEL_KEYS = { m: "middle", h: "high", c: "college" };
  const FILTERS = ["until", "always", "study", "off"];
  const START = { water: 4, food: 4, power: 3, people: 5 };
  const WEEK = 7, OPENS = 9, REVISIT = 30, VISIT_AT = [6, 20, 34, 48, 62, 76];
  // Every seven challenges, what a village uses up, and what the tax brings in.
  const USES = ["Another week of breakfasts, baths and lamp oil.", "A week goes by, and everyone in it eats.", "The woodpile's lower, and so is the flour.", "A week of ordinary wear: buckets, boots, tempers."];
  const INCOME = { flat: { coins: 3, people: -1 }, share: { coins: 2 }, ask: { coins: 1 }, land: { coins: 3, food: -1 }, steps: { coins: 2 } };
  // Who has a say won't spend what the village is short of. Below these, a meter counts as short.
  const SHORT = { council: 8, terms: 8, meeting: 9, emergency: 9 };

  const units = () => self.AimUnits, unit = id => units().find(u => u.id === id) || null;
  const techs = () => self.AimYear.seasons[0].tech.map(([id, name, branch, needs, disaster, m, h, c]) => ({ id, name, branch, needs, disaster, m, h, c }));
  const tech = id => techs().find(t => t.id === id) || null;
  const nameOf = id => tech(id)?.name || { govern: "Who decides?", tax: "How do we pay for things?", finale: "The river takes the road" }[id];
  const clamp = n => Math.max(0, Math.min(10, n));

  // ---------------- dates: the browser's own calendar, as YYYY-MM-DD ----------------
  const dateOf = ms => { const d = new Date(ms), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const daysBetween = (a, b) => Math.round((Date.parse(b + "T00:00Z") - Date.parse(a + "T00:00Z")) / 864e5);
  // One new challenge a day, from midnight. A `last` well in the future means the clock was wrong then.
  const locked = (s, today) => !!s.last && (s.last === today || (s.last > today && daysBetween(today, s.last) <= 2));

  // ---------------- chance that repeats ----------------
  function rng(text) {
    let h = 2166136261;
    for (const c of text) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
    return () => { h += 0x6D2B79F5; let t = Math.imul(h ^ (h >>> 15), 1 | h); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  }
  function shuffled(list, r) {
    const a = [...list];
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  // ---------------- the state, and what can be read from it ----------------
  const fresh = seed => ({ v: 2, seed: String(seed), begun: false, level: "h", visits: false, round: 0, world: { ...START, coins: null, built: {}, broken: {} },
    active: null, levels: {}, due: [], rebuild: null, last: null, now: null, ahead: null, log: [], past: [], notes: [],
    session: null, allowed: [], settings: { filter: "until", still: false }, pausedUntil: 0, updated: 0 });
  const played = s => s.log.filter(e => e.r === s.round);
  const count = s => played(s).length;
  const of = (s, id) => played(s).filter(e => e.id === id);
  const partsDone = (s, id) => of(s, id).filter(e => e.kind === "part").length;
  const isBuilt = (s, id) => partsDone(s, id) >= unit(id).parts.length;
  // Proven: you've shown you can still do it. By going in blind and being right first time on the day it was built,
  // by getting it right in a disaster, or by putting it right afterward. (After two repairs, everyone's satisfied.)
  const proven = (s, id) => isBuilt(s, id) && (of(s, id).some(e => e.kind !== "part" ? e.right : e.part === unit(id).parts.length - 1 && e.mode === "blind" && e.right && e.tries === 1) || of(s, id).filter(e => e.kind === "rebuild").length >= 2);
  const builtTechs = s => techs().filter(t => isBuilt(s, t.id));
  // What the village could work on next.
  const open = s => {
    const list = techs().filter(t => !isBuilt(s, t.id) && t.needs.every(n => proven(s, n))).map(t => t.id);
    if (builtTechs(s).length >= OPENS && !isBuilt(s, "finale")) list.push("finale");
    return list;
  };
  const over = s => isBuilt(s, "finale"); // the season's last chapter is finished (there may be things left to build)
  const ended = s => over(s) && builtTechs(s).length === techs().length;
  const status = (s, id) => (s.world.broken[unit(id).slot] ? "broken" : proven(s, id) ? "proven" : isBuilt(s, id) ? "built" : s.active === id ? "active" : open(s).includes(id) ? "open" : "closed");

  // ---------------- what comes next ----------------
  // { kind: "part" | "trouble" | "rebuild", id, part? | which? }, or { kind: "choose" }, or null: not begun, or all done.
  // `calm`: leave out disasters. It's what may be said the evening before, so nothing gives one away.
  function next(s, today, calm = false) {
    if (!s.begun) return null;
    if (s.rebuild) return { kind: "rebuild", id: s.rebuild };
    const n = count(s), mine = played(s), since = n - 1 - mine.findLastIndex(e => e.kind !== "part");
    const away = s.last && today && daysBetween(s.last, today) >= 4; // back after some days off: an ordinary day first
    if (!calm && !away && mine.at(-1)?.kind === "part" && (since >= 3 || since === n)) {
      const late = s.due.filter(d => d.at <= n).sort((a, b) => misses(s, b.id) - misses(s, a.id) || a.at - b.at)[0];
      if (late) return trouble(s, late.id);
    }
    if (s.active) return { kind: "part", id: s.active, part: partsDone(s, s.active) };
    if (!over(s)) {
      const b = builtTechs(s).length;
      if (b >= 2 && !isBuilt(s, "govern")) return { kind: "part", id: "govern", part: partsDone(s, "govern") };
      if (b >= 5 && isBuilt(s, "bridge") && !isBuilt(s, "tax")) return { kind: "part", id: "tax", part: partsDone(s, "tax") };
    }
    if (open(s).length) return { kind: "choose" };
    if (ended(s)) return null;
    // Nothing's open, because something built hasn't been put to the test yet. So it is.
    const stuck = techs().find(t => isBuilt(s, t.id) && !proven(s, t.id) && techs().some(x => x.needs.includes(t.id) && !isBuilt(s, x.id)));
    return calm ? { kind: "quiet" } : stuck ? trouble(s, stuck.id) : null;
  }
  const misses = (s, id) => of(s, id).filter(e => e.kind === "trouble" && !e.right).length;
  const trouble = (s, id) => ({ kind: "trouble", id, which: s.log.filter(e => e.id === id && e.kind === "trouble").length % unit(id).trouble.length });
  // Today's: the one being played, or whatever comes next.
  const current = (s, today) => (s.now ? { kind: s.now.kind, id: s.now.id, part: s.now.part, which: s.now.which } : next(s, today, locked(s, today)));

  const levelOf = (s, id) => s.levels[id] || s.level;
  // A question, wherever it lives: "bridge.2" is a part's, "bridge.t0" a disaster's own.
  function questionAt(key, lv) {
    const [id, p] = key.split("."), u = unit(id), x = p[0] === "t" ? u.trouble[+p.slice(1)][lv] : u.parts[+p][lv];
    return Array.isArray(x) ? x[1] : x;
  }
  const ideaAt = (key, lv) => { const [id, p] = key.split("."), x = unit(id)?.parts[+p]?.[lv]; return Array.isArray(x) ? { key, ...x[0] } : null; };
  // What there is to study for a challenge: its own idea, or the ideas it puts to work.
  function ideasFor(s, ch) {
    if (!ch || !unit(ch.id) || ch.kind === "trouble") return [];
    const lv = levelOf(s, ch.id), u = unit(ch.id), own = ch.kind === "part" && ideaAt(ch.id + "." + ch.part, lv);
    if (own) return [own];
    const uses = ch.kind === "part" && u.parts[ch.part].uses?.[lv];
    return (uses || u.parts.map((_, i) => ch.id + "." + i)).map(k => ideaAt(k, lv)).filter(Boolean);
  }
  const keyFor = (s, ch) => {
    if (ch.q) return ch.q;
    if (ch.kind === "part") return ch.id + "." + ch.part;
    if (ch.kind === "rebuild") return s.log.findLast(e => e.id === ch.id && e.kind === "trouble")?.q || ch.id + ".t0";
    const t = unit(ch.id).trouble[ch.which];
    return ch.id + (t.use != null ? "." + t.use : ".t" + ch.which);
  };
  // The question for a challenge, with a set of numbers you haven't just had.
  function testFor(s, ch) {
    const key = keyFor(s, ch), lv = ch.lv || levelOf(s, ch.id), times = s.log.filter(e => e.q === key && e.lv === lv).length;
    return ask(questionAt(key, lv), Math.floor(rng(`${s.seed}/${key}`)() * 997) + times, rng(`${s.seed}/${key}/${times}`));
  }
  // The same question again, exactly as it was asked on the day: for looking back.
  const askedIn = (s, e) => testFor({ ...s, log: s.log.slice(0, s.log.indexOf(e)) }, { kind: "again", id: e.id, q: e.q, lv: e.lv });
  const sets = v => Object.entries(v || {}).reduce((all, [k, list]) => all.flatMap(o => list.map(x => ({ ...o, [k]: x }))), [{}]);
  function ask(q, i = 0, r = rng("ask" + i)) {
    const all = sets(q.v), gcd = (a, b) => (b ? gcd(b, a % b) : a);
    let step = Math.max(1, Math.round(all.length * .38)); while (gcd(step, all.length) > 1) step++;
    const p = all[(i * step) % all.length], F = AimKit.F, say = x => (typeof x === "function" ? x(p, F) : x);
    const t = { kind: q.kind, q: say(q.q), given: say(q.given) || "" };
    if (q.kind === "pick") return { ...t, options: q.options, method: q.why, show: shuffled(q.options.map((_, j) => j), r) };
    if (q.kind === "order") { do t.show = shuffled(q.items.map((_, j) => j), r); while (t.show.every((x, j) => x === j)); return { ...t, items: q.items, method: q.why }; }
    const answer = q.f(p);
    return { ...t, ...q.dial, unit: q.unit, answer, tol: q.kind === "dial" ? q.dial.tol : q.tol ?? .02, method: q.why(p, F(answer), F).replace(/(?<![\d.,])\d{4,}(?!\d)/g, x => Number(x).toLocaleString("en-US")) };
  }

  // "34,560 liters", "1.6 km", "1,6" all read as a person means them.
  function readNumber(x) {
    const m = String(x ?? "").replace(/[\s\u00a0\u2009]/g, "").replace(/\u2212/g, "-").match(/^[+-]?[\d.,]+/);
    if (!m) return NaN;
    let t = m[0];
    if (/^[+-]?\d{1,3}(,\d{3})+(\.\d+)?$/.test(t)) t = t.replace(/,/g, "");
    else if (/^[+-]?\d*,\d+$/.test(t)) t = t.replace(",", ".");
    return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
  }
  function judge(t, value) {
    if (t.kind === "pick") { const o = t.options[value]; return o ? { right: !!o.ok, note: o.note || "" } : { error: "Pick one." }; }
    if (t.kind === "order") {
      if (!Array.isArray(value) || value.length !== t.items.length || new Set(value).size !== value.length) return { error: "Put every step in order." };
      const ok = value.filter((x, i) => x === i).length;
      return { right: ok === value.length, note: ok ? `${ok} of ${value.length} are in the right place.` : "None of them is in the right place yet." };
    }
    const v = readNumber(value);
    if (!Number.isFinite(v)) return { error: "Enter a number." };
    const off = Math.abs(v - t.answer), room = t.kind === "dial" ? t.tol : Math.abs(t.answer) * t.tol + 1e-9;
    if (off <= room) return { right: true };
    if (t.kind === "dial") return { right: false, note: v > t.answer ? "A little lower than that." : "A little higher than that." };
    const times = v > 0 && t.answer > 0 ? Math.max(v / t.answer, t.answer / v) : Infinity;
    return { right: false, note: times > 5 ? "That's a long way off. Check each step, and the units." : v > t.answer ? "Too high. Check each step." : "Too low. Check each step." };
  }

  // ---------------- choosing what to build, and who has a say ----------------
  const optionsFor = (s, id) => { const u = unit(id), lv = levelOf(s, id); return (u.parts.at(-1).choose?.options || []).filter(o => !o.lv || o.lv.includes(lv)); };
  // Would the council, or the meeting, turn this down? The meter it would run short, or null.
  const unpopular = (s, o) => { const at = SHORT[s.world.built.hall] || 0; return METERS.filter(k => (o.effects[k] || 0) < 0 && s.world[k] < at).sort((a, b) => s.world[a] - s.world[b])[0] || null; };
  const gain = o => METERS.reduce((n, k) => n + (o.effects[k] || 0), 0);
  const insteadOf = (s, id, o) => optionsFor(s, id).filter(x => x !== o && !unpopular(s, x)).sort((a, b) => gain(b) - gain(a))[0] || null;

  // ---------------- actions ----------------
  // act(state, message, { today, now }) returns { state, error?, ... }. The state passed in isn't changed.
  function act(was, m, { today, now }) {
    const s = structuredClone(was), lock = locked(was, today);
    const done = (extra = {}) => { s.updated = now; return { state: s, ...extra }; };
    const fail = error => ({ state: was, error });
    const words = (x, n) => String(x || "").replace(/\s+/g, " ").trim().slice(0, n);
    const LOCKED = "The next challenge opens at midnight.", NOTHING = "There's nothing to do here yet.";
    // Today's challenge, opened. (Only on the day: the evening before, studying is remembered in `ahead`.)
    const begin = () => {
      if (s.now) return s.now;
      const ch = next(s, today);
      if (!ch || !ch.id) return null;
      const key = ch.id + "." + ch.part;
      s.now = { ...ch, phase: "brief", mode: null, seen: ch.kind === "part" && s.ahead === key, tried: [], test: null };
      s.ahead = null;
      return s.now;
    };
    const key = ch => ch.id + "." + (ch.kind === "part" ? ch.part : "r");
    const study = () => { // turns the study page on, today or the evening before; null if there's nothing to study
      const ch = lock ? next(s, today, true) : begin();
      if (!ch?.id || !ideasFor(s, ch).length) return null;
      if (lock) s.ahead = key(ch); else { if (s.now.phase === "brief") s.now.phase = "study"; s.now.seen = true; }
      return ch;
    };
    // Finish a challenge and write it down.
    const finish = (extra = {}, over = "") => {
      const w = s.now, u = unit(w.id), before = ALL.map(k => s.world[k]), lv = levelOf(s, w.id), out = [];
      const add = (from, text, effects = {}) => {
        const real = {};
        for (const k of ALL) if (effects[k] && s.world[k] != null) { const v = clamp(s.world[k] + effects[k]); if (v !== s.world[k]) real[k] = v - s.world[k]; s.world[k] = v; }
        if (text || Object.keys(real).length) out.push({ from, text, effects: real });
      };
      const right = w.test.right, meter = u.meter === "coins" && s.world.coins == null ? "people" : u.meter, q = keyFor(s, w);
      const e = { r: s.round, kind: w.kind, id: w.id, part: w.kind === "part" ? w.part : w.kind === "trouble" ? w.which : 0, lv, q, date: today, mode: w.kind === "trouble" ? "sudden" : w.mode || "study", right, tries: w.test.tries, ...extra, before, after: null, lines: out };
      const n = count(s) + 1;
      if (w.kind === "part") {
        // Once a thing is going well, the spare hands go wherever they're needed most.
        const thin = METERS.reduce((a, k) => (s.world[k] < s.world[a] ? k : a), meter === "coins" ? "water" : meter);
        if (right) s.world[meter] >= 8 && s.world[thin] < 8 ? add("test", `${METER_NAMES[meter]} ${meter === "coins" || meter === "people" ? "are" : "is"} in good shape, so the spare hands went to ${{ water: "the water", food: "the food", power: "the heavy work", people: "looking in on people" }[thin]} instead.`, { [thin]: 1 }) : add("test", "", { [meter]: 1 });
        const o = extra.opt && optionsFor(s, w.id).find(x => x.id === extra.opt);
        if (o) {
          if (extra.want) add("over", over);
          if (w.id === "tax") s.world.coins = 2;
          else if (s.world.coins != null && u.kind === "tech") s.world.coins >= 2 ? add("cost", "It cost two coins from the box.", { coins: -2 }) : add("cost", "The box is nearly empty, so it's built on promises, and people remember promises.", { coins: -2, people: -1 });
          add("choice", o.outcome, o.effects);
          s.world.built[u.slot] = o.id;
        }
      } else if (w.kind === "trouble") {
        const t = u.trouble[w.which];
        if (right) add("hold", t.hold, { [meter]: 1 });
        else {
          add("fall", t.fall, { [meter]: -2 });
          if (s.world.built.hall === "steward") add("blame", "You decide things here, so it's you they look at.", { people: -1 });
          s.world.broken[u.slot] = 1; s.rebuild = w.id;
        }
      } else {
        delete s.world.broken[u.slot]; s.rebuild = null;
        if (s.world.coins != null) add("cost", s.world.coins ? "The repairs cost a coin." : "There's nothing in the box for repairs, so people do them for nothing, again.", s.world.coins ? { coins: -1 } : { people: -1 });
        add("mend", right ? "By evening it's standing again, and this time you could say why." : "It's patched, and it'll do for now. Everyone has a feeling they'll be back.", right ? { [meter]: 1 } : {});
      }
      s.log.push(e);
      if (w.kind === "part" && w.part === u.parts.length - 1) {
        s.active = null;
        if (u.trouble) s.due.push({ id: w.id, at: n + (e.mode === "blind" && right ? 6 : 3) + Math.floor(rng(`${s.seed}/${s.round}/${w.id}`)() * 3) });
      }
      if (w.kind === "trouble") {
        s.due = s.due.filter(d => d.id !== w.id);
        const held = of(s, w.id).filter(x => x.kind === "trouble" && x.right).length;
        if (right && u.kind === "tech" && held < 3) s.due.push({ id: w.id, at: n + (held === 1 ? 10 : 24) });
      }
      if (w.kind === "rebuild") s.due.push({ id: w.id, at: n + 5 });
      if (n % WEEK === 0) {
        add("week", USES[(n / WEEK - 1) % USES.length], Object.fromEntries(METERS.map(k => [k, s.world[k] > 2 ? -1 : 0]))); // never the last of anything
        const tax = INCOME[s.world.built.chest];
        if (tax) add("tax", { flat: "The same twelve coins came in from everyone, and not everyone could spare them.", share: "A tenth of the week's work came in on carts.", ask: "The box by the door had something in it.", land: "The land tax came in, all of it, on the day.", steps: "Everyone paid their share, and a few of them said so." }[s.world.built.chest], tax);
      }
      e.after = ALL.map(k => s.world[k]);
      s.last = today; s.now = null; s.session = null; s.allowed = [];
    };
    switch (m.do) {
      case "begin": {
        if (!LEVELS.includes(m.level)) return fail("Pick a level.");
        s.begun = true; s.level = m.level; s.visits = m.visits === true;
        return done();
      }
      case "level": if (!LEVELS.includes(m.level)) return fail("Pick a level."); s.level = m.level; return done();
      case "visits": s.visits = m.on === true; return done();
      case "choose": { // what to work on next: any time nothing else is being worked on, the evening before included
        if (s.now || next(s, today, lock)?.kind !== "choose") return fail("There's something else to finish first.");
        if (!open(s).includes(m.id)) return fail("That isn't open yet.");
        s.active = m.id; s.levels[m.id] = s.level; s.ahead = null;
        return done();
      }
      case "unchoose": { // nothing's been done on it yet, so it can still be changed
        if (!s.active || partsDone(s, s.active) || (s.now && (s.now.id !== s.active || s.now.tried.length))) return fail("It's already begun.");
        delete s.levels[s.active]; s.active = null; s.now = null; s.ahead = null; s.session = null;
        return done();
      }
      case "study": { // read up first (also the evening before)
        const ch = study();
        if (!ch) return fail(NOTHING);
        if (!lock && s.session?.date !== today) s.session = { date: today, key: key(ch), topic: null }; // YouTube keeps to this
        return done();
      }
      case "blind":
      case "ready": {
        if (lock) return fail(LOCKED);
        if (!begin()) return fail(NOTHING);
        const w = s.now;
        if (w.phase === "brief" || w.phase === "study") { w.mode = m.do === "blind" && !w.seen ? "blind" : "study"; w.phase = "test"; }
        if (m.do === "blind") s.session = null;
        return done();
      }
      case "back": if (s.now?.phase === "study") { s.now.phase = "brief"; s.session = null; } if (lock) s.session = null; return done();
      case "answer": {
        const w = s.now;
        if (!w || w.phase !== "test") return fail("That's already answered.");
        if (lock) return fail(LOCKED);
        const t = testFor(s, w), r = judge(t, m.value);
        if (r.error) return fail(r.error);
        if (!r.right && t.kind === "pick" && w.tried.includes(m.value)) return fail("You've tried that one.");
        w.tried.push(m.value);
        if (r.right || w.tried.length >= 2) {
          w.test = { right: r.right, tries: w.tried.length };
          if (w.kind === "part" && unit(w.id).parts[w.part].choose) w.phase = "decide";
          else { finish(); return done({ right: r.right, note: "", method: t.method }); }
        }
        return done({ right: r.right, note: r.right ? "" : r.note });
      }
      case "decide": {
        const w = s.now;
        if (!w || w.phase !== "decide") return fail("Answer the question first.");
        if (lock) return fail(LOCKED);
        const o = optionsFor(s, w.id).find(x => x.id === m.option);
        if (!o) return fail("Pick one.");
        const other = w.id !== "govern" && unpopular(s, o) ? insteadOf(s, w.id, o) : null;
        finish({ opt: (other || o).id, ...(other ? { want: o.id } : {}), why: words(m.why, 280) }, other ? overText(s, w.id, o, other) : "");
        return done();
      }
      case "again": { // begin the season again, keeping the valley as it stands
        if (!over(s)) return fail("Spring isn't over yet.");
        if (m.level && !LEVELS.includes(m.level)) return fail("Pick a level.");
        s.past.push({ r: s.round, on: s.last, world: s.world, level: s.level });
        Object.assign(s, { round: s.round + 1, level: m.level || s.level, world: { ...START, coins: null, built: {}, broken: {} }, active: null, levels: {}, due: [], rebuild: null, now: null, ahead: null, session: null });
        return done();
      }
      case "visit": { // what you said, and what you think. It's kept, and that's all: nothing reads it but you.
        const v = visitDue(s);
        if (!v && !s.notes.some(x => x.id === m.id && x.at === count(s) + s.round * 1000)) return fail("Nobody's waiting to talk.");
        const text = words(m.text, 1200), had = s.notes.find(x => x.id === m.id);
        if (!had && v.id !== m.id) return fail("Nobody's waiting to talk.");
        if (!self.AimVisits.find(x => x.id === m.id).replies[m.reply]) return fail("Pick one.");
        if (text.split(" ").length < 3) return fail("Write a few words first. Nobody will mark them.");
        const note = { id: m.id, at: count(s) + s.round * 1000, date: today, reply: m.reply, text, later: null };
        had ? Object.assign(had, note) : s.notes.push(note);
        return done();
      }
      case "revisit": {
        const x = revisitDue(s);
        if (!x || x.id !== m.id) return fail("Nobody's waiting to talk.");
        x.later = { date: today, text: words(m.text, 1200) };
        return done();
      }
      case "session": { // studying on YouTube: keep it to this topic
        const ch = study();
        if (!ch) return fail(NOTHING);
        s.session = { date: today, key: key(ch), topic: Math.max(0, Math.min(ideasFor(s, ch).length - 1, Number(m.topic) || 0)) };
        s.pausedUntil = 0;
        return done();
      }
      case "session-end": s.session = null; s.allowed = []; return done();
      case "allow": if (/^[\w-]{6,20}$/.test(m.video || "") && !s.allowed.includes(m.video)) s.allowed = [...s.allowed, m.video].slice(-50); return done();
      case "filter": if (!FILTERS.includes(m.value)) return fail("No such setting."); s.settings.filter = m.value; s.pausedUntil = 0; return done();
      case "still": s.settings.still = m.value === true; return done();
      case "pause": { // minutes, or "today"
        if (m.minutes === "today") { const d = new Date(now); d.setHours(24, 0, 0, 0); s.pausedUntil = d.getTime(); }
        else s.pausedUntil = now + Math.max(1, Math.min(240, Number(m.minutes) || 15)) * 6e4;
        return done();
      }
      case "resume": s.pausedUntil = 0; return done();
      case "load": { const got = m.code != null ? decode(m.code) : tidy(m.state); return got ? { state: { ...got, updated: now } } : fail("That isn't a valley code."); }
      case "erase": return { state: { ...fresh(m.seed || String(now)), updated: now } };
    }
    return fail("Unknown action.");
  }
  const REASON = { water: "water's too short to spend any", food: "there isn't the food to spare", power: "there aren't the hands to spare", people: "people have had enough asked of them lately" };
  function overText(s, id, w, got) {
    const who = s.world.built.hall === "meeting" || s.world.built.hall === "emergency" ? "the meeting" : "the council";
    return `You said “${w.label.toLowerCase()}”. It went to a vote, and ${who} turned it down: ${REASON[unpopular(s, w)]}. They chose “${got.label.toLowerCase()}” instead.`;
  }

  // ---------------- visits ----------------
  const visitDue = s => { if (!s.visits || !s.begun) return null; const done = s.notes.filter(x => self.AimVisits.some(v => v.id === x.id)).length, at = VISIT_AT[done]; return at != null && count(s) + (s.round ? 1000 : 0) >= at ? self.AimVisits.find(v => !s.notes.some(x => x.id === v.id)) || null : null; };
  const revisitDue = s => (s.visits && s.notes.find(x => !x.later && count(s) + s.round * 1000 - x.at >= REVISIT)) || null;

  // ---------------- the YouTube filter ----------------
  // off: YouTube as it is. quiet: no feeds, Shorts or recommendations. strict: also asks about videos off the topic.
  function sessionIdeas(s) {
    if (!s.session) return [];
    const [id, p] = s.session.key.split(".");
    return unit(id) ? ideasFor(s, p === "r" ? { kind: "rebuild", id } : { kind: "part", id, part: +p }) : [];
  }
  function filterFor(s, { today, now }) {
    if (s.pausedUntil > now) return { mode: "off", paused: s.pausedUntil };
    const studying = s.session?.date === today && sessionIdeas(s).length > 0;
    const waiting = s.begun && !!next(s, today) && !locked(s, today);
    const f = s.settings.filter;
    if (f === "off") return { mode: "off" };
    if (studying) return { mode: "strict" };
    return { mode: f === "always" || (f === "until" && waiting) ? "quiet" : "off" };
  }

  const STOP = new Set("about after against also and are around because before being between both cause does down each easy explained explain first for from full good great have home into just like make makes making more most much only other over people simple some start than that their them then there these they this through time under used very what when where which while who why will with without work works would your how the has its can you isn not vs learn best video basics guide example examples second fast old natural worked formula calculation calculate step".split(" "));
  const stem = w => { w = w.replace(/'s?$/, ""); for (const e of ["ations", "ation", "ings", "ing", "ies", "ers", "er", "ed", "es", "s", "y", "e"]) if (w.endsWith(e) && w.length - e.length >= 4) return w.slice(0, -e.length); return w; };
  const words = text => (String(text).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").match(/[a-z][a-z']+/g) || []).filter(w => w.length > 2 && !STOP.has(w)).map(stem);
  // What a study page is about, in single words.
  const ideaWords = ideas => new Set(words(ideas.flatMap(t => [t.name, t.search, t.read[0], t.q]).join(" ")));
  const onTopic = (title, ideas) => { const w = ideaWords(ideas); return words(title).some(x => w.has(x)); };

  // A challenge in a few words: for the popup, YouTube's pages and the top of the app.
  function headline(s, ch) {
    if (!ch) return null;
    if (ch.kind === "choose") return { title: "What should we work on next?", teaser: "The village is ready for something new, and it's your pick.", slot: null, topics: [] };
    if (ch.kind === "quiet") return { title: "A quiet day, by the look of it", teaser: "Nothing new is ready to start yet.", slot: null, topics: [] };
    const u = unit(ch.id), topics = ideasFor(s, ch).map(t => t.name);
    if (ch.kind === "trouble") return { title: u.trouble[ch.which].title, teaser: "Something's gone wrong, and there's no time to study. You've done this before.", slot: u.slot, topics: [] };
    if (ch.kind === "rebuild") return { title: "Putting it right", teaser: `Time to see to ${{ govern: "how things get decided", tax: "the money box" }[u.id] || "the " + nameOf(u.id).toLowerCase()}, with a chance to look things up first.`, slot: u.slot, topics };
    return { title: u.parts[ch.part].title, teaser: ch.part ? u.parts[ch.part].scene[0] : u.pitch, slot: u.slot, topics, of: nameOf(u.id) };
  }

  // Somebody studying one part of the bridge can watch something about the rest of it.
  const around = s => { const u = unit(s.session.key.split(".")[0]), lv = levelOf(s, u.id); return [...sessionIdeas(s), ...u.parts.map((_, i) => ideaAt(u.id + "." + i, lv)).filter(Boolean)]; };

  // Everything YouTube's pages need to know, and nothing else.
  function youtube(s, at) {
    const f = filterFor(s, at), lock = locked(s, at.today), ch = lock ? null : current(s, at.today), h = headline(s, ch);
    const ideas = f.mode === "strict" ? sessionIdeas(s) : [];
    return { ...f, day: h ? { n: count(s) + 1, title: h.title, teaser: h.teaser, slot: h.slot, topics: h.topics, kind: ch.kind, started: !!s.now && s.now.phase !== "brief" } : null,
      study: ideas.length ? { title: headline(s, ideaCh(s)).title, topic: s.session.topic, topics: ideas.map(t => ({ name: t.name, q: t.q, search: t.search })), words: [...ideaWords(around(s))], allowed: s.allowed, locked: lock } : null,
      begun: s.begun, world: s.world, still: s.settings.still, season: "spring" };
  }
  const ideaCh = s => { const [id, p] = s.session.key.split("."); return p === "r" ? { kind: "rebuild", id } : { kind: "part", id, part: +p }; };

  // ---------------- how the season ends ----------------
  function ending(world) {
    const v = METERS.map(k => world[k]), low = Math.min(...v), best = METERS[v.indexOf(Math.max(...v))], worst = METERS[v.indexOf(low)];
    const strong = { water: "Nobody carries a bucket anymore", food: "There's food in the stores to spare", power: "There isn't much that can't be lifted, turned or mended", people: "People look after each other without being asked" }[best];
    const weak = { water: "water is still something to worry about in a dry week", food: "the shelves are barer than anyone likes to say", power: "too much is still done by tired arms", people: "some neighbors still cross the lane to avoid each other" }[worst];
    if (low >= 7) return { title: "A valley that could look after itself", text: `The road crew came to help, and stayed to take notes. ${strong}.` };
    if (low >= 4) return { title: "A good spring, all things considered", text: `Everyone who was here when the bridge went is here now, and eleven more besides. ${strong}, and if ${weak}, everybody knows what to do about it.` };
    return { title: "Thin, tired, and still here", text: `${strong}. But ${weak}, and you all know how close it was. Per says he's seen worse, and won't say when.` };
  }

  // ---------------- saving, checking and moving a valley ----------------
  // Whatever was saved or pasted, made safe to use: only known units, options and settings survive.
  function tidy(x) {
    if (!x || typeof x !== "object" || x.v !== 2 || !Array.isArray(x.log)) return null;
    const int = (n, lo, hi, d) => (Number.isInteger(n) && n >= lo && n <= hi ? n : d), date = d => (/^\d{4}-\d\d-\d\d$/.test(d || "") ? d : null), str = (t, n) => (typeof t === "string" ? t.slice(0, n) : "");
    const lev = (l, d) => (LEVELS.includes(l) ? l : d), choices = id => unit(id).parts.at(-1).choose?.options.map(o => o.id) || [];
    const world = w => {
      const o = { built: {}, broken: {} };
      for (const k of METERS) o[k] = int(w?.[k], 0, 10, START[k]);
      o.coins = int(w?.coins, 0, 10, null);
      for (const u of units()) { if (u.kind !== "finale" && choices(u.id).includes(w?.built?.[u.slot])) { o.built[u.slot] = w.built[u.slot]; if (w.broken?.[u.slot]) o.broken[u.slot] = 1; } }
      if (choices("finale").includes(w?.built?.road)) o.built.road = w.built.road;
      return o;
    };
    const eff = e => Object.fromEntries(ALL.filter(k => Number.isInteger(e?.[k]) && Math.abs(e[k]) <= 10).map(k => [k, e[k]]));
    const five = a => (Array.isArray(a) && a.length === 5 && a.every(n => n === null || (Number.isInteger(n) && n >= 0 && n <= 10)) ? a : null);
    const s = fresh(str(String(x.seed || "valley"), 40)), nextPart = {};
    s.begun = x.begun === true; s.level = lev(x.level, "h"); s.visits = x.visits === true; s.round = int(x.round, 0, 99, 0);
    s.world = world(x.world);
    for (const e of x.log.slice(-4000)) {
      const u = unit(e?.id), r = int(e?.r, 0, s.round, null), kind = ["part", "trouble", "rebuild"].includes(e?.kind) ? e.kind : null;
      if (!u || r == null || !kind || !date(e.date) || !five(e.before) || !five(e.after) || !lev(e.lv)) continue;
      const lv = e.lv, k = r + e.id, last = u.parts.length - 1, part = kind === "part" ? nextPart[k] || 0 : int(e.part, 0, (u.trouble?.length || 1) - 1, 0);
      if (kind === "part" ? e.part !== part || part > last || (part === last && u.parts[last].choose && !choices(u.id).includes(e.opt)) : !u.trouble || (nextPart[k] || 0) <= last) continue;
      if (kind === "part") nextPart[k] = part + 1;
      const q = /^\w+\.t?\d$/.test(e.q || "") && e.q.split(".")[0] === u.id ? e.q : u.id + ".0";
      try { questionAt(q, lv).kind; } catch { continue; }
      s.log.push({ r, kind, id: u.id, part, lv, q, date: e.date, mode: ["blind", "sudden"].includes(e.mode) ? e.mode : "study", right: e.right === true, tries: int(e.tries, 1, 2, 1),
        ...(kind === "part" && part === last && e.opt ? { opt: e.opt, ...(choices(u.id).includes(e.want) ? { want: e.want } : {}), why: str(e.why, 280) } : {}), before: e.before, after: e.after,
        lines: (Array.isArray(e.lines) ? e.lines : []).slice(0, 12).map(l => ({ from: str(l?.from, 10), text: str(l?.text, 600), effects: eff(l?.effects) })) });
    }
    for (const u of units()) if (LEVELS.includes(x.levels?.[u.id])) s.levels[u.id] = x.levels[u.id];
    if (unit(x.active) && !isBuilt(s, x.active) && (partsDone(s, x.active) || open(s).includes(x.active))) s.active = x.active;
    for (const d of (Array.isArray(x.due) ? x.due : []).slice(0, 40)) if (unit(d?.id)?.trouble && isBuilt(s, d.id) && Number.isInteger(d.at) && !s.due.some(o => o.id === d.id)) s.due.push({ id: d.id, at: d.at });
    if (unit(x.rebuild)?.trouble && isBuilt(s, x.rebuild)) s.rebuild = x.rebuild;
    s.past = (Array.isArray(x.past) ? x.past : []).slice(-50).map(p => ({ r: int(p?.r, 0, 99, 0), on: date(p?.on), world: world(p?.world), level: lev(p?.level, "h") }));
    s.last = date(x.last);
    const w = x.now, u = unit(w?.id);
    if (u && ["brief", "study", "test", "decide"].includes(w.phase)) {
      const fits = w.kind === "part" ? w.part === partsDone(s, w.id) && !isBuilt(s, w.id) && (s.active === w.id || u.kind === "council") : w.kind === "rebuild" ? s.rebuild === w.id : w.kind === "trouble" && isBuilt(s, w.id) && !!u.trouble?.[w.which];
      const test = w.test && typeof w.test === "object" ? { right: w.test.right === true, tries: int(w.test.tries, 1, 2, 1) } : null;
      if (fits) s.now = { kind: w.kind, id: w.id, ...(w.kind === "part" ? { part: w.part } : w.kind === "trouble" ? { which: w.which } : {}), phase: w.phase === "decide" && !test ? "test" : w.phase, mode: ["blind", "study"].includes(w.mode) ? w.mode : null, seen: w.seen === true, tried: (Array.isArray(w.tried) ? w.tried : []).slice(0, 2), test };
      if (s.now?.phase === "test") { s.now.test = null; s.now.tried = s.now.tried.slice(0, 1); }
    }
    s.ahead = /^\w+\.(\d|r)$/.test(x.ahead || "") ? x.ahead : null;
    for (const n of (Array.isArray(x.notes) ? x.notes : []).slice(0, 60)) if (self.AimVisits.some(v => v.id === n?.id) && !s.notes.some(o => o.id === n.id) && Number.isInteger(n.at) && date(n.date)) s.notes.push({ id: n.id, at: n.at, date: n.date, reply: int(n.reply, 0, 3, 0), text: str(n.text, 1200), later: n.later && date(n.later.date) ? { date: n.later.date, text: str(n.later.text, 1200) } : null });
    if (x.session && date(x.session.date) && /^\w+\.(\d|r)$/.test(x.session.key || "") && unit(x.session.key.split(".")[0])) s.session = { date: x.session.date, key: x.session.key, topic: x.session.topic == null ? null : int(x.session.topic, 0, 4, 0) };
    s.allowed = (Array.isArray(x.allowed) ? x.allowed : []).filter(v => /^[\w-]{6,20}$/.test(v)).slice(-50);
    if (FILTERS.includes(x.settings?.filter)) s.settings.filter = x.settings.filter;
    s.settings.still = x.settings?.still === true;
    s.pausedUntil = Number.isFinite(x.pausedUntil) ? x.pausedUntil : 0;
    s.updated = Number.isFinite(x.updated) ? x.updated : 0;
    return s;
  }
  // The one that's further along; if they're level, the one played most recently.
  const further = (a, b) => {
    if (!a || !b) return a || b;
    const rank = s => [s.round, count(s), s.begun ? 1 : 0, s.now ? 1 : 0, s.updated];
    const x = rank(a), y = rank(b), i = x.findIndex((n, j) => n !== y[j]);
    return i < 0 || x[i] > y[i] ? a : b;
  };
  const encode = s => "AIM2." + btoa(Array.from(new TextEncoder().encode(JSON.stringify({ ...s, session: null, allowed: [], pausedUntil: 0 })), b => String.fromCharCode(b)).join("")).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  function decode(code) {
    const m = String(code).replace(/\s+/g, "").match(/^AIM2\.([\w-]+)$/);
    if (!m) return null;
    try { return tidy(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0))))); } catch { return null; }
  }

  return { METERS, ALL, METER_NAMES, LEVELS, LEVEL_KEYS, FILTERS, START, OPENS, units, unit, techs, tech, nameOf, dateOf, locked, fresh, played, count, of, partsDone, isBuilt, proven, builtTechs, open, over, ended, status,
    next, current, levelOf, questionAt, ideaAt, ideasFor, testFor, askedIn, sets, ask, readNumber, judge, optionsFor, unpopular, insteadOf, REASON, act, visitDue, revisitDue, filterFor, onTopic, words, headline, youtube, ending, tidy, further, encode, decode };
})();
