// Aim — the Library (0.85): one page, two lists.
//   Your learning: your plans and your aims together, as cards with their covers. A plan's lessons are
//     aims too, but they show inside their plan (path.html), not as cards of their own. All, In progress
//     and Done; subject chips when there's more than one subject. A plan opens the whole plan; an aim
//     opens its page (aim.html). Searches and quick answers sit underneath.
//   Saved: the videos you saved for later, and your references.
// The search covers both.

const BRAND = chrome.runtime.getManifest().name;
for (const n of document.querySelectorAll("[data-brand]")) n.textContent = BRAND;
const send = msg => chrome.runtime.sendMessage(msg).catch(() => null);

function node(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.flat().filter(k => k != null && k !== false));
  return n;
}

function when(ts) {
  if (!ts) return "";
  const day = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((day(new Date()) - day(new Date(ts))) / 86400000);
  return days <= 0 ? "today" : days === 1 ? "yesterday" : days < 7 ? `${days} days ago`
    : new Date(ts).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

// Under each book: where it stands, in a few words.
function where(t) {
  if (t.state === "completed") return `Finished ${when(t.lastActiveAt)}`;
  const lead = t.state === "active" ? (t.exploring ? "Exploring now" : "Your aim now") : t.exploring ? "Explored" : "Set aside";
  return `${lead} · last active ${when(t.lastActiveAt)}`;
}

function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg;
  t.style.display = "block";
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => (t.style.display = "none"), 3000);
}

// Make a search an aim: the goal in your words, starting from Aim's suggestion.
function goalRow(t) {
  const input = node("input", { type: "text", value: t.suggestion || t.text, maxLength: 120, ariaLabel: "Your goal" });
  const save = async () => {
    const text = input.value.trim();
    if (text.length < 3) return input.focus();
    const r = await send({ type: "aim-goal", aimId: t.id, text });
    if (r?.result === "applied") { toast(`Now an aim: ${r.text}`); data = null; render(); }
    else toast(r?.message || "Couldn't make it an aim. Try again.");
  };
  input.addEventListener("keydown", e => { if (e.key === "Enter") save(); });
  setTimeout(() => input.select(), 0);
  return node("div", { className: "qa qa-goal" }, input, node("button", { className: "btn", type: "button", textContent: "Make it an aim", onclick: save }));
}

let tab = "all", query = "", only = null; // only: a subject's id, from its tile

// A plan in the list: what's on today, else the lesson you're on, else what it's waiting for.
const nextText = pr => !pr ? "No plan yet: pick it up on YouTube's homepage and Aim lays it out"
  : pr.next ? (pr.next.outside ? `Next checkpoint: ${pr.next.title} (outside Aim)` : `${pr.next.left} lesson${pr.next.left === 1 ? "" : "s"} to: ${pr.next.title}`) : "Every unit done";
const planDone = x => !!x.progress && !x.progress.next;
function planWhere(x) {
  if (planDone(x)) return "Every unit done";
  if (x.today) return `Today · ${x.today.minutes} min · Lesson ${x.today.lesson}: ${x.today.kinds.join(", ")}`;
  if (x.lesson) return `${x.progress ? `${x.progress.percent}% · ` : ""}Lesson ${x.lesson.n} · ${x.lesson.title}`;
  return nextText(x.progress);
}
// A card's progress (0.86): a bar only for evidence (a plan's lessons demonstrated, parts explained,
// topics checked), never for watching; otherwise what's been done, in words.
function progressRow(share, label) {
  if (share === null) return label ? node("span", { className: "aim-card-progress plain", textContent: label }) : null;
  return node("span", { className: "aim-card-progress" },
    node("i", { role: "progressbar", ariaValueNow: String(Math.round(share * 100)), ariaValueMin: "0", ariaValueMax: "100", ariaLabel: label },
      Object.assign(node("b"), { style: `width:${Math.round(share * 100)}%` })),
    node("span", { textContent: label }));
}
const nextRow = text => (text ? node("span", { className: "aim-card-next" }, node("em", { textContent: "Up next" }), text) : null);
function aimProgress(t) {
  const u = t.understanding;
  if (u?.parts?.length) { const n = u.parts.filter(x => x.status === "explained").length; return progressRow(n / u.parts.length, u.solid ? "Put together" : `${n} of ${u.parts.length} explained`); }
  if (t.study?.of) return progressRow(t.study.checked / t.study.of, `${t.study.checked} of ${t.study.of} topics checked`);
  return progressRow(null, t.videos ? `${t.videos} video${t.videos === 1 ? "" : "s"} watched` : "");
}
function planCard(x) {
  const pr = x.progress, done = planDone(x);
  const next = done ? "" : x.today ? `Today, ${x.today.minutes} min · Lesson ${x.today.lesson}: ${x.today.kinds.join(", ")}`
    : x.lesson ? `Lesson ${x.lesson.n}: ${x.lesson.title}` : "";
  return node("a", { className: `aim-card plan-card${done ? " done" : ""}`, href: `path.html?id=${encodeURIComponent(x.id)}`, title: `See the plan for ${x.interest}` },
    cover({ subject: { id: x.subject || "general", name: x.subjectName || x.interest }, state: done ? "completed" : "active" }, "shelf", { bar: false }),
    node("span", { className: "aim-card-text" },
      node("span", { className: "aim-card-subject", textContent: `Learning plan · ${x.interest}` }),
      node("b", { className: "aim-card-title", textContent: x.goal || x.title }),
      pr ? progressRow(pr.percent / 100, `${pr.percent}% · ${pr.done} of about ${pr.total} lessons`) : null,
      nextRow(next),
      node("span", { className: "where", textContent: done ? "Every unit done" : pr ? nextText(pr) : nextText(null) })));
}

