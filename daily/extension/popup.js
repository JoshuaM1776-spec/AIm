// Aim Daily: the toolbar popup.
(async () => {
  const E = AimEngine, $ = id => document.getElementById(id);
  const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  const ask = m => chrome.runtime.sendMessage(m);
  const open = page => ask({ do: "open", page }).then(() => close());
  const clock = ms => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const night = matchMedia("(prefers-color-scheme: dark)").matches;

  async function show(state) {
    const at = { now: Date.now(), today: E.dateOf(Date.now()) }, d = E.nextDay(state), lock = E.locked(state, at.today), last = E.thisYear(state).at(-1);
    const today = lock && last ? E.dayById(last.id) : d, season = (today || E.days().at(-1)).season;
    document.documentElement.dataset.season = season;
    const svg = AimValley.draw(state.world, { season, night, still: state.settings.still });
    $("picture").replaceChildren(svg);
    AimValley.look(svg, lock ? today?.slot : null);

    const phase = state.now?.id === d?.id && !lock ? state.now?.phase : null;
    const go = async m => { await ask(m); open("today"); };
    const top = lock && last
      ? [h("p", { className: "when", textContent: "Done for today" }), h("h1", { textContent: today.decide.options.find(o => o.id === last.opt).label }), h("p", { className: "lead", textContent: d ? "Tomorrow: " + d.teaser : "That was the last day of the year." }),
        h("div", { className: "row" }, h("button", { className: "main", textContent: "See your valley", onclick: () => open("valley") }))]
      : d ? [h("p", { className: "when", textContent: `Today · Day ${E.number(d.id)} of ${E.days().length}` }), h("h1", { textContent: d.title }), h("p", { className: "lead", textContent: d.teaser }),
        h("div", { className: "row" }, ...(phase && phase !== "brief" ? [h("button", { className: "main", textContent: phase === "study" ? "Keep studying" : "Carry on", onclick: () => open("today") })]
          : [h("button", { className: "main", textContent: "Study up first", onclick: () => go({ do: "study" }) }), h("button", { textContent: "Go in blind", onclick: () => go({ do: "blind" }) })]))]
      : [h("p", { className: "when", textContent: "The year is over" }), h("h1", { textContent: E.ending(state.world).title }), h("div", { className: "row" }, h("button", { className: "main", textContent: "Open", onclick: () => open("today") }))];

    const f = E.filterFor(state, at), sd = f.mode === "strict" && E.dayById(state.session.id);
    const act = (text, m, cls = "") => h("button", { textContent: text, className: cls, onclick: async () => show((await ask(m)).state) });
    const line = f.paused ? [`YouTube is back to normal until ${clock(f.paused)}.`] : sd ? [h("b", { textContent: state.session.topic == null ? "Studying. " : "Studying " + sd.topics[state.session.topic].name.toLowerCase() + ". " }), "YouTube is keeping to today's topics."]
      : f.mode === "quiet" ? [h("b", { textContent: "YouTube is quiet. " }), state.settings.filter === "until" ? "Feeds and Shorts come back when today's challenge is done." : "Feeds, Shorts and recommendations are hidden."]
      : state.settings.filter === "off" ? ["The YouTube filter is off."] : ["YouTube is as usual."];
    const bottom = h("div", { className: "filter" }, h("p", {}, ...line),
      h("div", { className: "row" }, ...(f.paused ? [act("Resume now", { do: "resume" })] : [sd && act("Stop studying", { do: "session-end" }), f.mode !== "off" && act("Pause 15 min", { do: "pause", minutes: 15 }), f.mode !== "off" && !sd && act("Pause today", { do: "pause", minutes: "today" })]).filter(Boolean),
        h("button", { className: "quiet", textContent: "Settings", onclick: () => open("settings") })));
    $("main").replaceChildren(...top, bottom);
  }
  show((await ask({ do: "get" })).state);
})();
