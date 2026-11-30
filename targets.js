// Aim — the Library (0.74): three cards, each opening its part underneath (#aims, #plans, #collections).
//   My Library: every aim as a book on the shelf: All, In progress (what you're on, set aside or
//     exploring) and Completed, with a search. Opening a book shows that aim's page (aim.html).
//   Learning Plans: your paths (an interest and the goal behind it), each with the lesson you're on and
//     progress; opening one shows the whole plan (path.html).
//   Collections: your topics (subjects as picture tiles with how many aims each; a tile shows that
//     subject's books), the videos you saved for later, and your references.
// The search above the cards searches whichever part is open.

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
  const u = t.understanding;
  const lead = t.state === "active" ? (t.exploring ? "Exploring now" : "Your aim now") : t.exploring ? "Explored" : "Set aside";
  const extra = u?.solid ? "put together" : u?.parts?.length ? `${u.parts.filter(x => x.status === "explained").length} of ${u.parts.length} explained`
    : t.practice?.tried ? "you tried it" : `last active ${when(t.lastActiveAt)}`;
  return `${lead} · ${extra}`;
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

// Subjects with a picture (scenes/subjects/, as on YouTube's homepage); the rest show their emblem.
const SUBJECT_ART = ["history", "science", "math", "space", "engineering", "craft", "health", "arts", "people", "faith", "general"];
const BOOK_ICON = () => {
  const NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), path = document.createElementNS(NS, "path");
  svg.setAttribute("viewBox", "0 0 24 24"); svg.setAttribute("aria-hidden", "true");
  for (const [k, v] of Object.entries({ d: "M12 6.5C10 5 7 4.8 4 5.5v13c3-.7 6-.5 8 1 2-1.5 5-1.7 8-1v-13c-3-.7-6-.5-8 1zM12 6.5v13", fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linejoin": "round" })) path.setAttribute(k, v);
  svg.append(path);
  return svg;
};
function tiles(books) {
  const by = new Map();
  for (const t of books) {
    const s = t.subject || { id: "general", name: "Learning" };
    const e = by.get(s.id) || { ...s, n: 0 };
    e.n++;
    by.set(s.id, e);
  }
  const q = query.trim().toLowerCase();
  const list = [...by.values()].filter(s => !q || s.name.toLowerCase().includes(q)).sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
  document.getElementById("tiles").replaceChildren(...list.map(s => {
    const art = SUBJECT_ART.includes(s.id);
    const b = node("button", { type: "button", className: `tile${art ? "" : " drawn"}`, title: only === s.id ? "Show every subject" : `Only ${s.name}`,
      onclick: () => { only = s.id; showSec("aims"); render(); } },
      art ? null : (() => { const e = coverEmblem(s.id); e.setAttribute("class", "book-emblem big"); return e; })(),
      node("span", { className: "tile-row" }, coverEmblem(s.id), node("span", { className: "tile-name", textContent: s.name }),
        node("span", { className: "tile-n" }, BOOK_ICON(), String(s.n))));
    if (art) b.style.backgroundImage = `url("scenes/subjects/${s.id}.jpg")`;
    b.setAttribute("aria-pressed", String(only === s.id));
    return b;
  }));
  if (!list.length) document.getElementById("tiles").replaceChildren(node("p", { className: "none", textContent: q ? `No topic matches “${query}”.` : "Your topics collect here as you add aims." }));
}

// The three parts of the Library, one at a time.
const SECS = ["aims", "plans", "collections"];
function showSec(sec) {
  if (!SECS.includes(sec)) sec = "aims";
  for (const k of SECS) document.getElementById(`sec-${k}`).hidden = k !== sec;
  for (const b of document.querySelectorAll(".hub-card")) b.setAttribute("aria-selected", String(b.dataset.sec === sec));
  history.replaceState(null, "", sec === "aims" ? location.pathname : `#${sec}`);
}
for (const b of document.querySelectorAll(".hub-card")) b.addEventListener("click", () => { showSec(b.dataset.sec); if (b.dataset.sec === "aims") { only = null; render(); } });

// Learning Plans: each path, where it stands, and a way into the whole plan.
const nextText = pr => !pr ? "No plan yet: pick it up on YouTube's homepage and Aim lays it out"
  : pr.next ? (pr.next.outside ? `Next checkpoint: ${pr.next.title} (outside Aim)` : `${pr.next.left} lesson${pr.next.left === 1 ? "" : "s"} to: ${pr.next.title}`) : "Every unit done";
async function plans() {
  const q = query.trim().toLowerCase();
  const all = (await send({ type: "paths" })) || [];
  const list = all.filter(x => !q || `${x.interest} ${x.goal}`.toLowerCase().includes(q));
  document.getElementById("plans").replaceChildren(...(list.length ? list.map(x => {
    const art = SUBJECT_ART.includes(x.subject), pct = x.progress?.percent || 0;
    const pic = node("span", { className: `pic${art ? "" : " drawn"}` }, art ? null : coverEmblem(x.subject || "general"));
    if (art) pic.style.backgroundImage = `url("scenes/subjects/${x.subject}.jpg")`;
    return node("a", { className: "plan", href: `path.html?id=${encodeURIComponent(x.id)}` }, pic,
      node("span", { className: "txt" },
        node("span", { className: "name", textContent: x.interest }),
        node("span", { className: "goal", textContent: x.goal }),
        node("span", { className: "at", textContent: x.lesson ? `Lesson ${x.lesson.n} · ${x.lesson.title}` : "" }),
        x.progress ? node("span", { className: "bar" }, node("i", {}, Object.assign(node("b"), { style: `width:${pct}%` })), `${pct}%`) : null,
        node("span", { className: "next", textContent: nextText(x.progress) })),
      node("span", { className: "open", textContent: "See the plan" }));
  }) : [all.length ? node("p", { className: "plans-empty", textContent: `No learning plan matches “${query}”.` })
    : node("p", { className: "plans-empty" }, "No learning plans yet. Add what you're curious about, and the goal behind it, under Learning plans on ",
      node("a", { href: "https://www.youtube.com/", textContent: "YouTube's homepage" }), ".")]));
}

// Collections, after your topics: the videos you saved for later (watching one is a one-video break,
// as on YouTube), and the references your scenarios and checks use.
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
let data = null;
async function render() {
  data ||= await send({ type: "targets" });
  const list = document.getElementById("list");
  if (!data) { list.replaceChildren(node("p", { className: "error", textContent: "Couldn't load your library. Reload this page." })); return; }
  // Only goals are kept as aims (0.67): searches and quick answers ("how do I change a tire", "roman
  // empire") stay out of the Library until you make one an aim (docs/SPEC.md §3; isAim in store.js).
  const book = t => t.goal;
  const quick = [data.current, ...data.paused, ...data.completed].filter(t => t && !book(t));
  const live = [data.current, ...data.paused].filter(t => t && book(t));
  const completed = data.completed.filter(book);
  tiles([...live, ...completed]);
  const inSubject = t => !only || (t.subject?.id || "general") === only;
  const filter = document.getElementById("filter"), named = [...live, ...completed].find(t => (t.subject?.id || "general") === only)?.subject?.name;
  filter.hidden = !only;
  filter.replaceChildren(...(only ? [node("span", { textContent: `Only ${named || "this subject"}` }), node("button", { type: "button", textContent: "Show everything", onclick: () => { only = null; render(); } })] : []));
  const groups = { all: [...live, ...completed].filter(inSubject), progress: live.filter(inSubject), completed: completed.filter(inSubject) };
  const q = query.trim().toLowerCase();
  const shown = groups[tab].filter(t => !q || t.text.toLowerCase().includes(q) || t.subject?.name.toLowerCase().includes(q));
  list.replaceChildren(...[
    // Each aim a card (0.84): its cover, its subject, its name in full, and where it stands.
    ...shown.map(t => node("a", { className: `aim-card${t.state === "completed" ? " done" : ""}`, href: `aim.html?id=${encodeURIComponent(t.id)}`, title: `Open “${t.text}”` },
      cover(t),
      node("span", { className: "aim-card-text" },
        node("span", { className: "aim-card-subject", textContent: t.subject?.name || "Learning" }),
        node("b", { className: "aim-card-title", textContent: t.text }),
        node("span", { className: "where", textContent: where(t) })))),
    q || tab === "completed" ? null : node("a", { className: "aim-card new-aim", href: "https://www.youtube.com/" },
      node("span", { className: "new-aim-plus", textContent: "+" }),
      node("span", { className: "aim-card-text" }, node("b", { className: "aim-card-title", textContent: "New aim" }), node("span", { className: "where", textContent: "Start something new on YouTube" }))),
    shown.length ? null : node("p", { className: "empty-tab", textContent: q ? `Nothing in your library matches “${query}”.`
      : { all: "Your library is empty. Search on YouTube, and your search becomes your first aim.", progress: "Nothing in progress.", completed: "Finished aims show up here." }[tab] })].filter(Boolean));
  // Quick answers, kept off the shelf: listed, with a way to put any of them in the library.
  const qa = document.getElementById("quick");
  qa.hidden = !quick.length || !!q;
  qa.replaceChildren(node("summary", { textContent: `Searches and quick answers · ${quick.length}` }),
    node("p", { className: "muted", textContent: "What you searched for without a goal stays out of the Library. Working toward one of them? Make it an aim, and it joins your aims." }),
    ...quick.slice(0, 20).map(t => {
      const row = node("div", { className: "qa" },
        node("a", { href: `aim.html?id=${encodeURIComponent(t.id)}`, textContent: t.text }),
        node("button", { className: "btn tonal", type: "button", textContent: "Make it an aim", onclick: () => row.replaceWith(goalRow(t)) }));
      return row;
    }));
  document.getElementById("tabs").replaceChildren(...[["all", "All"], ["progress", "In progress"], ["completed", "Completed"]].map(([key, label]) =>
    node("button", { type: "button", role: "tab", ariaSelected: String(tab === key), onclick: () => { tab = key; render(); } },
      label, node("span", { className: "n", textContent: String(groups[key].length) }))));
}

document.getElementById("search").addEventListener("input", e => { query = e.target.value; render(); plans(); saved(); refs(); });
showSec(location.hash.slice(1));
render();
plans();
saved();
refs();
