// Aim Daily: the rules. Pure functions, no DOM and no storage, so the extension's background, the app
// (in the extension and on the website) and the tests all run the same ones.
//
// The state (one object, saved whole):
//   { v, seed, telling (0 = the first year), world: { water, food, power, people, built: { slot: option } },
//     last (local date of the last day finished, or null), now (the day being played, or null), log[], past[],
//     session (studying: { date, id, topic }, topic null until one is followed to YouTube; or null), allowed[] (videos you let through while studying),
//     settings: { filter, still }, pausedUntil, updated }
// A log entry: { t (telling), id, date, mode: "study" | "blind", right, tries, opt, why, before, after, lines[] }
self.AimEngine = (() => {
  const METERS = ["water", "food", "power", "people"];
  const METER_NAMES = { water: "Water", food: "Food", power: "Power", people: "People" };
  const SEASONS = ["spring", "summer", "autumn", "winter"];
  const FILTERS = ["until", "always", "study", "off"];
  const START = { water: 2, food: 3, power: 2, people: 4 };
  // What each season uses up, taken as it arrives.
  const TURN = {
    summer: { text: "Summer arrives. The river drops, last year's stores run out, and everyone is tired.", effects: { water: -2, food: -2, people: -2 } },
    autumn: { text: "Autumn arrives. The evenings draw in, the stoves are lit again, and tempers get shorter.", effects: { water: -1, food: -1, power: -1, people: -2 } },
    winter: { text: "Winter arrives. Pipes freeze, and from here on everyone lives on what's been stored.", effects: { water: -2, food: -3, power: -1, people: -1 } }
  };
  const days = () => self.AimDays;
  const dayById = id => days().find(d => d.id === id) || null;
  const clamp = n => Math.max(0, Math.min(10, n));

  // ---------------- dates: the browser's own calendar, as YYYY-MM-DD ----------------
  const dateOf = ms => { const d = new Date(ms), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
  const daysBetween = (a, b) => Math.round((Date.parse(b + "T00:00Z") - Date.parse(a + "T00:00Z")) / 864e5);
  // The next day opens at midnight. A `last` well in the future means the clock was wrong then.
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

  // ---------------- the state ----------------
  const fresh = seed => ({ v: 1, seed: String(seed), telling: 0, world: { ...START, built: {} }, last: null, now: null, log: [], past: [],
    session: null, allowed: [], settings: { filter: "until", still: false }, pausedUntil: 0, updated: 0 });

  const thisYear = s => s.log.filter(e => e.t === s.telling);
  // The next day to play: the first one this year hasn't had. Null when the year is over.
  function nextDay(s) { const done = new Set(thisYear(s).map(e => e.id)); return days().find(d => !done.has(d.id)) || null; }
  const ended = s => !nextDay(s);
  const number = id => days().findIndex(d => d.id === id) + 1;

  // Conditions: "bridge=rope", "bridge=rope|truss", "food<4", "people>=6".
  function holds(cond, world) {
    if (!cond) return true;
    const eq = cond.match(/^(\w+)=([\w|]+)$/);
    if (eq) return eq[2].split("|").includes(world.built[eq[1]]);
    const cmp = cond.match(/^(\w+)(<|>=)(\d+)$/);
    if (cmp) return cmp[2] === "<" ? world[cmp[1]] < +cmp[3] : world[cmp[1]] >= +cmp[3];
    return false;
  }

  // A day as it's played this year: the first year's numbers, or new ones when it's told again.
  function testFor(s, day) {
    const r = rng(`${s.seed}/${s.telling}/${day.id}`), t = { ...day.test };
    if (s.telling > 0 && t.vary) Object.assign(t, t.vary(list => list[Math.floor(r() * list.length)]));
    if (t.kind === "pick") t.show = shuffled(t.options.map((_, i) => i), r);
    if (t.kind === "order") { do t.show = shuffled(t.items.map((_, i) => i), r); while (t.show.every((x, i) => x === i)); }
    return t;
  }
  const echoes = (s, day) => (day.echo || []).filter(e => holds(e.if, s.world));
  const lastTime = (s, id) => s.log.filter(e => e.id === id && e.t < s.telling).pop() || null;

  // "34,560 liters", "1.6 km", "1,6" all read as a person means them.
  function readNumber(x) {
    const m = String(x ?? "").replace(/[\s\u00a0\u2009]/g, "").match(/^[+-]?[\d.,]+/);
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
    const times = v > 0 ? Math.max(v / t.answer, t.answer / v) : Infinity;
    return { right: false, note: times > 5 ? "That's a long way off. Check each step, and the units." : v > t.answer ? "Too high. Check each step." : "Too low. Check each step." };
  }

  // ---------------- actions ----------------
  // act(state, message, { today, now }) returns { state, error?, ... }. The state passed in isn't changed.
  function act(was, m, { today, now }) {
    const s = structuredClone(was);
    const done = (extra = {}) => { s.updated = now; return { state: s, ...extra }; };
    const fail = error => ({ state: was, error });
    const open = () => {
      const d = nextDay(s);
      if (!d) return null;
      if (s.now?.id !== d.id) s.now = { id: d.id, phase: "brief", mode: null, seen: [], tried: [], test: null };
      return d;
    };
    // Today's study page is open: YouTube keeps to its topics. (The evening before, only once a topic is followed there.)
    const studying = () => { if (s.now.phase === "study" && !locked(s, today) && s.session?.date !== today) s.session = { date: today, id: s.now.id, topic: null }; };
    switch (m.do) {
      case "study": { // read up first (also the evening before)
        if (!open()) return fail("This year is over.");
        if (s.now.phase === "brief") { s.now.phase = "study"; s.now.mode = "study"; }
        studying();
        return done();
      }
      case "blind":
      case "ready": {
        if (!open()) return fail("This year is over.");
        if (locked(s, today)) return fail("The next day opens at midnight.");
        if (s.now.phase === "brief" || s.now.phase === "study") { s.now.mode = m.do === "blind" && !s.now.seen.length ? "blind" : "study"; s.now.phase = "test"; }
        if (m.do === "blind") s.session = null;
        return done();
      }
      case "back": { // from the brief's study page back to the brief
        if (s.now?.phase === "study") { s.now.phase = "brief"; s.session = null; }
        return done();
      }
      case "seen": {
        if (!open()) return fail("This year is over.");
        const i = Number(m.topic);
        if (i >= 0 && i < 3 && !s.now.seen.includes(i)) s.now.seen.push(i);
        studying();
        return done();
      }
      case "answer": {
        const d = open();
        if (!d || s.now.phase !== "test") return fail("That's already answered.");
        if (locked(s, today)) return fail("The next day opens at midnight.");
        const t = testFor(s, d), r = judge(t, m.value);
        if (r.error) return fail(r.error);
        if (!r.right && t.kind === "pick" && s.now.tried.includes(m.value)) return fail("You've tried that one.");
        s.now.tried.push(m.value);
        if (r.right || s.now.tried.length >= 2) { s.now.test = { right: r.right, tries: s.now.tried.length }; s.now.phase = "decide"; }
        return done({ right: r.right, note: r.right ? "" : r.note });
      }
      case "decide": {
        const d = open();
        if (!d || s.now.phase !== "decide") return fail("Answer the question first.");
        if (locked(s, today)) return fail("The next day opens at midnight.");
        const o = d.decide.options.find(x => x.id === m.option);
        if (!o) return fail("Pick one.");
        const before = METERS.map(k => s.world[k]), lines = [];
        const add = (from, text, effects = {}) => {
          for (const k of METERS) if (effects[k]) s.world[k] = clamp(s.world[k] + effects[k]);
          if (text || Object.keys(effects).length) lines.push({ from, text, effects });
        };
        for (const e of echoes(s, d)) if (e.effects) add("earlier", e.text, e.effects);
        if (s.now.test.right) add("test", "", d.test.gain);
        const alts = (o.alts || []).filter(a => holds(a.if, s.world));
        add("choice", o.outcome, o.effects);
        for (const a of alts) add("because", a.text, a.effects);
        s.world.built[d.slot] = o.id;
        s.log.push({ t: s.telling, id: d.id, date: today, mode: s.now.mode, right: s.now.test.right, tries: s.now.test.tries, opt: o.id,
          why: String(m.why || "").replace(/\s+/g, " ").trim().slice(0, 280), before, after: null, lines });
        const n = nextDay(s);
        if (n && n.season !== d.season) add("season", TURN[n.season].text, TURN[n.season].effects);
        s.log.at(-1).after = METERS.map(k => s.world[k]);
        s.last = today; s.now = null; s.session = null; s.allowed = [];
        return done();
      }
      case "again": { // the year is over: keep the valley as it stands, and tell the year again
        if (!ended(s)) return fail("This year isn't over yet.");
        s.past.push({ t: s.telling, on: s.last, world: s.world });
        s.telling += 1; s.world = { ...START, built: {} }; s.now = null; s.session = null;
        return done();
      }
      case "session": { // studying on YouTube: keep it to this topic
        const d = open();
        if (!d) return fail("This year is over.");
        if (s.now.phase === "brief") { s.now.phase = "study"; s.now.mode = "study"; }
        const topic = Math.max(0, Math.min(2, Number(m.topic) || 0));
        if (!s.now.seen.includes(topic)) s.now.seen.push(topic);
        s.session = { date: today, id: d.id, topic };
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

  // ---------------- the YouTube filter ----------------
  // off: YouTube as it is. quiet: no feeds, Shorts or recommendations. strict: also asks about videos off the topic.
  function filterFor(s, { today, now }) {
    if (s.pausedUntil > now) return { mode: "off", paused: s.pausedUntil };
    const studying = s.session?.date === today && !!dayById(s.session.id);
    const waiting = !ended(s) && !locked(s, today);
    const f = s.settings.filter;
    if (f === "off") return { mode: "off" };
    if (studying) return { mode: "strict" };
    return { mode: f === "always" || (f === "until" && waiting) ? "quiet" : "off" };
  }

  const STOP = new Set("about after against also and are around because before being between both cause does down each easy explained explain first for from full good great have home into just like make makes making more most much only other over people simple some start than that their them then there these they this through time under used very what when where which while who why will with without work works would your how the has its can you isn not vs learn best video basics guide example examples second fast old natural".split(" "));
  const stem = w => { w = w.replace(/'s?$/, ""); for (const e of ["ations", "ation", "ings", "ing", "ies", "ers", "er", "ed", "es", "s", "y", "e"]) if (w.endsWith(e) && w.length - e.length >= 4) return w.slice(0, -e.length); return w; };
  const words = text => (String(text).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").match(/[a-z][a-z']+/g) || []).filter(w => w.length > 2 && !STOP.has(w)).map(stem);
  // What a day's study is about, in single words: its topics, their searches and its subject.
  const dayWords = d => new Set(words([d.subject, ...d.topics.flatMap(t => [t.name, t.search, t.read[0], t.q])].join(" ")));
  // Does this title look like part of today's study?
  const onTopic = (title, d) => { const w = dayWords(d); return words(title).some(x => w.has(x)); };

  // Everything YouTube's pages need to know, and nothing else.
  function youtube(s, at) {
    const f = filterFor(s, at), d = nextDay(s), lock = locked(s, at.today);
    const sd = f.mode === "strict" ? dayById(s.session.id) : null;
    return { ...f, day: d && !lock ? { n: number(d.id), of: days().length, title: d.title, teaser: d.teaser, slot: d.slot, topics: d.topics.map(t => t.name), started: s.now?.id === d.id && s.now.phase !== "brief" } : null,
      study: sd ? { title: sd.title, topic: s.session.topic, topics: sd.topics.map(t => ({ name: t.name, q: t.q, search: t.search })), seen: s.now?.seen || [], words: [...dayWords(sd)], allowed: s.allowed, locked: lock } : null,
      world: s.world, still: s.settings.still, season: (d || days().at(-1)).season };
  }

  // ---------------- how the year ends ----------------
  function ending(world) {
    const v = METERS.map(k => world[k]), low = Math.min(...v), sum = v.reduce((a, b) => a + b, 0);
    const best = METERS[v.indexOf(Math.max(...v))], worst = METERS[v.indexOf(low)];
    const strong = { water: "Nobody carries a bucket anymore", food: "There's food in the stores to spare", power: "There's a light in every window", people: "People look after each other without being asked" }[best];
    const weak = { water: "water is still something to worry about in a dry week", food: "the last few weeks were hungry ones", power: "the evenings are darker and colder than they should be", people: "some neighbors still cross the lane to avoid each other" }[worst];
    if (low >= 7) return { title: "The valley that didn't need rescuing", text: `The road crew came to save you and stayed for dinner. ${strong}. They took notes.` };
    if (low >= 4) return { title: "A good year, all things considered", text: `Everyone who was here in spring is here now, and one more. ${strong}, and if ${weak}, everybody knows what to do about it.` };
    if (sum >= 21) return { title: "They'll tell this one for years", text: `${strong}. But ${weak}, and you all know how close it was. Per says he's seen worse, and won't say when.` };
    return { title: "Thin, tired, and still here", text: `It was a hard year, and ${weak}. But 212 people went into the winter and 213 came out of it, and the notebook is full for whoever comes next.` };
  }

  // ---------------- saving, checking and moving a valley ----------------
  // Whatever was saved or pasted, made safe to use: only known days, options and settings survive.
  function tidy(x) {
    if (!x || typeof x !== "object" || x.v !== 1 || !Array.isArray(x.log)) return null;
    const int = (n, lo, hi, d) => (Number.isInteger(n) && n >= lo && n <= hi ? n : d), date = d => (/^\d{4}-\d\d-\d\d$/.test(d || "") ? d : null);
    const world = w => {
      const o = { built: {} };
      for (const k of METERS) o[k] = int(w?.[k], 0, 10, START[k]);
      for (const d of days()) if (d.decide.options.some(p => p.id === w?.built?.[d.slot])) o.built[d.slot] = w.built[d.slot];
      return o;
    };
    const eff = e => Object.fromEntries(METERS.filter(k => Number.isInteger(e?.[k]) && Math.abs(e[k]) <= 10).map(k => [k, e[k]]));
    const four = a => (Array.isArray(a) && a.length === 4 && a.every(n => Number.isInteger(n) && n >= 0 && n <= 10) ? a : null);
    const s = fresh(String(x.seed || "valley").slice(0, 40)), have = new Set();
    s.telling = int(x.telling, 0, 999, 0);
    s.world = world(x.world);
    for (const e of x.log.slice(-2000)) {
      const d = dayById(e?.id), t = int(e?.t, 0, s.telling, null);
      if (!d || t == null || !d.decide.options.some(o => o.id === e.opt) || !date(e.date) || !four(e.before) || !four(e.after) || have.has(t + e.id)) continue;
      have.add(t + e.id);
      s.log.push({ t, id: d.id, date: e.date, mode: e.mode === "blind" ? "blind" : "study", right: e.right === true, tries: int(e.tries, 1, 2, 1), opt: e.opt, why: String(e.why || "").slice(0, 280), before: e.before, after: e.after,
        lines: (Array.isArray(e.lines) ? e.lines : []).slice(0, 12).map(l => ({ from: String(l?.from || "").slice(0, 10), text: String(l?.text || "").slice(0, 600), effects: eff(l?.effects) })) });
    }
    s.past = (Array.isArray(x.past) ? x.past : []).slice(-50).map(p => ({ t: int(p?.t, 0, 999, 0), on: date(p?.on), world: world(p?.world) }));
    s.last = date(x.last);
    const n = nextDay(s);
    if (n && x.now?.id === n.id && ["brief", "study", "test", "decide"].includes(x.now.phase)) {
      const w = x.now, test = w.test && typeof w.test === "object" ? { right: w.test.right === true, tries: int(w.test.tries, 1, 2, 1) } : null;
      s.now = { id: n.id, phase: w.phase === "decide" && !test ? "test" : w.phase, mode: w.mode === "blind" ? "blind" : w.mode === "study" ? "study" : null,
        seen: [0, 1, 2].filter(i => w.seen?.includes?.(i)), tried: (Array.isArray(w.tried) ? w.tried : []).slice(0, 2), test };
      if (s.now.phase === "test") { s.now.test = null; s.now.tried = s.now.tried.slice(0, 1); }
    }
    if (x.session && dayById(x.session.id) && date(x.session.date)) s.session = { date: x.session.date, id: x.session.id, topic: x.session.topic == null ? null : int(x.session.topic, 0, 2, 0) };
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
    const rank = s => [s.telling, thisYear(s).length, s.now ? 1 : 0, s.updated];
    const x = rank(a), y = rank(b), i = x.findIndex((n, j) => n !== y[j]);
    return i < 0 || x[i] > y[i] ? a : b;
  };
  const encode = s => "AIM1." + btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify({ ...s, session: null, allowed: [], pausedUntil: 0 })))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  function decode(code) {
    const m = String(code).replace(/\s+/g, "").match(/^AIM1\.([\w-]+)$/);
    if (!m) return null;
    try { return tidy(JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(m[1].replace(/-/g, "+").replace(/_/g, "/")), c => c.charCodeAt(0))))); } catch { return null; }
  }

  return { METERS, METER_NAMES, SEASONS, FILTERS, START, TURN, days, dayById, dateOf, locked, fresh, thisYear, nextDay, ended, number, holds, testFor, echoes, lastTime,
    readNumber, act, filterFor, onTopic, words, youtube, ending, tidy, further, encode, decode };
})();
