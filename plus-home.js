// Aim — the Aim Plus page. Before Plus: what it does, and the next step (sign in, or upgrade). With
// Plus: every Plus feature in one place, what it's for and where it starts, with what's going on now
// (a study session, the learning record). Opened once as a welcome when an account becomes Plus.

const BRAND = chrome.runtime.getManifest().name;
for (const n of document.querySelectorAll("[data-brand]")) n.textContent = BRAND;
const send = msg => chrome.runtime.sendMessage(msg).catch(() => null);
const welcome = new URLSearchParams(location.search).has("welcome");

function node(tag, props = {}, ...kids) {
  const n = Object.assign(document.createElement(tag), props);
  n.append(...kids.flat().filter(k => k != null && k !== false));
  return n;
}
const btn = (label, cls, onclick) => node("button", { className: `btn ${cls}`.trim(), type: "button", textContent: label, onclick });
const open = path => chrome.tabs.create({ url: chrome.runtime.getURL(path) });
const youtube = () => chrome.tabs.create({ url: "https://www.youtube.com/" });

// Each feature: what it's for, where it starts, and (with Plus) a way in.
// Line icons drawn like the rest of Aim's (24×24, round strokes).
const LINE_ICONS = {
  study: ["M5 4.5h11a3 3 0 0 1 3 3v12H8a3 3 0 0 1-3-3z", "M5 16.5a3 3 0 0 1 3-3h11", "M9 8h6"],
  teach: ["M5 18.5l1.2-3.4A7.5 7.5 0 1 1 9 18.1z", "M9.8 9.6a2.3 2.3 0 1 1 3.2 2.1c-.6.3-1 .8-1 1.5", "M12 15.6h.01"],
  practice: ["M14.5 5.5a4 4 0 0 0 4.7 5.2l-8.6 8.6a2 2 0 0 1-2.9-2.9l8.6-8.6a4 4 0 0 0-1.8-2.3z"],
  video: ["M4 6.5h16v11H4z", "M10.5 9.5v5l4-2.5z"],
  librarian: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z", "M15.5 8.5l-2 5-5 2 2-5z"],
  path: ["M5 19c4 0 3-7 7-7s3-7 7-7", "M5 19h.01M19 5h.01", "M16 5h3v3"],
  record: ["M6 3.5h9l3 3v14H6z", "M9 10h6M9 13.5h6M9 17h4"],
  sync: ["M4 12a8 8 0 0 1 14-5.3L20 9", "M20 4v5h-5", "M20 12a8 8 0 0 1-14 5.3L4 15", "M4 20v-5h5"]
};
function lineIcon(name) {
  const NS = "http://www.w3.org/2000/svg", s = document.createElementNS(NS, "svg");
  s.setAttribute("viewBox", "0 0 24 24"); s.setAttribute("width", "18"); s.setAttribute("height", "18"); s.setAttribute("aria-hidden", "true");
  for (const d of LINE_ICONS[name] || []) {
    const p = document.createElementNS(NS, "path");
    for (const [k, v] of Object.entries({ d, fill: "none", stroke: "currentColor", "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round" })) p.setAttribute(k, v);
    s.append(p);
  }
  return s;
}

