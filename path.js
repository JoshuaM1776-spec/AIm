// Aim — a learning plan (0.72; a "path" in the code): an interest and the goal behind it, laid out in
// order. Progress is lessons demonstrated (a percent of the whole plan, and what's left to the next checkpoint). The unit you're
// on shows its detailed lessons; steps outside Aim (a medical, a written test) sit where they fall,
// marked done by you. Without ?id: every plan you have.

const BRAND = chrome.runtime.getManifest().name;
for (const n of document.querySelectorAll("[data-brand]")) n.textContent = BRAND;
const send = msg => chrome.runtime.sendMessage(msg).catch(() => null);
const $ = id => document.getElementById(id);
const id = new URLSearchParams(location.search).get("id");
function node(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.flat().filter(k => k != null && k !== false));
  return n;
}
function toast(msg) {
  const t = $("toast"); t.textContent = msg; t.style.display = "block";
  clearTimeout(toast.timer); toast.timer = setTimeout(() => (t.style.display = "none"), 3000);
}
const btn = (label, cls, onclick) => node("button", { className: `btn ${cls}`.trim(), type: "button", textContent: label, onclick });
const progressLine = pr => !pr ? "No plan yet" : [`${pr.percent}% of the plan${pr.measure ? ` · ${pr.measure}` : ""}`,
  pr.next ? (pr.next.outside ? `Next checkpoint: ${pr.next.title} (outside Aim)` : `${pr.next.left} lesson${pr.next.left === 1 ? "" : "s"} to the end of: ${pr.next.title}`) : "Every unit done"];

// Your week (0.80): how much time, which days, and the next steps laid on them from today. A day
// you miss rolls forward; there are no streaks.
const WEEK_CHOICES = [[30, "30 min"], [60, "1 hour"], [120, "2 hours"], [180, "3 hours"], [300, "5 hours"]];
const WEEK_DAYS = [[1, "Mon"], [2, "Tue"], [3, "Wed"], [4, "Thu"], [5, "Fri"], [6, "Sat"], [0, "Sun"]];
const DOW = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const KIND = { watch: "Watch", read: "Read", try: "Try", explain: "Explain", show: "Show it" };
let weekEditing = false;
// A day's steps by lesson: "Lesson 1: Read, Try · Lesson 2: Watch".
function dayWhat(d) {
  const by = [];
  for (const s of d.steps) { let g = by.find(x => x.n === s.n); if (!g) by.push(g = { n: s.n, kinds: [] }); g.kinds.push(KIND[s.do] || "Watch"); }
  return by.map(g => `Lesson ${g.n}: ${g.kinds.join(", ")}`).join(" · ");
}
function weekSection(path, wk) {
  const sec = node("section", { className: "week", ariaLabel: "Your week" });
  if (weekEditing || !path.week) {
    const draft = { minutes: path.week?.minutes || 60, days: [...(path.week?.days || [1, 3, 6])] };
    const draw = () => sec.replaceChildren(
      node("h2", { textContent: "Your week" }),
      node("p", { className: "muted", textContent: "How much time a week, and which days. Aim lays the next steps on them; a day you miss rolls forward." }),
      node("div", { className: "chips", role: "group", ariaLabel: "Time a week" }, ...WEEK_CHOICES.map(([m, t]) =>
        node("button", { type: "button", className: "chip", textContent: t, ariaPressed: String(draft.minutes === m), onclick: () => { draft.minutes = m; draw(); } }))),
      node("div", { className: "chips", role: "group", ariaLabel: "Days" }, ...WEEK_DAYS.map(([d, t]) =>
        node("button", { type: "button", className: "chip", textContent: t, ariaPressed: String(draft.days.includes(d)),
          onclick: () => { draft.days = draft.days.includes(d) ? draft.days.filter(y => y !== d) : [...draft.days, d]; draw(); } }))),
      node("div", { className: "row" },
        btn("Save my week", "", async () => {
          if (!draft.days.length) return toast("Pick at least one day.");
          const r = await send({ type: "path-week", id, week: draft });
          if (r?.result !== "applied") return toast(r?.message || "Couldn't save that.");
          weekEditing = false; render();
        }),
        path.week ? btn("No schedule", "text", async () => { await send({ type: "path-week", id, week: null }); weekEditing = false; render(); }) : null,
        path.week ? btn("Cancel", "text", () => { weekEditing = false; render(); }) : null));
    draw();
    return sec;
  }
  const w = path.week;
  const line = `${WEEK_CHOICES.find(c => c[0] === w.minutes)?.[1] || `${w.minutes} min`} a week · ${WEEK_DAYS.filter(d => w.days.includes(d[0])).map(d => d[1]).join(", ")}`;
  sec.append(node("div", { className: "week-head" }, node("h2", { textContent: "Your week" }), node("span", { className: "muted", textContent: line }), btn("Change", "text", () => { weekEditing = true; render(); })),
    wk?.days?.length ? node("ol", { className: "days" }, ...wk.days.map(d => node("li", { className: d.today ? "today" : "" },
      node("b", { textContent: d.today ? "Today" : DOW[d.dow] }),
      node("span", { textContent: `${d.minutes} min` }),
      node("span", { className: "what", textContent: dayWhat(d) }))))
      : node("p", { className: "muted", textContent: "Nothing laid out yet: when the next lessons are written, they go on your days." }));
  return sec;
}

