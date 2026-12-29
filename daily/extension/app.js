// Aim Daily: the app. The same page in the extension (app.html) and on the website (play/).
// It only shows things and sends actions; the rules are in core/engine.js. Text always goes in as text.
(() => {
  const E = AimEngine, V = AimValley;
  const $ = id => document.getElementById(id);
  const h = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === "class") n.className = v; else if (k.startsWith("on")) n.addEventListener(k.slice(2), v); else if (k in n && k !== "list" && k !== "form") n[k] = v; else n.setAttribute(k, v === true ? "" : v);
    }
    n.append(...kids.flat(9).filter(x => x != null && x !== false));
    return n;
  };
  const NS = "http://www.w3.org/2000/svg";
  const s = (tag, attrs, ...kids) => { const n = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(attrs || {})) n.setAttribute(k, v); n.append(...kids.flat().filter(Boolean)); return n; };
  const icon = d => s("svg", { viewBox: "0 0 16 16", "aria-hidden": "true" }, s("path", { d, fill: "none", stroke: "currentColor", "stroke-width": 2.4, "stroke-linecap": "round", "stroke-linejoin": "round" }));
  const TICK = "M3 8.5 6.5 12 13 4.5", UP = "M8 13V3M3.5 7.5 8 3l4.5 4.5", DOWN = "M8 3v10M3.5 8.5 8 13l4.5-4.5";

  // ---------------- where the valley is kept ----------------
  // In the extension: its background. On the website: the extension if it's here (bridge.js), else this browser.
  const inExtension = location.protocol === "chrome-extension:", bridged = !inExtension && !!document.documentElement.dataset.aimDaily;
  const KEY = "aimCampaign";
  let memory = null; // when the browser won't store anything, the page still plays
  const local = makeAimStore({
    read: () => { try { return JSON.parse(localStorage.getItem(KEY)); } catch { return memory; } },
    write: v => { memory = v; try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { warnStorage(); } }
  });
  let warned = false;
  const warnStorage = () => { if (!warned) { warned = true; toast("This browser isn't letting the page save. Copy your valley code in Settings before you close it."); } };
  const waiting = new Map(); let asks = 0;
  const viaBridge = m => new Promise((ok, no) => {
    const id = ++asks, t = setTimeout(() => { waiting.delete(id); no(new Error("The extension didn't answer. Reload this page.")); }, 5000);
    waiting.set(id, r => { clearTimeout(t); r?.failed ? no(new Error(r.failed)) : ok(r); });
    window.postMessage({ aimDaily: "ask", id, m }, location.origin);
  });
  const ask = inExtension ? m => chrome.runtime.sendMessage(m) : bridged ? viaBridge : local;

  // ---------------- state ----------------
  let state = null, view = "today", openEntry = null, shown = null, answer = {}, drafted = "", tonight = null, looked = null, talk = {}, allLog = false, justDone = false;
  const today = () => E.dateOf(Date.now());
  const isLocked = () => E.locked(state, today());
  const VIEWS = ["today", "research", "valley", "settings", "visit"];

  async function send(m, { focus = true } = {}) {
    let r;
    try { r = await ask(m); } catch (e) { toast(inExtension ? "Aim Daily was updated. Reload this page." : e.message); return null; }
    if (r?.error) { toast(r.error); if (r.state) { state = r.state; render({ focus: false }); } return r; }
    if (r?.state) { state = r.state; render({ focus }); }
    return r;
  }
  let toastTimer = 0;
  function toast(text) { $("toast").textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $("toast").textContent = ""; }, 6000); }

  // ---------------- the picture ----------------
  const root = document.documentElement, dark = matchMedia("(prefers-color-scheme: dark)"), season = "spring";
  const night = () => root.dataset.theme === "dark" || (root.dataset.theme !== "light" && dark.matches);
  const optionIn = (u, id) => u.parts.at(-1).choose?.options.find(o => o.id === id);
  let svg = null, drawn = "";
  function paint({ world, slot, slow }) {
    root.dataset.season = season;
    const key = JSON.stringify([world, night(), state.settings.still]);
    if (key !== drawn) {
      const old = svg, next = V.draw(world, { season, night: night(), still: state.settings.still });
      $("picture").prepend(next);
      if (old) { next.aimBox = old.aimBox; if (slow) { V.look(next, old.aimSlot); old.classList.add("leaving"); setTimeout(() => old.remove(), 950); } else old.remove(); }
      $("picture").querySelectorAll("svg.leaving").forEach(o => { if (o !== old) o.remove(); });
      svg = next; drawn = key;
      const things = E.units().filter(u => world.built[u.slot]).map(u => optionIn(u, world.built[u.slot]).label + (world.broken[u.slot] ? " (broken)" : ""));
      $("picture").setAttribute("aria-label", `The valley in ${season}${night() ? ", at night" : ""}. ${things.length ? "You can see: " + things.join("; ") + "." : "A river, fields, a village and mountains. Nothing here is your doing yet."}`);
      V.look(svg, old ? old.aimSlot : slot);
    }
    if (svg.aimSlot !== slot) V.look(svg, slot, { slow: true });
    const m = $("meters"), keys = E.ALL.filter(k => world[k] != null);
    if (m.children.length !== keys.length) { m.style.setProperty("--c", keys.length); m.replaceChildren(...keys.map(k => h("div", {}, h("dt", {}, E.METER_NAMES[k], h("b", { "aria-hidden": "true" })), h("dd", {}, h("i"), h("span", { class: "vh" }))))); }
    keys.forEach((k, i) => { const b = m.children[i]; b.querySelector("i").style.setProperty("--n", world[k]); b.querySelector("b").textContent = world[k]; b.querySelector("span").textContent = `${world[k]} out of 10`; });
  }
  new ResizeObserver(() => svg && V.look(svg, svg.aimSlot)).observe($("picture"));
  const repaint = () => { if (state) render({ focus: false }); };
  dark.addEventListener("change", repaint);
  new MutationObserver(repaint).observe(root, { attributes: true, attributeFilter: ["data-theme"] });

  // ---------------- shared pieces ----------------
  const Y = AimYear, many = (n, one, more = one + "s") => `${n} ${n === 1 ? one : more}`;
  const low = t => t[0].toLowerCase() + t.slice(1), level = l => Y.levels[E.LEVEL_KEYS[l]];
  const whenLine = ch => { const u = E.unit(ch.id), n = `Challenge ${E.count(state) + 1}`; return ch.kind === "trouble" ? `${n} · Trouble` : ch.kind === "rebuild" ? `${n} · ${E.nameOf(ch.id)}` : `${n} · ${E.nameOf(ch.id)}${E.nameOf(ch.id).endsWith("?") ? "" : ","} ${ch.part + 1} of ${u.parts.length}`; };
  const youtubeUrl = t => "https://www.youtube.com/results?search_query=" + encodeURIComponent(t.search);
  const p = (cls, ...kids) => h("p", { class: cls }, ...kids);
  const story = list => list.map(x => p("story", x));
  const heading = t => h("h1", { tabIndex: -1, class: t.length > 60 ? "long" : null }, t);
  const go = (label, onclick, cls = "main") => h("button", { class: cls || null, onclick }, label);
  const total = lines => { const o = {}; for (const l of lines) for (const [k, n] of Object.entries(l.effects)) o[k] = (o[k] || 0) + n; return o; };
  function changes(effects) {
    const list = E.ALL.filter(k => effects[k]);
    return list.length ? h("ul", { class: "changes", "aria-label": "What changed" }, list.map(k => h("li", { class: effects[k] > 0 ? "up" : "down" }, icon(effects[k] > 0 ? UP : DOWN), `${E.METER_NAMES[k]} ${effects[k] > 0 ? "up" : "down"} ${Math.abs(effects[k])}`))) : null;
  }
  // Radio buttons as cards: [value, name, text, extra?]
  const cards = (name, legend, list, { on, pick, prefix = name + "-" } = {}) => h("fieldset", { class: "choices" }, h("legend", { class: "vh" }, legend), list.map(([v, title, text, extra]) => h("label", { class: "choice" }, h("input", { type: "radio", name, id: prefix + v, value: v, checked: v === on, onchange: pick ? () => pick(v) : null }), h("span", {}, h("b", {}, title), text && h("small", {}, text), extra))));
  const picked = form => form.querySelector(":checked")?.value;
  const levelCards = (on, pick) => cards("level", "Level", E.LEVELS.map(l => [l, level(l).name, `${level(l).gain} You'll need: ${low(level(l).need)}`]), { on, pick });

  function topicList(ch, ideas) {
    const id = ch.id + "." + ch.part;
    return h("div", { class: "topics" }, ideas.map((t, i) => h("details", { open: ideas.length === 1 || openTopics.has(id + i), ontoggle: e => openTopics[e.target.open ? "add" : "delete"](id + i) },
      h("summary", {}, h("span", {}, h("b", {}, t.name), h("span", {}, t.q))),
      h("div", { class: "inside" }, p(null, t.text),
        h("div", { class: "links" },
          h("a", { class: "button", href: youtubeUrl(t), target: "_blank", rel: "noopener", onclick: () => { ask({ do: "session", topic: i }).then(r => { if (r?.state) state = r.state; }).catch(() => {}); } }, "Watch on YouTube"),
          h("a", { class: "button", href: "https://en.wikipedia.org/wiki/" + encodeURIComponent(t.read[1]).replace(/%2F/g, "/").replace(/%23/g, "#"), target: "_blank", rel: "noopener" }, "Read on Wikipedia"))))));
  }
  const openTopics = new Set();
  const getIt = () => document.body.dataset.alone == null && h("a", { href: "../index.html#get" }, "Get the extension"); // data-alone: a copy of the app with no website around it

  // ---------------- the first time ----------------
  function welcome() {
    return [
      p("when", "Spring"), heading("You're the new steward"),
      story(["A high mountain valley: 212 people, one river, and a road that washed out last autumn. Until it's cleared, you're on your own up here, and somebody has to decide what to build first.", "They've picked you."]),
      h("form", { class: "begin", onsubmit: e => { e.preventDefault(); const l = e.target.querySelector("[name=level]:checked")?.value, v = e.target.querySelector("[name=visits]:checked").value; if (!l) return toast("Pick a level first."); send({ do: "begin", level: l, visits: v === "yes" }); } },
        h("h2", {}, "How hard should the questions be?"), levelCards(null),
        p("soft", "You can change this whenever you like."),
        h("h2", {}, "Should people come to you with harder questions?"), visitCards("no"),
        h("div", { class: "row" }, h("button", { class: "main", type: "submit" }, "Begin"))),
      p("soft", "There's one new challenge a day at most, and nothing happens in the valley while you're away.")
    ];
  }
  const visitCards = (on, pick) => cards("visits", "Visits", [["no", "No, just the valley", "The game is complete without them."], ["yes", "Yes, include visits", "Now and then someone grieving, angry or afraid asks you for advice, with Christian teaching to think it over with. Nothing you say is marked."]], { on, pick });

  // ---------------- choosing what to build ----------------
  function choose() {
    const list = E.open(state), lv = E.LEVEL_KEYS[state.level][0], later = isLocked();
    return [
      p("when", later ? "Tomorrow" : `Challenge ${E.count(state) + 1}`), heading("What should we work on next?"),
      E.over(state) && p("story", "The road is open and spring is over, but there are still things worth building."),
      h("form", { onsubmit: async e => {
        e.preventDefault();
        const id = picked(e.target);
        if (!id) return toast("Pick one first.");
        tonight = null;
        const r = await send({ do: "choose", id });
        if (r && !r.error && later) toast(`${E.nameOf(id)} it is. It starts tomorrow.`);
      } }, cards("tech", "What to work on", list.map(id => { const t = E.tech(id); return t ? [id, t.name, t[lv] + "."] : [id, "The road crew is getting closer", "Spring's last chapter. It puts everything you've built to work, all at once."]; })),
      h("div", { class: "row" }, h("button", { class: "main", type: "submit" }, "Work on this"), later && go("Not now", () => { tonight = null; render(); }, "quiet"))),
      p("soft", `You'd learn these at ${level(state.level).name.toLowerCase()} level. `, h("a", { href: "#research" }, "See what they lead to"), " or ", h("a", { href: "#settings" }, "change the level"), ".")
    ];
  }

  // ---------------- today's challenge ----------------
  function brief(ch) {
    const u = E.unit(ch.id), hd = E.headline(state, ch), ideas = E.ideasFor(state, ch), t = ch.kind === "trouble" && u.trouble[ch.which];
    if (t) return [
      p("when", whenLine(ch)), heading(t.title), story(t.scene), t.alts?.[state.world.built[u.slot]] && p("echo", t.alts[state.world.built[u.slot]]),
      h("div", { class: "row" }, go("Do something", () => send({ do: "blind" }))),
      p("soft", `There's no time to study for this one. It's about something you've already learned: ${low(E.nameOf(u.id))}.`)
    ];
    if (ch.kind === "rebuild") {
      const fell = state.log.findLast(e => e.id === ch.id && e.kind === "trouble")?.lines.find(l => l.from === "fall");
      return [p("when", whenLine(ch)), heading("Putting it right"), fell && p("story", fell.text), p("story", "Nobody's in a hurry this time. Look it up first if you'd like to, and then do it properly."),
        h("div", { class: "row" }, go("Study up first", () => send({ do: "study" })), go("Go in blind", () => send({ do: "blind" }), "")), visitCard()];
    }
    const part = u.parts[ch.part], fresh = u.kind === "tech" && !ch.part && !E.of(state, u.id).length && state.active === u.id;
    return [
      p("when", whenLine(ch)), heading(part.title), story(part.scene),
      h("div", { class: "row" }, go("Study up first", () => send({ do: "study" })), go("Go in blind", () => send({ do: "blind" }), "")),
      ideas.length > 0 && p("soft", `${E.ideaAt(ch.id + "." + ch.part, E.levelOf(state, ch.id)) ? "What you'll need" : "This uses what you've learned here"}: ${ideas.map(i => low(i.name)).join(", ")}.`),
      fresh && p("soft", h("button", { class: "quiet flush", onclick: () => send({ do: "unchoose" }) }, "Work on something else instead")),
      visitCard()
    ];
  }

  function study(ch, ahead) {
    const ideas = E.ideasFor(state, ch), one = ideas.length === 1;
    return [
      p("when", ahead ? `Tomorrow · ${E.nameOf(ch.id)}` : whenLine(ch)), heading(ahead ? "Get ready for tomorrow" : "What to know first"),
      p("story", one ? "One idea will get you through this. Here's the short version, and a search if you want more." : "This puts what you've learned to work. Open any you're not sure about."),
      topicList(ch, ideas),
      !inExtension && !bridged ? p("soft", "With the extension, YouTube stays on the topic while you study. ", getIt()) : state.settings.filter === "off" ? p("soft", "The YouTube filter is off. You can turn it on in ", h("a", { href: "#settings" }, "Settings"), ".") : p("soft", "While you study, YouTube shows only what's about this."),
      h("div", { class: "row" }, ahead ? p("soft", "The challenge itself opens at midnight.") : go("I'm ready", () => send({ do: "ready" })),
        go(ahead ? "Back to today" : "Read the story again", () => { tonight = null; send({ do: "back" }); }, "quiet"))
    ];
  }

  const titleOf = ch => (ch.kind === "trouble" ? E.unit(ch.id).trouble[ch.which].title : ch.kind === "rebuild" ? "Putting it right" : E.unit(ch.id).parts[ch.part].title);
  function test(ch) {
    const t = E.testFor(state, ch), tried = state.now.tried, id = E.count(state) + "/" + state.round, note = answer.id === id ? answer.note : "", again = tried.length > 0;
    let get, field;
    if (t.kind === "pick") {
      field = h("fieldset", { class: "choices" }, h("legend", { class: "vh" }, t.q), t.show.map(i => h("label", { class: "choice" }, h("input", { type: "radio", name: "answer", id: "a" + i, value: i, disabled: tried.includes(i) }), h("span", {}, t.options[i].t))));
      get = () => { const c = picked(field); return c == null ? null : Number(c); };
    } else if (t.kind === "number") {
      const input = h("input", { type: "text", inputMode: "decimal", id: "answer", autocomplete: "off" });
      field = h("div", {}, h("div", { class: "number" }, h("label", { class: "vh", htmlFor: "answer" }, "Your answer" + (t.unit ? `, in ${t.unit}` : "")), input, h("span", {}, t.unit)), t.tol >= .01 && p("soft", "A calculator is fine, and so is rounding."));
      get = () => input.value;
    } else if (t.kind === "order") {
      if (order.id !== id) order = { id, list: Array.isArray(tried.at(-1)) ? [...tried.at(-1)] : [...t.show] };
      field = h("ol", { class: "order" });
      const draw = (focusOn, dir) => {
        field.replaceChildren(...order.list.map((x, i) => {
          const move = by => { const a = order.list; [a[i], a[i + by]] = [a[i + by], a[i]]; draw(i + by, by); };
          return h("li", {}, h("span", {}, t.items[x]), h("span", {}, h("button", { type: "button", "aria-label": `Move “${t.items[x]}” up`, disabled: i === 0, onclick: () => move(-1) }, icon(UP)), h("button", { type: "button", "aria-label": `Move “${t.items[x]}” down`, disabled: i === order.list.length - 1, onclick: () => move(1) }, icon(DOWN))));
        }));
        if (focusOn != null) { const b = field.children[focusOn].querySelectorAll("button"), want = b[dir < 0 ? 0 : 1]; (want.disabled ? b[dir < 0 ? 1 : 0] : want).focus(); }
      };
      draw();
      get = () => order.list;
    } else { field = dial(t, tried.at(-1)); get = () => field.value(); }
    const form = h("form", { onsubmit: async e => {
      e.preventDefault();
      const value = get();
      if (value == null || value === "") return toast(t.kind === "pick" ? "Pick one first." : "Enter a number first.");
      answer = { id, note: "" };
      let r; try { r = await ask({ do: "answer", value }); } catch (err) { return toast(err.message); }
      if (r?.error) return toast(r.error);
      state = r.state; answer.note = r.note || ""; answer.kept = t.kind === "number" ? value : null;
      if (!state.now) justDone = true;
      render({ focus: state.now?.phase !== "test" });
      if (state.now?.phase === "test") document.querySelector(".note.bad")?.scrollIntoView({ block: "nearest" });
    } }, field, h("div", { "aria-live": "polite" }, again && h("p", { class: "note bad", style: "margin-top:16px" }, h("b", {}, "Not quite. "), note, " One more try.")),
    h("div", { class: "row" }, h("button", { class: "main", type: "submit" }, again ? "Try again" : "Check")));
    if (answer.kept && again) form.querySelector("#answer").value = answer.kept;
    return [p("when", titleOf(ch)), t.given && p("givens", t.given), heading(t.q), form];
  }
  let order = { id: "", list: [] };

  // An angle you set by hand: the edge of a sundial, or the slope of a hill.
  function dial(t, last) {
    const slope = t.drawing === "slope", start = Number.isFinite(Number(last)) && last != null ? Number(last) : t.start;
    const arm = s("g", {}), arc = s("path", { fill: "none", stroke: "var(--soft)", "stroke-width": 2 }), out = h("output", { htmlFor: "angle" });
    const pic = s("svg", { viewBox: "0 0 440 230", "aria-hidden": "true" }, s("line", { x1: 60, y1: 200, x2: 400, y2: 200, stroke: "var(--edge)", "stroke-width": 3, "stroke-linecap": "round" }), arc, arm);
    const input = h("input", { type: "range", id: "angle", min: t.min, max: t.max, step: 1, value: start, "aria-label": slope ? "Steepness of the slope, in degrees" : "Angle of the sundial's edge, in degrees" });
    const draw = () => {
      const a = Number(input.value), r = a * Math.PI / 180, len = slope ? Math.min(300, 185 / Math.max(Math.sin(r), .01)) : 170, x = 110 + len * Math.cos(r), y = 200 - len * Math.sin(r);
      arm.replaceChildren(slope ? s("polygon", { points: `110,200 ${x},${y} ${x},200`, fill: "var(--line)" }) : s("ellipse", { cx: 150, cy: 203, rx: 92, ry: 11, fill: "var(--line)" }),
        s("line", { x1: 110, y1: 200, x2: x, y2: y, stroke: "var(--accent)", "stroke-width": slope ? 9 : 7, "stroke-linecap": "round" }));
      if (!slope) arm.append(s("circle", { cx: 110 + 185 * Math.cos(r) + 12, cy: Math.max(12, 200 - 185 * Math.sin(r) - 8), r: 4, fill: "#f0b83f" }));
      arc.setAttribute("d", `M165 200 A55 55 0 0 0 ${110 + 55 * Math.cos(r)} ${200 - 55 * Math.sin(r)}`);
      out.textContent = a + t.unit;
      input.setAttribute("aria-valuetext", `${a} degrees`);
    };
    input.addEventListener("input", draw); draw();
    const box = h("div", { class: "dial" }, pic, h("div", { class: "set" }, input, out));
    box.value = () => Number(input.value);
    return box;
  }

  const verdict = r => (r.right ? (r.tries > 1 ? "Right, second time. " : "Right. ") : "Here's how it works out. ");
  function decide(ch) {
    const u = E.unit(ch.id), t = E.testFor(state, ch), c = u.parts[ch.part].choose, coins = state.world.coins, last = state.log.findLast(e => e.r < state.round && e.id === u.id && e.opt);
    const why = h("textarea", { id: "why", maxLength: 280, value: drafted, oninput: e => { drafted = e.target.value; } });
    const who = state.world.built.hall === "meeting" || state.world.built.hall === "emergency" ? "meeting" : "council";
    return [
      p("when", titleOf(ch)), heading(c.q),
      p("note", h("b", {}, verdict(state.now.test)), t.method),
      u.kind === "tech" && coins != null && p("soft", coins >= 2 ? `There ${coins === 1 ? "is" : "are"} ${many(coins, "coin")} in the box, and building this takes two.` : "Building this takes two coins, and there aren't two in the box. People can do it on a promise, but they'll remember."),
      h("form", { onsubmit: async e => {
        e.preventDefault();
        const o = picked(e.target);
        if (!o) return toast("Pick one first.");
        const m = { do: "decide", option: o, why: why.value };
        drafted = ""; justDone = true;
        await send(m);
      } }, cards("option", c.q, E.optionsFor(state, u.id).map(o => [o.id, o.label, o.detail, [u.id !== "govern" && E.unpopular(state, o) && h("small", { class: "last" }, `The ${who} would vote this down: ${E.REASON[E.unpopular(state, o)]}.`), last?.opt === o.id && h("small", { class: "last" }, "What you chose last time")]]), { prefix: "o-" }),
      h("div", { style: "margin-top:20px" }, h("label", { class: "above", htmlFor: "why" }, "Why? ", h("span", {}, "Optional. It's kept in your valley's story.")), why),
      h("div", { class: "row" }, h("button", { class: "main", type: "submit" }, "Decide")))
    ];
  }

  // ---------------- what happened ----------------
  const entryTitle = e => (e.opt ? optionIn(E.unit(e.id), e.opt).label : e.kind === "trouble" ? E.unit(e.id).trouble[e.part].title : e.kind === "rebuild" ? `Putting ${{ govern: "things", tax: "the box" }[e.id] || "the " + low(E.nameOf(e.id))} right` : E.unit(e.id).parts[e.part].title);
  function entryLines(e) {
    return e.lines.filter(l => l.text).map(l => (l.from === "choice" || l.from === "hold" || l.from === "fall" ? p("story", l.text) : l.from === "over" ? p("echo", l.text) : p("soft", l.text)));
  }
  function precedent(e) {
    const o = e.opt && optionIn(E.unit(e.id), e.opt);
    return o?.worked && h("div", { class: "lesson" }, h("h2", {}, "It's been tried"), p(null, h("b", {}, "When it worked: "), o.worked), p(null, h("b", {}, "When it didn't: "), o.failed));
  }
  const newlyProven = e => E.proven(state, e.id) && !E.proven({ ...state, log: state.log.filter(x => x !== e) }, e.id);
  const projectsOf = id => Y.projects.filter(x => x[0] === id);
  const project = ([, title, what, time, grownup]) => h("li", {}, h("b", {}, title), h("span", {}, what), h("small", {}, time + (grownup ? " · With a grown-up" : "")));

  function done(e) {
    const u = E.unit(e.id), t = E.askedIn(state, e), n = E.count(state), last = e.kind === "part" && e.part === u.parts.length - 1, bridging = last && u.id === "finale";
    const nameless = e.kind === "part" && !e.opt;
    return [
      p("when", `${e.kind === "trouble" ? u.trouble[e.part].title : e.opt ? E.nameOf(e.id) : entryTitle(e)} · Done for today`),
      heading(e.kind === "trouble" ? (e.right ? "It held" : "It didn't hold") : e.kind === "rebuild" ? (e.right ? "Standing again" : "Patched, for now") : e.opt ? entryTitle(e) : e.right ? "That's right" : "Not this time"),
      e.kind !== "part" && entryLines(e), !e.opt && p("note", h("b", {}, e.kind === "part" ? (e.right && e.tries > 1 ? "Second time. " : "") : e.right ? "You worked it out. " : "Here's how it works out. "), t.method),
      e.kind === "part" && entryLines(e), changes(total(e.lines)), precedent(e),
      last && h("div", { class: "lesson" }, h("h2", {}, "What's behind it"), p(null, u.lesson[e.lv])),
      e.why && p("soft", `Your reason: “${e.why}”`),
      bridging && [h("h2", {}, E.ending(state.world).title), p("story", E.ending(state.world).text)],
      n === 2 && !state.round && p("echo", "One thing to know. Now and then something goes wrong here, and there won't be time to study. It'll always be about something you've already learned."),
      E.tech(e.id) && newlyProven(e) && projectsOf(e.id).length > 0 && h("div", {}, h("h2", { class: "small" }, "Something to try for real"), h("ul", { class: "projects" }, projectsOf(e.id).map(project))),
      visitCard(), tomorrow()
    ];
  }

  function tomorrow() {
    const ch = E.next(state, today(), true), hd = E.headline(state, ch);
    if (!ch) return [h("div", { class: "next" }, h("h2", { class: "small" }, "That was all of spring"), p(null, "Everything here is built. Summer isn't written yet."), h("div", { class: "row" }, h("a", { class: "button main", href: "#valley" }, "Look back over it")))];
    const free = ch.kind === "part" && !ch.part && state.active === ch.id && !E.of(state, ch.id).length;
    return [h("div", { class: "next" }, h("h2", { class: "small" }, "Tomorrow"), p(null, ch.kind === "choose" ? hd.teaser : ch.kind === "quiet" ? hd.teaser : [h("b", {}, hd.title + ". "), hd.teaser]),
      h("div", { class: "row", style: "margin-top:14px" }, ch.kind === "choose" ? go("Choose what's next", () => { tonight = "choose"; render(); }, "") : ch.kind !== "quiet" && E.ideasFor(state, ch).length > 0 && go("Study for tomorrow", () => { tonight = "study"; send({ do: "study" }); }, ""), h("a", { class: "button", href: "#valley" }, "See your valley"), free && go("Change your mind", async () => { tonight = "choose"; await send({ do: "unchoose" }); }, "quiet"))),
      p("soft", "The next challenge opens at midnight. Come back whenever you like: the valley waits for you.")];
  }

  function springOver() {
    const e = E.ending(state.world);
    return [p("when", "The end of spring"), heading(e.title), p("story", e.text), p("story", "Everything in spring's tree is built. Summer isn't written yet."), h("div", { class: "lesson" }, h("h2", {}, "Your spring"), p(null, soFar())), startAgain()];
  }
  function startAgain() {
    return h("form", { onsubmit: e => { e.preventDefault(); const l = picked(e.target); location.hash = "#today"; send({ do: "again", level: l }); } }, h("h2", {}, "Play spring again"), p("soft", "The same valley with new numbers, or a different level. This one is kept as it is."), h("div", { style: "margin-top:12px" }, levelCards(state.level)), h("div", { class: "row" }, h("button", { type: "submit" }, "Begin spring again")));
  }
  function soFar() {
    const y = E.played(state), b = E.builtTechs(state).length, blind = y.filter(e => e.mode === "blind").length, sudden = y.filter(e => e.kind === "trouble").length;
    return `${many(y.length, "challenge")}. ${many(b, "thing")} built. ${blind ? many(blind, "challenge") + " gone into blind" : "None gone into blind"}${sudden ? `, and trouble came ${sudden === 1 ? "once" : sudden === 2 ? "twice" : sudden + " times"}` : ""}.`;
  }

  // ---------------- research: what leads to what ----------------
  const SPOT = { bridge: [0, .5], fields: [0, 2], clock: [0, 3.5], spring: [0, 5], pulley: [1, 0], lime: [1, 1], seed: [1, 2], code: [1, 3], survey: [1, 4], well: [1, 5], store: [2, 2], levee: [2, 4.5] };
  const STATUS = { broken: "Broken", proven: "Built and tested", built: "Built", active: "Working on it", open: "Ready to start", closed: "Not yet" };
  function research() {
    const lv = E.LEVEL_KEYS[state.level][0], b = E.builtTechs(state).length, canChoose = !state.now && E.next(state, today(), isLocked())?.kind === "choose";
    if (!looked || !E.tech(looked)) looked = state.active && E.tech(state.active) ? state.active : E.open(state)[0] || "bridge";
    const t = E.tech(looked), st = E.status(state, looked), ch = E.builtTechs(state).some(x => x.id === looked) ? E.unit(looked) : null;
    const rows = 6, X = c => c * 100 / 3, wires = s("svg", { viewBox: `0 0 300 ${rows * 60}`, preserveAspectRatio: "none", "aria-hidden": "true" }, E.techs().flatMap(x => x.needs.map(n => { const [c0, r0] = SPOT[n], [c1, r1] = SPOT[x.id], x0 = c0 * 100 + 86, x1 = c1 * 100 + 14, y0 = (r0 + .5) * 60, y1 = (r1 + .5) * 60, on = E.proven(state, n);
      return s("path", { d: c1 - c0 > 1 ? `M${x0} ${y0} C${x0 + 24} ${y0} ${x0 + 6} ${y1} ${x0 + 30} ${y1} L${x1} ${y1}` : `M${x0} ${y0} C${x0 + 16} ${y0} ${x1 - 16} ${y1} ${x1} ${y1}`, class: on ? "on" : "" }); })));
    return [
      heading("Research"),
      p("story", state.begun ? `${b} of ${E.techs().length} built this spring. ` : "", "Pick anything to see what it teaches. You can build on something once it's been tested: when trouble comes and you know what to do, or when you've worked out its last step blind, first time."),
      h("div", { class: "tree", role: "group", "aria-label": "Spring's technologies", style: `--rows:${rows}` }, wires, E.techs().map(x => { const [c, r] = SPOT[x.id], z = E.status(state, x.id);
        return h("button", { class: "tech " + z, id: "t-" + x.id, "aria-pressed": String(looked === x.id), style: `left:${X(c)}%;top:${r / rows * 100}%`, onclick: () => { looked = x.id; render({ focus: false }); $("t-" + x.id).focus({ preventScroll: true }); $("about").scrollIntoView({ block: "nearest", behavior: "smooth" }); } }, h("b", {}, x.name), h("small", {}, STATUS[z])); })),
      h("div", { class: "lesson", id: "about", "aria-live": "polite" }, h("h2", {}, t.name), p("soft", `${Y.branches[t.branch]} · ${STATUS[st]}`),
        E.LEVELS.filter(l => l === (state.levels[t.id] || state.level) || !state.begun).map(l => p(null, `${level(l).name}: ${t[l]}.`)),
        st === "closed" && p(null, `First: ${t.needs.filter(n => !E.proven(state, n)).map(n => E.nameOf(n) + (E.isBuilt(state, n) ? " (built, but not tested yet)" : "")).join(", and ")}.`),
        st === "open" && canChoose && h("div", { class: "row" }, go("Work on this", async () => { const later = isLocked(); location.hash = "#today"; const r = await send({ do: "choose", id: t.id }); if (r && !r.error && later) toast(`${t.name} it is. It starts tomorrow.`); })),
        ch && projectsOf(t.id).length > 0 && (st === "proven" ? h("ul", { class: "projects" }, projectsOf(t.id).map(project)) : p("soft", "There's something to try for real here, once it's been tested."))),
      p("soft", E.over(state) ? "Spring's last chapter is finished." : `Spring's last chapter opens when ${E.OPENS} of these are built. You don't need all ${E.techs().length}.`),
      E.over(state) && startAgain(),
      h("section", {}, h("h2", {}, "Later in the year"), p("soft", `These aren't written yet. Here's what's planned, at ${level(state.level).name.toLowerCase()} level.`),
        h("div", { class: "topics" }, Y.seasons.slice(1).map(x => h("details", {}, h("summary", {}, h("span", {}, h("b", {}, x.name), h("span", {}, x.text))), h("div", { class: "inside" }, h("dl", { class: "plan" }, x.tech.map(a => h("div", {}, h("dt", {}, a[1]), h("dd", {}, a[5 + E.LEVELS.indexOf(state.level)] + ".")))))))))
    ];
  }

  // ---------------- your valley ----------------
  function valley() {
    const y = E.played(state), list = [...y].reverse(), few = allLog ? list : list.slice(0, 12);
    return [
      heading("Your valley"),
      y.length ? p("story", soFar(), " Pick one to see what it changed.") : p("story", "Nothing here is your doing yet. Once you've built something it shows up in the picture, and its story is kept here."),
      !y.length && h("div", { class: "row" }, h("a", { class: "button main", href: "#today" }, "Go to today")),
      y.length > 0 && h("ol", { class: "log", reversed: true }, few.map(e => {
        const n = y.indexOf(e), on = openEntry === n, u = E.unit(e.id), t = on && E.askedIn(state, e);
        return h("li", {}, h("button", { "aria-expanded": String(on), id: "log-" + n, onclick: () => { openEntry = on ? null : n; render({ focus: false }); $("log-" + n)?.focus({ preventScroll: true }); if (innerWidth <= 860 && !on) scrollTo({ top: 0, behavior: "smooth" }); } }, h("b", {}, entryTitle(e)), h("span", {}, `Challenge ${n + 1} · ${e.kind === "trouble" ? "Trouble, " + low(E.nameOf(e.id)) : E.nameOf(e.id)}`)),
          on && h("div", { class: "more" }, entryLines(e), changes(total(e.lines)), t.given && p("soft", t.given), p(null, h("b", {}, t.q)), p(null, t.method), e.why && p("why", `Your reason: “${e.why}”`), precedent(e), e.kind === "part" && e.part === u.parts.length - 1 && p("soft", u.lesson[e.lv])));
      })),
      few.length < list.length && go(`Show all ${list.length}`, () => { allLog = true; render({ focus: false }); }, ""),
      state.notes.length > 0 && h("section", {}, h("h2", {}, "Notebook"), p("soft", "What you said to people, and what you thought. Only you can see this."), state.notes.map(n => { const v = AimVisits.find(x => x.id === n.id); return h("div", { class: "kept" }, h("h3", {}, v.title), p("soft", v.replies[n.reply][0]), p("why", n.text), n.later?.text && p("why", h("b", {}, "Later: "), n.later.text)); })),
      state.past.length > 0 && h("section", {}, h("h2", {}, "Earlier springs"), h("div", { class: "shelf" }, state.past.map(x => h("figure", {}, V.draw(x.world, { season, night: night(), still: true }), h("figcaption", {}, E.ending(x.world).title)))))
    ];
  }

  // ---------------- visits: somebody asks you something hard. Nothing here is marked. ----------------
  const DRAFT = "Draft: this hasn't been read over by a pastor yet.";
  function visitCard() {
    const v = E.visitDue(state), r = !v && E.revisitDue(state);
    if (!v && !r) return null;
    return h("div", { class: "visit" }, h("h2", { class: "small" }, v ? "Someone would like a word" : "A while ago, somebody asked you something"), p(null, v ? v.scene.at(-1) : AimVisits.find(x => x.id === r.id).later), h("div", { class: "row", style: "margin-top:12px" }, h("a", { class: "button", href: "#visit" }, v ? "Go and see them" : "Think about it again")));
  }
  function visit() {
    const due = E.visitDue(state), again = E.revisitDue(state), said = talk.id && state.notes.find(n => n.id === talk.id), leave = () => { talk = {}; location.hash = "#today"; };
    if (talk.id && said && talk.step === "after") {
      const v = AimVisits.find(x => x.id === talk.id), words = v[state.level];
      return [p("when", "Visit"), heading("Something to think it over with"), p("why", `You said: “${said.text}”`),
        v.replies.map(r => r).filter((r, i) => i === said.reply).map(r => h("blockquote", {}, p("soft", r[2]), p("story", r[3]), h("cite", {}, r[4], " · World English Bible"))),
        h("div", { class: "lesson" }, h("h2", {}, words.title), words.text.map(x => p(null, x))),
        h("details", { class: "others" }, h("summary", {}, "Passages for the other answers"), v.replies.filter((_, i) => i !== said.reply).map(r => h("blockquote", {}, p("soft", h("b", {}, r[0] + ". "), r[2]), p("story", r[3]), h("cite", {}, r[4])))),
        p("story", words.ask),
        h("div", { class: "row" }, go("Done", leave), go("Change what I said", () => { talk = { id: v.id, reply: said.reply, step: "say", text: said.text }; render(); }, "quiet")), p("soft", DRAFT)];
    }
    if (due || (talk.id && said && talk.step)) {
      const v = due || AimVisits.find(x => x.id === talk.id);
      if (talk.id !== v.id) talk = { id: v.id, step: "choose" };
      if (talk.step === "choose") return [p("when", "Visit"), heading(v.title), story(v.scene),
        h("form", { onsubmit: e => { e.preventDefault(); const r = picked(e.target); if (r == null) return toast("Pick one first."); talk.reply = Number(r); talk.step = "say"; render(); } }, cards("reply", "What do you do?", v.replies.map((r, i) => [i, r[0]]), { on: talk.reply }), h("div", { class: "row" }, h("button", { class: "main", type: "submit" }, "Do this"), go("Not today", leave, "quiet"))),
        p("soft", "There's no right answer marked here, and it doesn't change the valley.")];
      const box = h("textarea", { id: "say", maxLength: 1200, rows: 5, value: talk.text || "", oninput: e => { talk.text = e.target.value; } });
      return [p("when", v.title), heading(v.replies[talk.reply][0]), p("story", v.replies[talk.reply][1]),
        h("form", { onsubmit: async e => { e.preventDefault(); const r = await ask({ do: "visit", id: v.id, reply: talk.reply, text: box.value }).catch(() => null); if (!r) return toast("That didn't save. Try again."); if (r.error) return toast(r.error); state = r.state; talk.step = "after"; render(); } },
          h("label", { class: "above", htmlFor: "say" }, "What do you say? ", h("span", {}, "In your own words. Nobody will mark them.")), box,
          h("div", { class: "row" }, h("button", { class: "main", type: "submit" }, "Say it"), h("button", { type: "button", class: "quiet", onclick: () => { talk.step = "choose"; render(); } }, "Do something else")))];
    }
    if (again) {
      const v = AimVisits.find(x => x.id === again.id), box = h("textarea", { id: "say", maxLength: 1200, rows: 5 });
      return [p("when", v.title), heading("Would you say the same now?"), p("story", v.later), p("why", `Back then you said: “${again.text}”`),
        h("form", { onsubmit: async e => { e.preventDefault(); location.hash = "#today"; const r = await send({ do: "revisit", id: v.id, text: box.value }); if (r && !r.error) toast("Kept in your notebook."); } }, h("label", { class: "above", htmlFor: "say" }, "What would you say now? ", h("span", {}, "Leave it empty if you'd say the same.")), box, h("div", { class: "row" }, h("button", { class: "main", type: "submit" }, "Keep it"), go("Not today", leave, "quiet")))];
    }
    return [heading("Nobody's waiting"), p("story", "When someone wants to talk, you'll see it on the Today page."), h("div", { class: "row" }, h("a", { class: "button main", href: "#today" }, "Back to today"))];
  }

  // ---------------- settings ----------------
  const FILTERS = { until: ["Until today's challenge is done", "No feeds, Shorts or recommendations until then. Afterward, YouTube is as usual."], always: ["Always", "Keeps feeds, Shorts and recommendations away all day."], study: ["Only while I'm studying", "YouTube is as usual, except when you open a topic from here."], off: ["Never", "Leave YouTube alone, even while studying."] };
  function settings() {
    const has = inExtension || bridged, paused = state.pausedUntil > Date.now(), code = E.encode(state);
    const box = h("textarea", { class: "code", id: "mine", readOnly: true, value: code, onfocus: e => e.target.select() });
    const paste = h("textarea", { class: "code", id: "theirs", spellcheck: false });
    return [
      heading("Settings"),
      state.begun && h("section", {}, h("h2", {}, "Level"), p("soft", "Changing it takes effect with the next thing you start."), levelCards(state.level, async v => { await send({ do: "level", level: v }, { focus: false }); $("level-" + v)?.focus(); })),
      h("section", {}, h("h2", {}, "Keep YouTube quiet"),
        has ? [h("p", { class: "soft" }, "While you're studying a topic, search results and videos that aren't about it are held back too. You can always say yes to one."),
          h("fieldset", { class: "choices" }, h("legend", { class: "vh" }, "Keep YouTube quiet"), E.FILTERS.map(f => h("label", { class: "choice" }, h("input", { type: "radio", name: "filter", id: "f-" + f, value: f, checked: state.settings.filter === f, onchange: async () => { await send({ do: "filter", value: f }, { focus: false }); $("f-" + f)?.focus(); } }), h("span", {}, h("b", {}, FILTERS[f][0]), h("small", {}, FILTERS[f][1]))))),
          paused && h("div", { class: "row" }, h("span", {}, `Paused until ${new Date(state.pausedUntil).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`), h("button", { onclick: () => send({ do: "resume" }, { focus: false }) }, "Resume now"))]
          : h("p", {}, "This needs the extension. It hides feeds, Shorts and recommendations until today's challenge is done, and keeps YouTube on the topic while you study. ", getIt())),
      state.begun && h("section", {}, h("h2", {}, "Visits"), visitCards(state.visits ? "yes" : "no", async v => { await send({ do: "visits", on: v === "yes" }, { focus: false }); $("visits-" + v)?.focus(); })),
      h("section", {}, h("h2", {}, "Movement"),
        h("fieldset", { class: "choices" }, h("legend", { class: "vh" }, "Movement in the valley"), [[false, "Let the valley move", "People walk about, smoke drifts and the trees sway."], [true, "Keep it still", "A painting, and nothing else."]].map(([v, name, text]) => h("label", { class: "choice" }, h("input", { type: "radio", name: "still", id: "still-" + v, checked: state.settings.still === v, onchange: async () => { await send({ do: "still", value: v }, { focus: false }); $("still-" + v)?.focus(); } }), h("span", {}, h("b", {}, name), h("small", {}, text)))))),
      h("section", {}, h("h2", {}, "Take your valley with you"),
        h("p", { class: "soft" }, bridged ? "This page and the extension are sharing one valley. To use it in another browser, copy its code there." : "Your valley lives in this browser. To carry on in another one, or to move between the website and the extension, copy its code there."),
        h("label", { class: "above", htmlFor: "mine" }, "Your valley's code"), box,
        h("button", { onclick: async () => { try { await navigator.clipboard.writeText(code); toast("Copied."); } catch { box.focus(); box.select(); toast("Press Ctrl+C (or ⌘C) to copy it."); } } }, "Copy code"),
        h("label", { class: "above", htmlFor: "theirs", style: "margin-top:20px" }, "Bring one in"), paste,
        confirmButton("Load this valley", "Replace the valley here with this one?", async () => { const r = await send({ do: "load", code: paste.value }, { focus: false }); if (r && !r.error) { location.hash = "#valley"; toast("Loaded."); } }, () => paste.value.trim() ? "" : "Paste a code first.")),
      h("section", {}, h("h2", {}, "Start over"), h("p", { class: "soft" }, "Erases this valley and everything in it, and goes back to the beginning."),
        confirmButton("Erase my valley", "Erase it? This can't be undone.", async () => { const r = await send({ do: "erase", seed: Math.random().toString(36).slice(2, 10) }, { focus: false }); if (r && !r.error) { openTopics.clear(); looked = null; talk = {}; openEntry = null; location.hash = "#today"; } })),
      h("section", {}, h("h2", {}, "About"), h("p", { class: "soft" }, "Aim Daily has no account, no ads and no tracking. Your valley, your answers and anything you write never leave your browser unless you copy the code somewhere. It's for learning, so when something real is at stake (health, ice, snow, fire, electricity), follow local advice and call for help. Not affiliated with YouTube or Google."))
    ];
  }
  function confirmButton(label, question, yes, check) {
    const box = h("div", { class: "row", style: "margin-top:12px" });
    const rest = focus => { const b = h("button", { onclick: () => { const no = check?.(); if (no) return toast(no); const y = h("button", { class: "main", onclick: yes }, "Yes"); box.replaceChildren(h("span", {}, question), y, h("button", { onclick: () => rest(true) }, "No")); y.focus(); } }, label); box.replaceChildren(b); if (focus) b.focus(); };
    rest();
    return box;
  }

  // ---------------- putting it on the page ----------------
  function render({ focus = true } = {}) {
    view = VIEWS.includes(location.hash.slice(1)) ? location.hash.slice(1) : "today";
    if (view === "visit" && !state.visits) view = "today";
    for (const a of document.querySelectorAll("nav a")) a.toggleAttribute("aria-current", a.hash === "#" + view), a.hash === "#" + view && a.setAttribute("aria-current", "page");
    const lock = isLocked(), y = E.played(state), last = y.at(-1), ch = E.current(state, today());
    let body, slot = null, name = view, slow = false;
    if (view === "settings") body = settings();
    else if (view === "research") { body = research(); slot = E.isBuilt(state, looked) ? E.unit(looked).slot : null; }
    else if (view === "valley") { body = valley(); if (y[openEntry]) slot = E.unit(y[openEntry].id).slot; }
    else if (view === "visit") { body = visit(); name += talk.id + talk.step; }
    else if (!state.begun) { body = welcome(); name = "welcome"; }
    else if (lock && last) {
      const go = tonight === "study" && ch?.id && E.ideasFor(state, ch).length ? "study" : tonight === "choose" && ch?.kind === "choose" ? "choose" : null;
      body = go === "study" ? study(ch, true) : go ? choose() : done(last);
      name = "done" + go; slot = go === "study" ? E.unit(ch.id).slot : go ? null : E.unit(last.id).slot; slow = justDone && !go;
    }
    else if (!ch) { body = springOver(); name = "over"; }
    else if (ch.kind === "choose") { body = choose(); name = "choose"; }
    else {
      const phase = state.now?.phase || "brief";
      body = { brief, study, test, decide }[phase](ch);
      name = phase + ch.kind;
      slot = phase === "brief" && ch.kind === "part" ? null : E.unit(ch.id).slot; // the whole valley first, then the place it's about
    }
    justDone = false;
    $("main").replaceChildren(...body.flat(9).filter(x => x != null && x !== false));
    paint({ world: state.world, slot, slow });
    const key = [name, lock, y.length, state.round, state.active].join();
    if (key !== shown) {
      if (shown !== null) { if (innerWidth <= 860) $("side").scrollIntoView({ block: slow ? "end" : "start" }); if (slow || innerWidth > 860) scrollTo(0, 0); if (focus) $("main").querySelector("h1")?.focus({ preventScroll: true }); }
      shown = key;
    }
    document.title = view === "today" && state.begun && ch?.id && !lock ? `${titleOf(ch)} · Aim Daily` : "Aim Daily";
  }

  // ---------------- keeping up ----------------
  const refresh = async () => { try { const r = await ask({ do: "get" }); if (r?.state && JSON.stringify(r.state) !== JSON.stringify(state)) { state = r.state; if (!isTyping()) render({ focus: false }); } } catch {} };
  const isTyping = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) && view !== "settings" && !!document.activeElement.value;
  let day = today();
  setInterval(() => { if (today() !== day) { day = today(); tonight = null; if (state) render({ focus: false }); } }, 20000);
  addEventListener("hashchange", () => state && render());
  addEventListener("storage", e => { if (e.key === KEY && !bridged) refresh(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  if (inExtension) chrome.storage.onChanged.addListener(refresh);
  addEventListener("message", e => {
    if (e.source !== window || e.origin !== location.origin) return;
    if (e.data?.aimDaily === "answer") { waiting.get(e.data.id)?.(e.data.r); waiting.delete(e.data.id); }
    if (e.data?.aimDaily === "changed") refresh();
  });

  (async () => {
    // The first time the website meets the extension, whichever valley is further along becomes the one they share.
    let mine = null;
    if (bridged) { try { mine = JSON.parse(localStorage.getItem(KEY)); } catch {} }
    try { state = (await ask(mine ? { do: "offer", state: mine } : { do: "get" })).state; if (mine) localStorage.setItem(KEY + "Before", localStorage.getItem(KEY)), localStorage.removeItem(KEY); }
    catch { state = (await local({ do: "get" })).state; }
    render({ focus: false });
  })();
})();