function features(ctx) {
  const plan = ctx.plan;
  return [
    { icon: "study", title: "Learning plans, from your syllabus", text: "Say what you want to learn, or add your syllabus or study guide. Aim lays out the big picture in order and writes short lessons as you go: watch, read, try, explain, then show it in a Final Challenge.",
      how: "On YouTube's homepage: Learning plans, then Add an interest. Free accounts can draft plans within a small daily allowance; Plus has room for every lesson.",
      live: plan ? `Now: ${plan.title}, ${plan.progress?.percent || 0}% of the way` : null,
      action: plan ? ["Open your plans", () => open("path.html")] : ["Go to YouTube", youtube] },
    { icon: "teach", title: "Explain it back", text: "A practice student asks about what you just learned, one question at a time, and you explain it aloud or in writing. You see what you showed and where to look next. Not a grade.",
      how: "On YouTube: a lesson's Explain step, or Explain in the panel beside a video. Free accounts get one conversation a day; Plus, whenever you want.",
      action: ["Go to YouTube", youtube] },
    { icon: "video", title: "In this video", text: "Beside a video you're watching to learn: the ideas it covers, a jump to each chapter, the same idea in another context, and a test on the video when it ends.",
      how: "Appears on its own for learning aims." },
    { icon: "librarian", title: "The librarian", text: "Ask in a sentence (\"help me prepare for my flight review\"). The librarian turns it into better searches, picks the best results with a reason for each, and remembers your aim.",
      how: "Type a request instead of a search on YouTube's homepage. Free accounts get a small daily allowance; Plus gets more." },
    { icon: "practice", title: "Go deeper and scenarios", text: "The why beneath the why, one level at a time. And for medicine, flying and emergencies, a situation that unfolds from your own protocols and course texts, with a debrief.",
      how: "Go deeper sits under each part of an aim. Add your protocols in Settings → Your references, then Run a scenario on an aim." },
    { icon: "path", title: "Pathways", text: "What interests you, what you could do with it, and what it would take: careers connected to what you've been learning, with real ways to try them.",
      action: ["Open Pathways", () => open("pathways.html")] },
    { icon: "sync", title: "Sync across computers", text: "Your aims, plans, learning record, saved videos and settings, on every computer where you sign in. Start at school, pick it up at home.",
      how: "Off until you turn it on in Settings → Aim Plus.",
      live: ctx.sync?.on ? (ctx.sync.lastAt ? "On" : "On, syncing") : null,
      action: ["Open Settings", () => open("options.html#plus")] }
  ];
}

function featureCard(f, plus) {
  return node("section", { className: "card feature" },
    node("h2", {}, node("span", { className: "icon" }, lineIcon(f.icon)), f.title),
    node("p", { textContent: f.text }),
    f.how ? node("div", { className: "how", textContent: f.how }) : null,
    plus && f.live ? node("div", { className: "live", textContent: f.live }) : null,
    plus && f.action ? node("div", { className: "row" }, btn(f.action[0], "tonal", f.action[1])) : null);
}

async function render() {
  const [acct, plans] = await Promise.all([send({ type: "plus-status" }), send({ type: "paths" })]);
  const screen = document.getElementById("screen");
  if (!acct?.configured) {
    screen.replaceChildren(node("div", { className: "card" }, node("h1", { textContent: "Aim Plus" }),
      node("p", { className: "muted", textContent: `${BRAND} Plus isn't set up in this copy of ${BRAND}.` })));
    return;
  }
  const plus = acct.signedIn && (acct.plan === "plus" || acct.plan === "homeschool");
  const plan = (plans || []).find(x => x.progress && x.progress.percent < 100) || null;
  const ctx = { plan, sync: acct?.sync || null };
  const head = plus
    ? node("section", { className: `card${welcome ? " welcome" : ""}` },
        node("h1", { textContent: welcome ? `Welcome to ${BRAND} Plus` : `Your ${BRAND} Plus` }),
        node("p", { textContent: welcome ? "Here's everything you now have, and where each one starts. You can come back to this page from the popup or Settings."
          : "Everything in Plus, and where each one starts." }))
    : node("section", { className: "card" },
        node("h1", { textContent: `${BRAND} Plus` }),
        node("p", { className: "lede", textContent: `${BRAND} keeps YouTube on purpose, free. Plus helps you learn from it: a plan for anything, lessons as you go, someone to explain it to, and the best videos for each step.` }),
        node("div", { className: "row" },
          !acct.signedIn ? btn("Sign in to get started", "", () => chrome.tabs.create({ url: chrome.runtime.getURL("options.html#plus") }))
            : acct.billing?.available ? btn("Upgrade to Plus", "", async () => {
                const r = await send({ type: "plus-subscribe" });
                if (r?.error) toast(r.error);
              })
            : node("span", { className: "muted", textContent: "Subscriptions open soon." })));
  screen.replaceChildren(head, node("div", { className: "features" }, features(ctx).map(f => featureCard(f, plus))));
}

function toast(msg) {
  const t = document.getElementById("toast");
  t.textContent = msg; t.style.display = "block";
  clearTimeout(toast.timer); toast.timer = setTimeout(() => (t.style.display = "none"), 3500);
}

render();
// Back from Stripe in another tab: the plan may have changed.
window.addEventListener("focus", render);
