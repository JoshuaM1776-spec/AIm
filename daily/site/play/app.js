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
  const KEY = "aimDaily";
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
  let state = null, view = "today", openEntry = null, wasNow = null, shown = null, answer = {}, drafted = "";
  const today = () => E.dateOf(Date.now());
  const isLocked = () => E.locked(state, today());

  async function send(m, { focus = true } = {}) {
    let r;
    try { r = await ask(m); } catch (e) { toast(inExtension ? "Aim Daily was updated. Reload this page." : e.message); return null; }
    if (r?.error) { toast(r.error); if (r.state) state = r.state; return r; }
    if (r?.state) { state = r.state; render({ focus }); }
    return r;
  }
  let toastTimer = 0;
  function toast(text) { $("toast").textContent = text; clearTimeout(toastTimer); toastTimer = setTimeout(() => { $("toast").textContent = ""; }, 6000); }

  // ---------------- the picture ----------------
  const root = document.documentElement, dark = matchMedia("(prefers-color-scheme: dark)");
  const night = () => root.dataset.theme === "dark" || (root.dataset.theme !== "light" && dark.matches);
  let svg = null, drawn = "";
  function paint({ world, season, slot, slow }) {
    root.dataset.season = season;
    const key = JSON.stringify([world, season, night(), state.settings.still]);
    if (key !== drawn) {
      const old = svg, next = V.draw(world, { season, night: night(), still: state.settings.still });
      $("picture").prepend(next);
      if (old) { next.aimBox = old.aimBox; if (slow) { V.look(next, old.aimSlot); old.classList.add("leaving"); setTimeout(() => old.remove(), 950); } else old.remove(); }
      $("picture").querySelectorAll("svg.leaving").forEach(o => { if (o !== old) o.remove(); });
      svg = next; drawn = key;
      const things = E.days().filter(d => world.built[d.slot]).map(d => d.decide.options.find(o => o.id === world.built[d.slot]).label);
      $("picture").setAttribute("aria-label", `The valley in ${season}${night() ? ", at night" : ""}. ${things.length ? "You can see: " + things.join("; ") + "." : "A river, fields, a village and mountains. Nothing here is your doing yet."}`);
      V.look(svg, svg === next && old ? old.aimSlot : slot);
    }
    if (svg.aimSlot !== slot) V.look(svg, slot, { slow: true });
    const m = $("meters"), have = m.children.length;
    if (!have) m.append(...E.METERS.map(k => h("div", {}, h("dt", {}, E.METER_NAMES[k], h("b", { "aria-hidden": "true" })), h("dd", {}, h("i"), h("span", { class: "vh" })))));
    E.METERS.forEach((k, i) => { const b = m.children[i]; b.querySelector("i").style.setProperty("--n", world[k]); b.querySelector("b").textContent = world[k]; b.querySelector("span").textContent = `${world[k]} out of 10`; });
  }
  new ResizeObserver(() => svg && V.look(svg, svg.aimSlot)).observe($("picture"));
  const repaint = () => { if (state) render({ focus: false }); };
  dark.addEventListener("change", repaint);
  new MutationObserver(repaint).observe(root, { attributes: true, attributeFilter: ["data-theme"] });

  // ---------------- shared pieces ----------------
  const cap = t => t[0].toUpperCase() + t.slice(1);
  const whenLine = d => `Day ${E.number(d.id)} of ${E.days().length} · ${cap(d.season)}${state.telling ? ` · Year ${state.telling + 1}` : ""}`;
  const youtubeUrl = t => "https://www.youtube.com/results?search_query=" + encodeURIComponent(t.search);
  const story = (d, extra) => [d.scene.map(p => h("p", { class: "story" }, p)), extra];
  const heading = t => h("h1", { tabIndex: -1, class: t.length > 60 ? "long" : null }, t);
  const total = lines => { const o = {}; for (const l of lines) for (const [k, n] of Object.entries(l.effects)) o[k] = (o[k] || 0) + n; return o; };
  function changes(effects) {
    const list = E.METERS.filter(k => effects[k]);
    return list.length ? h("ul", { class: "changes", "aria-label": "What changed" }, list.map(k => h("li", { class: effects[k] > 0 ? "up" : "down" }, icon(effects[k] > 0 ? UP : DOWN), `${E.METER_NAMES[k]} ${effects[k] > 0 ? "up" : "down"} ${Math.abs(effects[k])}`))) : null;
  }

  function topicList(d) {
    return h("div", { class: "topics" }, d.topics.map((t, i) => {
      const seen = state.now?.id === d.id && state.now.seen.includes(i);
      const tick = h("span", { class: "tick" + (seen ? " done" : "") }, seen && icon(TICK));
      return h("details", { open: openTopics.has(d.id + i), ontoggle: e => { openTopics[e.target.open ? "add" : "delete"](d.id + i); if (e.target.open && !(state.now?.seen || []).includes(i)) ask({ do: "seen", topic: i }).then(r => { if (r?.state) { state = r.state; tick.classList.add("done"); tick.replaceChildren(icon(TICK)); } }).catch(() => {}); } },
        h("summary", {}, tick, h("span", {}, h("b", {}, t.name), h("span", {}, t.q))),
        h("div", { class: "inside" }, h("p", {}, t.primer),
          h("div", { class: "links" },
            h("a", { class: "button", href: youtubeUrl(t), target: "_blank", rel: "noopener", onclick: () => { ask({ do: "session", topic: i }).then(r => { if (r?.state) state = r.state; }).catch(() => {}); } }, "Watch on YouTube"),
            h("a", { class: "button", href: "https://en.wikipedia.org/wiki/" + encodeURIComponent(t.read[1]).replace(/%2F/g, "/"), target: "_blank", rel: "noopener" }, "Read on Wikipedia"))));
    }));
  }
  const openTopics = new Set();
  const getIt = () => document.body.dataset.alone == null && h("a", { href: "../index.html#get" }, "Get the extension"); // data-alone: a copy of the app with no website around it

  // ---------------- today ----------------
  function brief(d) {
    const last = E.lastTime(state, d.id), opt = last && d.decide.options.find(o => o.id === last.opt);
    const first = !state.log.length;
    return [
      h("p", { class: "when" }, whenLine(d)), heading(d.title),
      first && h("p", { class: "echo" }, "You're the new steward of a high mountain valley: 212 people, one river, and a road that washed out last autumn. Until it's cleared, every day somebody brings you a problem. What you decide stays decided."),
      story(d, E.echoes(state, d).map(e => h("p", { class: "echo" }, e.text))),
      opt && h("p", { class: "echo" }, `Last time this happened, you chose: ${opt.label.toLowerCase()}. The numbers are new this year.`),
      h("div", { class: "row" }, h("button", { class: "main", onclick: () => send({ do: "study" }) }, "Study up first"), h("button", { onclick: () => send({ do: "blind" }) }, "Go in blind")),
      h("p", { class: "soft" }, `Worth knowing before you decide: ${d.topics.map(t => t.name.toLowerCase()).join(", ")}.`)
    ];
  }

  function study(d, ahead) {
    return [
      h("p", { class: "when" }, ahead ? `Tomorrow · Day ${E.number(d.id)}` : whenLine(d)), heading(ahead ? "Get ready for tomorrow" : "What to know first"),
      h("p", { class: "story" }, ahead ? d.teaser : "Three things that will help with this one. Open any you're not sure about: there's a short answer in each, and a search if you want more."),
      topicList(d),
      !inExtension && !bridged ? h("p", { class: "soft" }, "With the extension, YouTube stays on these topics while you study. ", getIt()) : state.settings.filter === "off" ? h("p", { class: "soft" }, "The YouTube filter is off. You can turn it on in ", h("a", { href: "#settings" }, "Settings"), ".") : h("p", { class: "soft" }, ahead ? "Follow a topic to YouTube, and it stays on these three." : "While you study, YouTube shows only what's about these topics."),
      h("div", { class: "row" }, ahead ? h("p", { class: "soft" }, "The day itself opens at midnight.") : h("button", { class: "main", onclick: () => send({ do: "ready" }) }, "I'm ready"),
        h("button", { class: "quiet", onclick: () => { if (ahead) { aheadOpen = false; send({ do: "back" }); } else send({ do: "back" }); } }, ahead ? "Back to today" : "Read the story again"))
    ];
  }
  let aheadOpen = false;

  function test(d) {
    const t = E.testFor(state, d), tried = state.now.tried, note = answer.id === d.id ? answer.note : "", again = tried.length > 0;
    let get, field;
    if (t.kind === "pick") {
      field = h("fieldset", { class: "choices" }, h("legend", { class: "vh" }), t.show.map(i => h("label", { class: "choice" }, h("input", { type: "radio", name: "answer", id: "a" + i, value: i, disabled: tried.includes(i) }), h("span", {}, t.options[i].t))));
      get = () => { const c = field.querySelector(":checked"); return c ? Number(c.value) : null; };
    } else if (t.kind === "number") {
      const input = h("input", { type: "text", inputMode: "decimal", id: "answer", autocomplete: "off" });
      field = h("div", { class: "number" }, h("label", { class: "vh", htmlFor: "answer" }, "Your answer"), input, h("span", {}, t.unit));
      get = () => input.value;
    } else if (t.kind === "order") {
      if (order.id !== d.id + state.telling) order = { id: d.id + state.telling, list: Array.isArray(tried.at(-1)) ? [...tried.at(-1)] : [...t.show] };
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
      answer = { id: d.id, note: "" };
      let r; try { r = await ask({ do: "answer", value }); } catch (err) { return toast(err.message); }
      if (r?.error) return toast(r.error);
      state = r.state; answer.note = r.note || ""; answer.kept = t.kind === "number" ? value : null;
      render({ focus: state.now?.phase !== "test" });
      if (state.now?.phase === "test") document.querySelector(".note.bad")?.scrollIntoView({ block: "nearest" });
    } }, field, h("div", { "aria-live": "polite" }, again && h("p", { class: "note bad", style: "margin-top:16px" }, h("b", {}, "Not quite. "), note, " One more try.")),
    h("div", { class: "row" }, h("button", { class: "main", type: "submit" }, again ? "Try again" : "Check")));
    if (answer.kept && again) form.querySelector("#answer").value = answer.kept;
    return [h("p", { class: "when" }, d.title), heading(t.q), t.givens && h("ul", { class: "givens" }, t.givens.map(x => h("li", {}, x))), form];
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

  function decide(d) {
    const t = E.testFor(state, d), r = state.now.test, last = E.lastTime(state, d.id);
    const why = h("textarea", { id: "why", maxLength: 280, value: drafted, oninput: e => { drafted = e.target.value; } });
    return [
      h("p", { class: "when" }, d.title), heading(d.decide.q),
      h("p", { class: "note" }, h("b", {}, r.right ? (r.tries > 1 ? "Right, second time. " : "Right. ") : "Here's how it works out. "), t.method),
      h("form", { onsubmit: async e => {
        e.preventDefault();
        const c = e.target.querySelector(":checked");
        if (!c) return toast("Pick one first.");
        const m = { do: "decide", option: c.value, why: why.value };
        drafted = "";
        await send(m);
      } }, h("fieldset", { class: "choices" }, h("legend", { class: "vh" }, d.decide.q), d.decide.options.map(o => h("label", { class: "choice" }, h("input", { type: "radio", name: "option", id: "o-" + o.id, value: o.id }), h("span", {}, h("b", {}, o.label), h("small", {}, o.detail), last?.opt === o.id && h("small", { class: "last" }, "What you chose last time"))))),
      h("div", { style: "margin-top:20px" }, h("label", { class: "above", htmlFor: "why" }, "Why? ", h("span", {}, "Optional. It's kept in your valley's story.")), why),
      h("div", { class: "row" }, h("button", { class: "main", type: "submit" }, "Decide")))
    ];
  }

  function entryLines(e) {
    const d = E.dayById(e.id), out = [];
    for (const l of e.lines) {
      if (l.from === "test") out.push(h("p", { class: "soft" }, "Getting the question right helped: ", E.METERS.filter(k => l.effects[k]).map(k => `${E.METER_NAMES[k].toLowerCase()} up ${l.effects[k]}`).join(", "), "."));
      else if (l.from === "earlier") out.push(h("p", { class: "soft" }, "From before: " + l.text));
      else out.push(h("p", { class: l.from === "choice" ? "story" : "echo" }, l.text));
    }
    return { d, out, opt: d.decide.options.find(o => o.id === e.opt) };
  }

  function done(e) {
    const { d, out, opt } = entryLines(e), n = E.nextDay(state);
    return [
      h("p", { class: "when" }, `${d.title} · Done for today`), heading(opt.label), out, changes(total(e.lines)),
      h("div", { class: "lesson" }, h("h2", {}, "What's behind it"), h("p", {}, d.lesson)),
      e.why && h("p", { class: "soft" }, `Your reason: “${e.why}”`),
      n && h("div", { class: "next" }, h("h3", {}, "Tomorrow"), h("p", {}, n.teaser),
        h("div", { class: "row", style: "margin-top:14px" }, h("button", { onclick: () => { aheadOpen = true; send({ do: "study" }); } }, "Study for tomorrow"), h("a", { class: "button", href: "#valley" }, "See your valley"))),
      n && h("p", { class: "soft" }, "The next day opens at midnight. If you miss one, the valley waits for you.")
    ];
  }

  function yearEnd() {
    const e = E.ending(state.world), last = E.thisYear(state).at(-1), just = state.last === today();
    return [
      h("p", { class: "when" }, `The end of year ${state.telling + 1}`), heading(e.title), just && last && entryLines(last).out,
      h("p", { class: "story" }, e.text),
      h("div", { class: "lesson" }, h("h2", {}, "The year in numbers"), h("p", {}, yearLine())),
      h("p", { class: "story" }, "You can begin the year again whenever you like. The same problems come back with new numbers, and you'll see what you chose last time. This valley is kept as it is."),
      h("div", { class: "row" }, h("button", { class: "main", onclick: () => send({ do: "again" }) }, "Begin the year again"), h("a", { class: "button", href: "#valley" }, "Look back over it"))
    ];
  }
  function yearLine() {
    const y = E.thisYear(state), right = y.filter(e => e.right).length, blind = y.filter(e => e.mode === "blind").length;
    return `${y.length} ${y.length === 1 ? "decision" : "decisions"} made, ${right} ${right === 1 ? "question" : "questions"} worked out, and ${blind ? `${blind} ${blind === 1 ? "day" : "days"} gone into blind` : "not one day gone into blind"}.`;
  }

  // ---------------- your valley ----------------
  function valley() {
    const y = E.thisYear(state);
    return [
      heading("Your valley"),
      y.length ? h("p", { class: "story" }, yearLine(), " Pick a day to see what it changed.") : h("p", { class: "story" }, "Nothing here is your doing yet. Once you've finished a day, what you decided shows up in the picture, and its story is kept here."),
      !y.length && h("div", { class: "row" }, h("a", { class: "button main", href: "#today" }, "Go to today")),
      y.length > 0 && h("ol", { class: "log", reversed: true }, [...y].reverse().map(e => {
        const { d, out, opt } = entryLines(e), on = openEntry === e.id;
        return h("li", {}, h("button", { "aria-expanded": String(on), id: "log-" + e.id, onclick: () => { openEntry = on ? null : e.id; render({ focus: false }); $("log-" + e.id)?.focus({ preventScroll: true }); if (innerWidth <= 860 && !on) scrollTo({ top: 0, behavior: "smooth" }); } }, h("b", {}, opt.label), h("span", {}, `Day ${E.number(e.id)} · ${d.title}`)),
          on && h("div", { class: "more" }, out, changes(total(e.lines)), e.why && h("p", { class: "why" }, `Your reason: “${e.why}”`), h("p", { class: "soft" }, `${e.mode === "blind" ? "You went in blind" : "You studied first"}, and ${e.right ? (e.tries > 1 ? "worked out the question on the second try" : "got the question right first time") : "the question got away from you"}.`), h("p", { class: "soft" }, d.lesson)));
      })),
      state.past.length > 0 && h("section", {}, h("h2", {}, "Earlier years"), h("div", { class: "shelf" }, state.past.map(p => {
        const pic = V.draw(p.world, { season: "winter", night: night(), still: true }), e = E.ending(p.world);
        return h("figure", {}, pic, h("figcaption", {}, `Year ${p.t + 1}: ${e.title}`));
      })))
    ];
  }

  // ---------------- settings ----------------
  const FILTERS = { until: ["Until today's challenge is done", "No feeds, Shorts or recommendations until then. Afterward, YouTube is as usual."], always: ["Always", "Keeps feeds, Shorts and recommendations away all day."], study: ["Only while I'm studying", "YouTube is as usual, except when you open a topic from here."], off: ["Never", "Leave YouTube alone, even while studying."] };
  function settings() {
    const has = inExtension || bridged, paused = state.pausedUntil > Date.now(), code = E.encode(state);
    const box = h("textarea", { class: "code", id: "mine", readOnly: true, value: code, onfocus: e => e.target.select() });
    const paste = h("textarea", { class: "code", id: "theirs", spellcheck: false });
    return [
      heading("Settings"),
      h("section", {}, h("h2", {}, "Keep YouTube quiet"),
        has ? [h("p", { class: "soft" }, "While you're studying a topic, search results and videos that aren't about it are held back too. You can always say yes to one."),
          h("fieldset", { class: "choices" }, h("legend", { class: "vh" }, "Keep YouTube quiet"), E.FILTERS.map(f => h("label", { class: "choice" }, h("input", { type: "radio", name: "filter", id: "f-" + f, value: f, checked: state.settings.filter === f, onchange: async () => { await send({ do: "filter", value: f }, { focus: false }); $("f-" + f)?.focus(); } }), h("span", {}, h("b", {}, FILTERS[f][0]), h("small", {}, FILTERS[f][1]))))),
          paused && h("div", { class: "row" }, h("span", {}, `Paused until ${new Date(state.pausedUntil).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}.`), h("button", { onclick: () => send({ do: "resume" }, { focus: false }) }, "Resume now"))]
          : h("p", {}, "This needs the extension. It hides feeds, Shorts and recommendations until today's challenge is done, and keeps YouTube on the topic while you study. ", getIt())),
      h("section", {}, h("h2", {}, "Movement"),
        h("fieldset", { class: "choices" }, h("legend", { class: "vh" }, "Movement in the valley"), [[false, "Let the valley move", "People walk about, smoke drifts and the trees sway."], [true, "Keep it still", "A painting, and nothing else."]].map(([v, name, text]) => h("label", { class: "choice" }, h("input", { type: "radio", name: "still", id: "still-" + v, checked: state.settings.still === v, onchange: async () => { await send({ do: "still", value: v }, { focus: false }); $("still-" + v)?.focus(); } }), h("span", {}, h("b", {}, name), h("small", {}, text)))))),
      h("section", {}, h("h2", {}, "Take your valley with you"),
        h("p", { class: "soft" }, bridged ? "This page and the extension are sharing one valley. To use it in another browser, copy its code there." : "Your valley lives in this browser. To carry on in another one, or to move between the website and the extension, copy its code there."),
        h("label", { class: "above", htmlFor: "mine" }, "Your valley's code"), box,
        h("button", { onclick: async () => { try { await navigator.clipboard.writeText(code); toast("Copied."); } catch { box.focus(); box.select(); toast("Press Ctrl+C (or ⌘C) to copy it."); } } }, "Copy code"),
        h("label", { class: "above", htmlFor: "theirs", style: "margin-top:20px" }, "Bring one in"), paste,
        confirmButton("Load this valley", "Replace the valley here with this one?", async () => { const r = await send({ do: "load", code: paste.value }, { focus: false }); if (r && !r.error) { location.hash = "#valley"; toast("Loaded."); } }, () => paste.value.trim() ? "" : "Paste a code first.")),
      h("section", {}, h("h2", {}, "Start over"), h("p", { class: "soft" }, "Erases this valley and everything in it, and goes back to day one."),
        confirmButton("Erase my valley", "Erase it? This can't be undone.", async () => { const r = await send({ do: "erase", seed: Math.random().toString(36).slice(2, 10) }, { focus: false }); if (r && !r.error) { openTopics.clear(); location.hash = "#today"; } })),
      h("section", {}, h("h2", {}, "About"), h("p", { class: "soft" }, "Aim Daily has no account, no ads and no tracking. Your valley, your answers and your reasons never leave your browser unless you copy the code somewhere. It's for learning, so when something real is at stake (health, ice, snow, fire, electricity), follow local advice and call for help. Not affiliated with YouTube or Google."))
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
    view = ["valley", "settings"].includes(location.hash.slice(1)) ? location.hash.slice(1) : "today";
    for (const a of document.querySelectorAll("nav a")) a.toggleAttribute("aria-current", a.hash === "#" + view), a.hash === "#" + view && a.setAttribute("aria-current", "page");
    const d = E.nextDay(state), lock = isLocked(), last = E.thisYear(state).at(-1);
    let body, slot = null, season = (d || E.days().at(-1)).season, slow = false;
    if (view === "settings") body = settings();
    else if (view === "valley") { body = valley(); const e = E.thisYear(state).find(x => x.id === openEntry); if (e) slot = E.dayById(e.id).slot; if (lock && last) season = E.dayById(last.id).season; }
    else if (lock && last && !(aheadOpen && d)) { body = d ? done(last) : yearEnd(); slot = d ? E.dayById(last.id).slot : null; season = E.dayById(last.id).season; slow = wasNow === last.id; }
    else if (!d) body = yearEnd();
    else {
      const phase = state.now?.id === d.id ? state.now.phase : "brief";
      body = phase === "brief" ? brief(d) : phase === "study" ? study(d, lock) : phase === "test" ? test(d) : decide(d);
      if (lock && phase === "brief") body = study(d, true);
      slot = phase === "brief" && !lock ? null : d.slot; // the whole valley first, then the place the day is about
      if (!lock) wasNow = d.id;
    }
    $("main").replaceChildren(...body.flat(9).filter(x => x != null && x !== false));
    paint({ world: state.world, season, slot, slow });
    const key = [view, lock, d?.id, state.now?.phase, aheadOpen].join();
    if (key !== shown) {
      if (shown !== null) { if (innerWidth <= 860) $("side").scrollIntoView({ block: slow ? "end" : "start" }); if (slow || innerWidth > 860) scrollTo(0, 0); if (focus) $("main").querySelector("h1")?.focus({ preventScroll: true }); }
      shown = key;
    }
    document.title = view === "today" && d && !lock ? `${d.title} · Aim Daily` : "Aim Daily";
  }

  // ---------------- keeping up ----------------
  const refresh = async () => { try { const r = await ask({ do: "get" }); if (r?.state && JSON.stringify(r.state) !== JSON.stringify(state)) { state = r.state; if (!isTyping()) render({ focus: false }); } } catch {} };
  const isTyping = () => /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName) && view !== "settings" && !!document.activeElement.value;
  let day = today();
  setInterval(() => { if (today() !== day) { day = today(); aheadOpen = false; if (state) render({ focus: false }); } }, 20000);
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
