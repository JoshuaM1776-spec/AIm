// Aim — the learning record: every aim with something to show, newest first, with the time and
// videos behind it; for a plan's lesson (0.87) its plan, each step and whether you did it, how a Try
// went in your words, what you explained and the Final Challenge's outcome; for an older study session
// its topics and checks. Read-only; printable. Evidence only: no scores.

const BRAND = chrome.runtime.getManifest().name;
for (const n of document.querySelectorAll("[data-brand]")) n.textContent = BRAND;
const send = msg => chrome.runtime.sendMessage(msg).catch(() => null);
const STATUS = { demonstrated: ["Demonstrated", "strong"], partial: ["Developing", ""], needs_review: ["Needs review", ""], not_assessed: ["Not assessed", ""] };
const OUTCOME = { yes: "Found what you needed", partly: "Partly found it", no: "Didn't find it" };
const STATE = { active: "Current", paused: "Set aside", completed: "Completed" };
const KIND = { watch: "Watch", read: "Read", try: "Try", explain: "Explain", show: "Show it" };
const RESULT = { demonstrated: ["Demonstrated", "strong"], partly: ["Partly shown", ""], not_enough: ["Not yet", ""] };
let filter = "all";

function node(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.flat().filter(k => k != null && k !== false));
  return n;
}
const date = ts => (ts ? new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "");
const hours = sec => (sec >= 3600 ? `${(sec / 3600).toFixed(1)} h` : `${Math.round(sec / 60)} min`);

// A lesson: its plan, its steps (done, skipped or not yet), then the Final Challenge's outcome.
function lessonBlock(l) {
  return node("div", { className: "lesson" },
    l.plan ? node("div", { className: "eyebrow", textContent: [l.interest, l.plan].filter(Boolean).join(" · ") }) : null,
    node("ul", { className: "steps" }, l.steps.map(s => node("li", { className: s.done ? "done" : s.skipped ? "skipped" : "" },
      node("span", { className: "mark", ariaHidden: "true", textContent: s.done ? "✓" : s.skipped ? "–" : "" }),
      node("span", {}, node("b", { textContent: KIND[s.do] || "Step" }), ` ${s.title}`,
        s.skipped ? node("span", { className: "muted small", textContent: " · skipped" }) : null,
        s.note ? node("div", { className: "small note", textContent: `“${s.note}”` }) : null)))),
    l.explained.length ? node("p", { className: "small" }, node("b", { textContent: "Explained in your own words: " }), l.explained.join("; ")) : null,
    l.result ? node("div", { className: "project" },
      node("div", {}, node("span", { className: `pill ${RESULT[l.result.outcome]?.[1] || ""}`, textContent: RESULT[l.result.outcome]?.[0] || l.result.outcome }),
        node("span", { className: "muted small", textContent: ` Final Challenge · ${date(l.result.at)}` })),
      l.result.shown.length ? node("div", { className: "small", textContent: `What it showed: ${l.result.shown.join("; ")}` }) : null,
      l.result.answer ? node("div", { className: "small note", textContent: `“${l.result.answer}”` }) : null) : null);
}

function entryCard(e) {
  const st = e.study;
  return node("section", { className: "card entry" },
    node("h2", { textContent: e.lesson?.title || e.text }),
    node("div", { className: "meta", textContent: [STATE[e.state], e.state === "completed" ? date(e.endedAt) : `since ${date(e.startedAt)}`,
      e.usedSec >= 60 ? hours(e.usedSec) : null, e.videoCount ? `${e.videoCount} video${e.videoCount > 1 ? "s" : ""}` : null, e.outcome ? OUTCOME[e.outcome] : null].filter(Boolean).join(" · ") }),
    e.lesson ? lessonBlock(e.lesson) : null,
    st ? node("div", {},
      node("h3", { textContent: `Study session: ${st.title}` }),
      st.topics.map((t, i) => node("div", {},
        node("div", { className: "obj" }, node("b", { textContent: `${i + 1}. ${t.title}` }),
          node("span", { className: "muted small", textContent: t.check ? `checked ${date(t.check.at)}` : "not checked" })),
        t.check ? t.check.objectives.map(o => node("div", { className: "obj" },
          node("span", { className: `pill ${STATUS[o.status]?.[1] || ""}`, textContent: STATUS[o.status]?.[0] || o.status }), node("span", { textContent: o.text }))) : null)),
      st.apply ? node("div", { className: "project" },
        node("b", { textContent: `${st.apply.doneAt ? "You tried it" : "Put it into practice"}: ${st.apply.title}` }),
        node("div", { className: "small", textContent: st.apply.task }),
        st.apply.doneAt ? node("div", { className: "small" }, node("span", { className: "pill ok", textContent: `Done ${date(st.apply.doneAt)}` }), st.apply.note ? `“${st.apply.note}”` : null) : null) : null) : null,
    e.videos.length ? node("ul", { className: "vids" }, e.videos.map(v => node("li", { textContent: `${v.title || "Video"}${v.channel ? ` · ${v.channel}` : ""}` }))) : null);
}

async function render() {
  const r = await send({ type: "record" });
  const box = document.getElementById("record");
  if (!r) { box.replaceChildren(node("p", { className: "error", textContent: "Couldn't load your record. Reload this page." })); return; }
  const t = r.totals;
  const shown = r.entries.filter(e => filter === "all" || (filter === "lessons" ? e.lesson || e.study : e.state === "completed"));
  box.replaceChildren(
    node("div", { className: "totals" },
      [[t.targets, "Aims completed"], [hours(t.learningSec), "time on aims"], [t.lessonsDemonstrated, "lessons demonstrated"],
        [t.demonstrated, "ideas explained"], [t.projects, "things tried"], ...(t.topicsChecked ? [[t.topicsChecked, "study topics checked"]] : [])].map(([n, l]) => node("div", {}, node("b", { textContent: String(n) }), node("span", { textContent: l })))),
    node("div", { className: "filters no-print seg" }, [["all", "Everything"], ["lessons", "Lessons"], ["completed", "Completed"]].map(([k, l]) =>
      node("button", { type: "button", textContent: l, ariaPressed: String(filter === k), onclick: () => { filter = k; render(); } }))),
    ...(shown.length ? shown.map(entryCard) : [node("p", { className: "muted", textContent: r.entries.length ? "Nothing here yet." :
      "Nothing yet. Set an aim on YouTube; what you work on shows up here." })]),
    node("p", { className: "muted small", style: "margin-top:20px", textContent: "This is evidence, not a grade: what you did, in your own words. Checks and challenge outcomes come from what you wrote or said, nothing else." }));
}

document.getElementById("print").onclick = () => print();
render();