async function begin(lesson) {
  const r = await send({ type: "path-lesson-begin", id, lessonId: lesson.id });
  if (!r || r.result !== "applied") return toast(r?.message || "Couldn't start that. Try again.");
  location.href = r.url;
}
async function resume(aimId) {
  const r = await send({ type: "purpose-resume", id: aimId });
  if (!r || r.result !== "applied") return toast(r?.message || "Couldn't pick that up. Try again.");
  location.href = r.url;
}
// Draft the plan, or the next lessons, on Aim's server (signed in).
async function draft(label) {
  $("page").append(node("p", { className: "muted", textContent: label }));
  const ctx = await send({ type: "path-context", id });
  let r;
  try { r = await chrome.runtime.sendMessage({ type: "plus-call", task: "path-plan", input: ctx }); } catch { r = null; }
  if (!r || r.error) { toast(r?.error || "Couldn't draft that just now. Try again."); return render(); }
  await send({ type: "path-plan-save", id, plan: r });
  render();
}

async function render() {
  const page = $("page");
  if (!id) return renderList(page);
  const r = await send({ type: "path-get", id });
  if (!r || r.result !== "applied") return page.replaceChildren(node("p", { className: "error", textContent: r?.message || "Couldn't load this plan." }), node("a", { href: "path.html", textContent: "Learning plans" }));
  const { path, progress: pr, week: wk } = r;
  document.title = `${path.plan?.title || path.goal} · ${BRAND}`;
  const head = node("section", { className: "path-head" },
    node("div", { className: "eyebrow", textContent: path.interest }),
    node("h1", { textContent: path.plan?.title || path.goal }),
    path.plan?.scope ? node("p", { className: "lede", textContent: path.plan.scope }) : null,
    node("div", { className: "progress" }, node("div", { className: "bar", ariaHidden: "true" }, node("i", { style: `width:${pr?.percent || 0}%` })),
      node("div", { className: "line" }, ...[].concat(progressLine(pr)).map(t => node("span", { textContent: t })))),
    path.plan?.confirm ? node("p", { className: "confirm", textContent: path.plan.confirm }) : null);
  if (!path.plan) return page.replaceChildren(...[head, node("p", { className: "muted", textContent: "Aim hasn't drafted this plan yet." }), btn("Draft my plan", "", () => draft("Drafting your plan…"))].filter(Boolean));
  const next = (await send({ type: "path-next", id })) || {};
  const done = l => l.status === "completed";
  const unitDone = (u, i) => path.lessons.filter(l => l.unit === i + 1 && done(l)).length >= u.lessons;
  const current = pr?.unitIndex ?? -1;
  const items = [];
  path.plan.units.forEach((u, i) => {
    const lessons = path.lessons.filter(l => l.unit === i + 1);
    const state = unitDone(u, i) ? "done" : i === current ? "current" : "upcoming";
    items.push(node("li", { className: `unit ${state}` },
      node("span", { className: "dot", textContent: state === "done" ? "✓" : String(i + 1) }),
      node("div", {}, node("h2", { textContent: u.title }), u.about ? node("p", { className: "about", textContent: u.about }) : null,
        node("span", { className: "count", textContent: `${lessons.filter(done).length} of ~${u.lessons} lesson${u.lessons === 1 ? "" : "s"}` })),
      lessons.length && state !== "upcoming" ? node("div", { className: "lessons" }, ...lessons.map(l => node("div", { className: `lesson ${l.status}` },
        node("div", {}, node("b", { textContent: l.title }), node("small", { textContent: l.status === "completed" ? "Demonstrated" : l.status === "active" ? "In progress" : `${l.minutes} min · ${l.success}` }),
          l.status === "completed" ? null : node("small", { className: "steps", textContent: lessonKinds(l) })),
        l.status === "completed" ? null
          : next.resume && next.lesson?.id === l.id ? btn("Continue on YouTube", "", () => resume(next.resume))
          : next.lesson?.id === l.id ? btn("Begin on YouTube", "", () => begin(l)) : null))) : null));
    for (const o of path.plan.outside.filter(o => o.after === i + 1)) {
      const box = node("input", { type: "checkbox", checked: !!o.doneAt, onchange: async () => { await send({ type: "path-outside", id, outsideId: o.id, done: box.checked }); render(); } });
      items.push(node("li", { className: "unit outside" }, node("span", { className: "dot", textContent: o.doneAt ? "✓" : "" }),
        node("div", {}, node("span", { className: "tag", textContent: "Outside Aim" }), node("h2", { textContent: o.title }), o.note ? node("p", { className: "about", textContent: o.note }) : null),
        node("label", { className: "muted" }, box, " Done")));
    }
  });
  page.replaceChildren(...[head,
    next.needs === "lessons" ? node("p", {}, btn("Write my next lessons", "", () => draft("Writing your next lessons…"))) : null,
    weekSection(path, wk),
    node("ol", { className: "units" }, ...items),
    node("div", { className: "foot" }, node("a", { href: "path.html", textContent: "All your learning plans" }),
      btn("Remove this interest", "text", async () => { if (!confirm(`Remove ${path.interest} and its plan? The aims and evidence in your library stay.`)) return; await send({ type: "path-remove", id }); location.href = "path.html"; }))].filter(Boolean));
}