// Saved: the videos you saved for later (watching one is a one-video break, as on YouTube), and your
// references, which scenarios and checks use.
async function saved() {
  const q = query.trim().toLowerCase();
  const st = await send({ type: "status" });
  const list = (st?.saved || []).filter(v => !q || `${v.title} ${v.channel || ""}`.toLowerCase().includes(q));
  document.getElementById("saved").replaceChildren(...(list.length ? list.map(v => {
    const shot = node("span", { className: "shot" });
    shot.style.backgroundImage = `url("https://i.ytimg.com/vi/${encodeURIComponent(v.id)}/mqdefault.jpg")`;
    return node("div", { className: "saved-item" },
      node("button", { type: "button", className: "watch", title: `Watch “${v.title}” (a one-video break)`, onclick: async () => {
        await send({ type: "break-start", oneVideoId: v.id });
        location.href = `https://www.youtube.com/watch?v=${encodeURIComponent(v.id)}`;
      } }, shot, node("span", { className: "t", textContent: v.title }), node("span", { className: "c", textContent: v.channel || "" })),
      node("button", { type: "button", className: "x", title: "Remove", ariaLabel: `Remove “${v.title}”`, textContent: "×", onclick: async () => { await send({ type: "saved-remove", id: v.id }); saved(); } }));
  }) : [node("p", { className: "none", textContent: q ? `Nothing saved matches “${query}”.` : "Videos you save for later on YouTube show up here." })]));
}
async function refs() {
  const q = query.trim().toLowerCase();
  const list = ((await send({ type: "ref-list" })) || []).filter(r => !q || (r.name || "").toLowerCase().includes(q));
  document.getElementById("refs").replaceChildren(...list.map(r => node("a", { className: "ref-item", href: "references.html" },
    node("b", { textContent: r.name }), node("span", { textContent: [r.kind, r.level, r.region].filter(Boolean).join(" · ") }))),
  node("a", { className: "ref-item", href: "references.html" }, node("b", { textContent: list.length ? "Manage references" : "Add a reference" }),
    node("span", { textContent: "Protocols and course texts that scenarios use for medications, doses and steps. Kept in this browser." })));
}
let data = null, paths = null;
async function render() {
  data ||= await send({ type: "targets" });
  paths ||= (await send({ type: "paths" })) || [];
  const list = document.getElementById("list");
  if (!data) { list.replaceChildren(node("p", { className: "error", textContent: "Couldn't load your library. Reload this page." })); return; }
  // Only goals are kept as aims (0.67): searches and quick answers ("how do I change a tire", "roman
  // empire") stay out of the Library until you make one an aim (docs/SPEC.md §3; isAim in store.js).
  // A plan's lessons show inside their plan, not as cards of their own.
  const planIds = new Set(paths.map(x => x.id));
  const book = t => t.goal && !(t.plan && planIds.has(t.plan));
  const quick = [data.current, ...data.paused, ...data.completed].filter(t => t && !t.goal);
  const live = [data.current, ...data.paused].filter(t => t && book(t));
  const completed = data.completed.filter(book);
  const subjectOf = x => (x.goal !== undefined && x.interest === undefined ? x.subject?.id : x.subject) || "general";
  const nameOf = x => (x.interest === undefined ? x.subject?.name : x.subjectName) || "Learning";
  const q = query.trim().toLowerCase();
  const match = x => !q || (x.interest === undefined ? `${x.text} ${x.subject?.name || ""}` : `${x.interest} ${x.goal} ${x.subjectName || ""}`).toLowerCase().includes(q);
  const inSubject = x => !only || subjectOf(x) === only;
  const pick = xs => xs.filter(x => inSubject(x) && match(x));
  const groups = {
    all: [...pick(paths.filter(x => !planDone(x))), ...pick(live), ...pick(paths.filter(planDone)), ...pick(completed)],
    progress: [...pick(paths.filter(x => !planDone(x))), ...pick(live)],
    completed: [...pick(paths.filter(planDone)), ...pick(completed)]
  };
  // Subject chips, when there's more than one subject.
  const subjects = new Map();
  for (const x of [...paths, ...live, ...completed]) {
    const id = subjectOf(x), e = subjects.get(id) || { id, name: nameOf(x), n: 0 };
    e.n++; subjects.set(id, e);
  }
  const chips = document.getElementById("subjects");
  chips.hidden = subjects.size < 2;
  chips.replaceChildren(...(subjects.size < 2 ? [] : [
    node("button", { type: "button", ariaPressed: String(!only), textContent: "All subjects", onclick: () => { only = null; render(); } }),
    ...[...subjects.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).map(s => node("button", { type: "button", ariaPressed: String(only === s.id), onclick: () => { only = only === s.id ? null : s.id; render(); } },
      s.name, node("span", { className: "n", textContent: String(s.n) })))]));
  const shown = groups[tab];
  list.replaceChildren(...[
    // Each plan and aim a card: its cover, what it is, its name in full, and where it stands.
    ...shown.map(x => (x.interest !== undefined ? planCard(x) : node("a", { className: `aim-card${x.state === "completed" ? " done" : ""}`, href: `aim.html?id=${encodeURIComponent(x.id)}`, title: `Open “${x.text}”` },
      cover(x, "shelf", { bar: false }),
      node("span", { className: "aim-card-text" },
        node("span", { className: "aim-card-subject", textContent: x.subject?.name || "Learning" }),
        node("b", { className: "aim-card-title", textContent: x.text }),
        aimProgress(x),
        nextRow(x.next?.text),
        node("span", { className: "where", textContent: where(x) }))))),
    q || tab === "completed" ? null : node("a", { className: "aim-card new-aim", href: "https://www.youtube.com/" },
      node("span", { className: "new-aim-plus", textContent: "+" }),
      node("span", { className: "aim-card-text" }, node("b", { className: "aim-card-title", textContent: "New aim" }), node("span", { className: "where", textContent: "Start something new on YouTube" }))),
    shown.length ? null : node("p", { className: "empty-tab", textContent: q ? `Nothing in your library matches “${query}”.`
      : { all: "Your library is empty. Search on YouTube, and your search becomes your first aim.", progress: "Nothing in progress.", completed: "Finished plans and aims show up here." }[tab] })].filter(Boolean));
  // Quick answers, kept out of the list: shown, with a way to make any of them an aim.
  const qa = document.getElementById("quick");
  qa.hidden = !quick.length || !!q;
  qa.replaceChildren(node("summary", { textContent: `Searches and quick answers · ${quick.length}` }),
    node("p", { className: "muted", textContent: "What you searched for without a goal stays out of the Library. Working toward one of them? Make it an aim, and it joins your aims." }),
    ...quick.slice(0, 20).map(x => {
      const row = node("div", { className: "qa" },
        node("a", { href: `aim.html?id=${encodeURIComponent(x.id)}`, textContent: x.text }),
        node("button", { className: "btn tonal", type: "button", textContent: "Make it an aim", onclick: () => row.replaceWith(goalRow(x)) }));
      return row;
    }));
  const counts = { all: [...paths, ...live, ...completed].filter(x => inSubject(x) && match(x)).length, progress: groups.progress.length, completed: groups.completed.length };
  document.getElementById("tabs").replaceChildren(...[["all", "All"], ["progress", "In progress"], ["completed", "Done"]].map(([key, label]) =>
    node("button", { type: "button", role: "tab", ariaSelected: String(tab === key), onclick: () => { tab = key; render(); } },
      label, node("span", { className: "n", textContent: String(counts[key]) }))));
}

document.getElementById("search").addEventListener("input", e => { query = e.target.value; render(); saved(); refs(); });
render();
saved();
refs();
// Old links to a part (#collections, #saved) land on Saved; #plans on your learning.
if (/^#(collections|saved)$/.test(location.hash)) setTimeout(() => document.getElementById("sec-saved").scrollIntoView({ block: "start" }), 300);
