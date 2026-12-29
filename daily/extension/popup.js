// Aim Daily: the toolbar popup.
(async () => {
  const E = AimEngine, $ = id => document.getElementById(id);
  const h = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.filter(Boolean)); return n; };
  const ask = m => chrome.runtime.sendMessage(m);
  const open = page => ask({ do: "open", page }).then(() => close());
  const clock = ms => new Date(ms).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const night = matchMedia("(prefers-color-scheme: dark)").matches;

  async function show(state) {
    const at = { now: Date.now(), today: E.dateOf(Date.now()) }, lock = E.locked(state, at.today), last = E.played(state).at(-1), ch = E.current(state, at.today), hd = E.headline(state, ch);
    const svg = AimValley.draw(state.world, { season: "spring", night, still: state.settings.still });
    $("picture").replaceChildren(svg);
    AimValley.look(svg, lock && last ? E.unit(last.id).slot : null);

    const go = async m => { await ask(m); open("today"); }, p = (className, textContent) => h("p", { className, textContent }), row = (...kids) => h("div", { className: "row" }, ...kids);
    const main = (textContent, onclick) => h("button", { className: "main", textContent, onclick }), n = E.count(state);
    const begun = state.now && state.now.phase !== "brief";
    const top = !state.begun ? [p("when", "Aim Daily"), h("h1", { textContent: "You're the new steward" }), p("lead", "A mountain valley, 212 people, and one challenge a day."), row(main("Begin", () => open("today")))]
      : lock && last ? [p("when", `Challenge ${n} · Done for today`), h("h1", { textContent: hd ? "Tomorrow" : "Spring is over" }), p("lead", !hd ? "Everything here is built. Summer isn't written yet." : ch.id ? `${hd.title}. ${hd.teaser}` : hd.teaser), row(main("See your valley", () => open("valley")))]
      : !hd ? [p("when", "The end of spring"), h("h1", { textContent: E.ending(state.world).title }), row(main("Open", () => open("today")))]
      : [p("when", ch.kind === "trouble" ? "Trouble" : `Today · Challenge ${n + 1}`), h("h1", { textContent: hd.title }), p("lead", hd.teaser),
        begun ? row(main(state.now.phase === "study" ? "Keep studying" : "Carry on", () => open("today")))
          : ch.kind === "choose" || ch.kind === "trouble" ? row(main(ch.kind === "choose" ? "Choose" : "Go and see", () => open("today")))
          : row(main("Study up first", () => go({ do: "study" })), h("button", { textContent: "Go in blind", onclick: () => go({ do: "blind" }) }))];

    const f = E.filterFor(state, at), sd = f.mode === "strict" && E.youtube(state, at).study;
    const act = (text, m, cls = "") => h("button", { textContent: text, className: cls, onclick: async () => show((await ask(m)).state) });
    const line = f.paused ? [`YouTube is back to normal until ${clock(f.paused)}.`] : sd ? [h("b", { textContent: state.session.topic == null ? "Studying. " : "Studying " + sd.topics[state.session.topic].name.toLowerCase() + ". " }), "YouTube is keeping to the topic."]
      : f.mode === "quiet" ? [h("b", { textContent: "YouTube is quiet. " }), state.settings.filter === "until" ? "Feeds and Shorts come back when today's challenge is done." : "Feeds, Shorts and recommendations are hidden."]
      : state.settings.filter === "off" ? ["The YouTube filter is off."] : ["YouTube is as usual."];
    const bottom = h("div", { className: "filter" }, h("p", {}, ...line),
      h("div", { className: "row" }, ...(f.paused ? [act("Resume now", { do: "resume" })] : [sd && act("Stop studying", { do: "session-end" }), f.mode !== "off" && act("Pause 15 min", { do: "pause", minutes: 15 }), f.mode !== "off" && !sd && act("Pause today", { do: "pause", minutes: "today" })]).filter(Boolean),
        h("button", { className: "quiet", textContent: "Settings", onclick: () => open("settings") })));
    $("main").replaceChildren(...top, bottom);
  }
  show((await ask({ do: "get" })).state);
})();