// A lesson's steps by kind (0.79): "Watch · Read · Try · Explain · Show it".
const KIND_NAMES = { watch: "Watch", read: "Read", try: "Try", explain: "Explain", show: "Show it" };
function lessonKinds(l) {
  const plan = l.plan || [];
  const kinds = plan.map((s, i) => KIND_NAMES[s.do] || (s.search ? "Watch" : i === plan.length - 1 ? "Show it" : "Try"));
  return kinds.join(" · ");
}

async function renderList(page) {
  const list = (await send({ type: "paths" })) || [];
  page.replaceChildren(...[node("section", { className: "path-head" }, node("div", { className: "eyebrow", textContent: "Learning plans" }), node("h1", { textContent: "What you're working toward" }),
    node("p", { className: "lede", textContent: "Each interest, the goal behind it, and how far along its plan you are. Add one from Learning plans on YouTube's homepage." })),
    list.length ? node("div", { className: "list" }, ...list.map(x => node("a", { className: "card", href: `path.html?id=${encodeURIComponent(x.id)}` },
      node("div", { className: "eyebrow", textContent: x.interest }), node("h2", { textContent: x.title, style: "font: 700 21px/27px var(--font-display); letter-spacing: -.3px; margin: 4px 0" }),
      node("div", { className: "progress" }, node("div", { className: "bar" }, node("i", { style: `width:${x.progress?.percent || 0}%` })),
        node("div", { className: "line" }, ...[].concat(progressLine(x.progress)).map(t => node("span", { textContent: t }))))))) : node("p", { className: "muted", textContent: "No interests yet." })].filter(Boolean));
}

render();
