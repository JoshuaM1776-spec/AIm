// Aim Daily on YouTube: a simple filter. It asks the background one question ("what should YouTube be
// right now?") and does what the answer says:
//   off     YouTube as it is.
//   quiet   No homepage feed, Shorts, recommendations or autoplay; the homepage shows today's challenge.
//   strict  Studying a topic: as quiet, and results and videos that aren't about it are held back, gently.
// Everything that depends on YouTube's own markup is in YT and youtube.css.
(() => {
  if (window.top !== window) return;
  const YT = {
    home: 'ytd-browse[page-subtype="home"]', homeInside: "#primary", feeds: 'ytd-browse:is([page-subtype="subscriptions"], [page-subtype="trending"])',
    results: "ytd-search", list: "ytd-section-list-renderer", result: "ytd-video-renderer, yt-lockup-view-model, ytd-playlist-renderer, ytd-radio-renderer, ytd-channel-renderer",
    resultTitle: "#video-title, h3, #channel-title", snippet: ".metadata-snippet-text, #description-text",
    watch: "ytd-watch-flexy", side: "ytd-watch-flexy #secondary", player: "ytd-watch-flexy #movie_player", video: "ytd-watch-flexy video.html5-main-video",
    title: "ytd-watch-metadata h1", autoplay: ".ytp-autonav-toggle-button", app: "ytd-app", shorts: "ytd-shorts, #shorts-player"
  };
  const root = document.documentElement, $ = (q, r = document) => r.querySelector(q);
  root.dataset.aimDaily = "boot";
  setTimeout(() => { if (root.dataset.aimDaily === "boot") root.dataset.aimDaily = "off"; }, 4000); // never leave the page stuck

  let view = { mode: "off" }, dead = false, timer = 0;
  const on = () => view.mode === "quiet" || view.mode === "strict";
  async function ask(m) {
    if (dead) return null;
    try { return await chrome.runtime.sendMessage(m); }
    catch { dead = true; view = { mode: "off" }; apply(); return null; } // the extension was updated or removed: step aside
  }
  async function refresh() {
    const r = await ask({ do: "youtube" });
    if (!r?.view) { if (!dead) { view = { mode: "off" }; apply(); } return; }
    view = r.view;
    // Come back when the pause ends, or at midnight when the next day opens.
    clearTimeout(timer);
    const m = new Date(); m.setHours(24, 0, 2, 0);
    timer = setTimeout(refresh, Math.max(1000, Math.min(view.paused || Infinity, m.getTime()) - Date.now() + 200));
    apply();
  }
  const act = async m => { await ask(m); await refresh(); };
  const openApp = page => ask({ do: "open", page });

  // ---------------- small pieces, in a shadow root so YouTube's styles and Aim's never meet ----------------
  const h = (tag, props = {}, ...kids) => { const n = document.createElement(tag); for (const [k, v] of Object.entries(props)) { if (v == null) continue; if (k.startsWith("aria-") || k === "role") n.setAttribute(k, v); else n[k] = v; } n.append(...kids.flat().filter(Boolean)); return n; };
  const CSS = `:host{all:initial}*{box-sizing:border-box}
    .box{--page:#fdfbf6;--ink:#26302c;--soft:#5d655f;--line:#e2ded2;--edge:#878b80;--accent:#3c5f49;--on:#fffefb;--tint:#eff1e4;font:16px/1.5 "Aim Daily Inter",Roboto,Arial,sans-serif;color:var(--ink);background:var(--page)}
    .box.summer{--accent:#36617a;--tint:#ebf1f1}.box.autumn{--accent:#8f4c2c;--tint:#f8eedd}.box.winter{--accent:#46607f;--tint:#edf0f2}
    .box.dark{--page:#131d3a;--ink:#eef0f6;--soft:#aeb8d0;--line:#2e3b61;--edge:#6f7da5;--accent:#a9cba6;--on:#101a33;--tint:#1d2c47}
    .box.dark.summer{--accent:#a3cbdc}.box.dark.autumn{--accent:#e9b48d}.box.dark.winter{--accent:#b4c8e4}
    p,h2,ul{margin:0;padding:0}h2{font:500 30px/1.12 "Aim Daily Serif",Georgia,serif;letter-spacing:-.01em;text-wrap:balance}p+*,h2+*{margin-top:10px}.soft{color:var(--soft);font-size:14px}
    button,a.b{font:500 15px/1.2 "Aim Daily Inter",Roboto,Arial,sans-serif;min-height:44px;padding:10px 18px;border-radius:10px;border:1.5px solid var(--edge);background:transparent;color:var(--ink);cursor:pointer;text-decoration:none;display:inline-flex;align-items:center;justify-content:center;text-align:center}
    button:hover,a.b:hover{border-color:var(--ink)}button.main,a.main{background:var(--accent);border-color:var(--accent);color:var(--on)}button.q{border-color:transparent;color:var(--accent);padding-inline:8px;text-decoration:underline;text-underline-offset:3px}
    :focus-visible{outline:3px solid var(--accent);outline-offset:2px}.row{display:flex;flex-wrap:wrap;gap:8px 10px;margin-top:16px;align-items:center}
    .home{max-width:980px;margin:28px auto;border-radius:18px;overflow:hidden;border:1px solid var(--line)}.pic{height:min(44vh,400px);background:var(--page)}.pic svg{width:100%;height:100%;display:block;mask-image:linear-gradient(#000 82%,transparent)}.home .in{padding:26px 32px 28px}.home h2{font-size:36px}
    .side{border-radius:14px;border:1px solid var(--line);padding:18px 20px;margin-bottom:16px}.side h2{font-size:22px}
    ul{list-style:none;display:grid;gap:2px;margin-top:12px}li a{display:block;color:var(--ink);text-decoration:none;padding:10px 12px;border-radius:9px;min-height:44px}li a:hover{background:var(--tint)}li a b{font-weight:600;display:block}li a[aria-current]{background:var(--tint)}li a[aria-current] b{color:var(--accent)}li a span{font-size:14px;color:var(--soft)}
    .bar{display:flex;flex-wrap:wrap;gap:6px 14px;align-items:center;justify-content:space-between;border-radius:12px;background:var(--tint);padding:10px 12px 10px 18px;margin:12px 0}.bar .row{margin:0}
    .cover{position:absolute;inset:0;display:grid;place-items:center;padding:20px;overflow:auto}.cover>div{max-width:460px;text-align:center}.cover .row{justify-content:center}.cover h2{font-size:27px}`;
  const isDark = () => root.hasAttribute("dark");
  function place(name, parent, ...kids) { // one <aim-daily> per place, filled again only when what it says changes
    const key = JSON.stringify([view, isDark(), kids[0]]);
    let host = $(`aim-daily[data-place="${name}"]`);
    if (host && host.parentElement !== parent) { host.remove(); host = null; }
    if (host?.aimKey === key) return host;
    if (!host) { host = document.createElement("aim-daily"); host.dataset.place = name; host.attachShadow({ mode: "open" }); parent.prepend(host); }
    host.aimKey = key;
    host.shadowRoot.replaceChildren(h("style", { textContent: CSS }), h("div", { className: `box ${kids[1]} ${view.season || ""} ${isDark() ? "dark" : ""}`, role: kids[1].includes("cover") ? "dialog" : "region", "aria-label": "Aim Daily" }, ...kids[2]()));
    return host;
  }
  const clear = (...names) => names.forEach(n => $(`aim-daily[data-place="${n}"]`)?.remove());
  const pause = (minutes, text) => h("button", { className: "q", textContent: text, onclick: () => act({ do: "pause", minutes }) });
  const searchUrl = t => "/results?search_query=" + encodeURIComponent(t.search);
  const topicLinks = () => h("ul", {}, view.study.topics.map((t, i) => { const a = h("a", { href: searchUrl(t), onclick: () => { ask({ do: "session", topic: i }); } }, h("b", { textContent: t.name }), h("span", { textContent: t.q })); if (i === view.study.topic) a.setAttribute("aria-current", "true"); return h("li", {}, a); }));

  // ---------------- is this about today's topics? (the same word match as core/engine.js) ----------------
  const stem = w => { w = w.replace(/'s?$/, ""); for (const e of ["ations", "ation", "ings", "ing", "ies", "ers", "er", "ed", "es", "s", "y", "e"]) if (w.endsWith(e) && w.length - e.length >= 4) return w.slice(0, -e.length); return w; };
  const onTopic = text => { const w = new Set(view.study.words); return (String(text).toLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").match(/[a-z][a-z']+/g) || []).some(x => w.has(stem(x))); };

  // ---------------- pages ----------------
  function home() {
    const page = $(YT.home);
    if (!on() || !page || location.pathname !== "/") return clear("home");
    const d = view.day, st = view.study;
    place("home", $(YT.homeInside, page) || page, ["home"], "home", () => {
      const svg = AimValley.draw(view.world, { season: view.season, night: isDark(), still: view.still }), pic = h("div", { className: "pic" }, svg);
      requestAnimationFrame(() => AimValley.look(svg));
      return [pic, h("div", { className: "in" }, ...(st ? [h("p", { className: "soft", textContent: "Studying for" }), h("h2", { textContent: st.title }), topicLinks(), h("div", { className: "row" }, h("button", { className: "main", textContent: st.locked ? "Back to your valley" : "I'm ready for the challenge", onclick: () => openApp("today") }), pause(15, "Show YouTube for 15 minutes"))]
        : d ? [h("p", { className: "soft", textContent: d.kind === "trouble" ? "Trouble in the valley" : `Today's challenge · Number ${d.n}` }), h("h2", { textContent: d.title }), h("p", { textContent: d.teaser + " Search still works if you came for something else." }),
          h("div", { className: "row" }, h("button", { className: "main", textContent: d.started ? "Carry on" : d.kind === "trouble" ? "Go and see" : d.kind === "choose" ? "Choose" : "Study up first", onclick: async () => { if (!d.started && d.topics.length) await ask({ do: "study" }); openApp("today"); } }), !d.started && d.topics.length > 0 && h("button", { textContent: "Go in blind", onclick: async () => { await ask({ do: "blind" }); openApp("today"); } }), pause(15, "Show YouTube for 15 minutes"))]
        : [h("h2", { textContent: "Nothing here to scroll" }), h("p", { textContent: (view.begun ? "Today's challenge is done, and you've" : "You've") + " asked for YouTube to stay quiet. Search for what you came for." }), h("div", { className: "row" }, h("button", { textContent: "See your valley", onclick: () => openApp("valley") }), pause(15, "Show YouTube for 15 minutes"))]))];
    });
  }
  function feeds() {
    const page = $(YT.feeds + ":not([hidden])");
    if (!on() || !page) return clear("feeds");
    place("feeds", page, ["feeds"], "home in", () => [h("h2", { textContent: "This feed is resting" }), h("p", { textContent: "Feeds are hidden for now. Search still works." }), h("div", { className: "row" }, h("button", { className: "main", textContent: "Open Aim Daily", onclick: () => openApp("today") }), pause(15, "Show YouTube for 15 minutes"))]);
  }

  // Results: the ones that aren't about the topic are folded away, with a count and a way to see them.
  let lastQuery = "";
  function results() {
    const page = $(YT.results);
    if (view.mode !== "strict" || !page || location.pathname !== "/results") { delete root.dataset.aimDailyAll; return clear("results"); }
    const q = new URLSearchParams(location.search).get("search_query") || "";
    if (q !== lastQuery) { lastQuery = q; delete root.dataset.aimDailyAll; }
    let hidden = 0, shown = 0;
    for (const n of page.querySelectorAll(YT.result)) {
      if (n.parentElement.closest(YT.result)) continue;
      const title = $(YT.resultTitle, n)?.textContent?.trim();
      if (!title) continue;
      const ok = onTopic(title) || onTopic($(YT.snippet, n)?.textContent || "");
      n.toggleAttribute("data-aim-daily-off", !ok);
      ok ? shown++ : hidden++;
    }
    const all = "aimDailyAll" in root.dataset, t = view.study.topics[view.study.topic];
    place("results", $(YT.list, page)?.parentElement || page, ["results", hidden, shown > 0, all], "bar", () => [
      h("span", {}, h("b", { textContent: (t ? t.name : "Studying") + ". " }), hidden ? all ? "Showing everything, on topic or not." : `${hidden} ${hidden === 1 ? "result that isn't" : "results that aren't"} about ${t && view.study.topics.length === 1 ? "this" : "what you're studying"} ${hidden === 1 ? "is" : "are"} hidden.` : "Everything here looks on topic."),
      h("span", { className: "row" }, hidden ? h("button", { className: "q", textContent: all ? "Hide them" : "Show them", onclick: () => { root.toggleAttribute("data-aim-daily-all"); results(); } }) : null, h("button", { className: "q", textContent: "Stop studying", onclick: () => act({ do: "session-end" }) }))]);
  }

  // Watching: a small panel beside the video, and a question on top of one that looks off topic.
  const titles = new Map(); let gated = null, wasPlaying = false;
  const videoId = () => (location.pathname === "/watch" ? new URLSearchParams(location.search).get("v") : null);
  async function titleOf(id) { // YouTube's page can show the last video's title for a moment; oEmbed can't
    if (titles.has(id)) return titles.get(id);
    let t = "";
    try { const r = await fetch("/oembed?format=json&url=" + encodeURIComponent("https://www.youtube.com/watch?v=" + id)); if (r.ok) t = (await r.json()).title || ""; } catch {}
    if (!t) { await new Promise(r => setTimeout(r, 1200)); if ($(YT.watch)?.getAttribute("video-id") === id) t = $(YT.title)?.textContent?.trim() || ""; }
    if (t) titles.set(id, t);
    return t;
  }
  function ungate(play) {
    if (!gated) return;
    gated = null; clear("gate");
    if (play && wasPlaying) $(YT.video)?.play()?.catch(() => {});
  }
  async function watch() {
    const id = videoId(), side = $(YT.side);
    if (!on() || !id) { clear("side"); return ungate(true); }
    if (side) place("side", side, ["side"], "side", () => view.study ? [h("p", { className: "soft", textContent: "Studying for" }), h("h2", { textContent: view.study.title }), topicLinks(), h("div", { className: "row" }, h("button", { className: "main", textContent: view.study.locked ? "Back to your valley" : "I'm ready for the challenge", onclick: () => openApp("today") }), h("button", { className: "q", textContent: "Stop studying", onclick: () => act({ do: "session-end" }) }))]
      : [h("h2", { textContent: view.day ? view.day.title : "Recommendations are hidden" }), h("p", { className: "soft", textContent: view.day ? "Today's challenge is waiting. Recommendations come back when it's done." : "You've asked for YouTube to stay quiet." }), h("div", { className: "row" }, h("button", { className: view.day ? "main" : "", textContent: view.day ? "Open today's challenge" : "Open Aim Daily", onclick: () => openApp("today") }), pause(15, "Pause for 15 minutes"))]);
    autoplayOff();
    if (view.mode !== "strict" || view.study.allowed.includes(id)) return ungate(true);
    if (gated && gated !== id) ungate(false);
    const title = await titleOf(id);
    if (videoId() !== id || view.mode !== "strict" || !title || onTopic(title) || view.study.allowed.includes(id)) return videoId() === id ? ungate(true) : undefined;
    const player = $(YT.player);
    if (!player) return;
    const v = $(YT.video);
    if (gated !== id) { gated = id; wasPlaying = !v || !v.paused || v.currentTime < 1; }
    if (v && !v.paused) v.pause();
    const t = view.study.topics[view.study.topic], had = $('aim-daily[data-place="gate"]');
    const host = place("gate", player, ["gate", id], "cover", () => [h("div", {}, h("h2", { textContent: "Is this one part of what you're studying?" }), h("p", { textContent: t ? `You're looking into ${t.name.toLowerCase()}, and this title doesn't sound like it.` : `Its title doesn't sound like ${view.study.topics.map(x => x.name.toLowerCase()).join(", ")}.` }),
      h("div", { className: "row" }, h("a", { className: "b main", href: searchUrl(t || view.study.topics[0]), textContent: t ? "Back to " + t.name.toLowerCase() : "Look up " + view.study.topics[0].name.toLowerCase() }), h("button", { textContent: "Yes, watch it", onclick: async () => { ungate(true); view.study.allowed.push(id); await act({ do: "allow", video: id }); } })))]);
    if (!had) host.shadowRoot.querySelector("a")?.focus({ preventScroll: true });
  }
  // A video that starts, or is started, while the question is up waits for the answer.
  document.addEventListener("playing", e => { if (gated && e.target.matches?.(YT.video)) { wasPlaying = true; e.target.pause(); } }, true);
  for (const type of ["keydown", "keyup", "click", "dblclick"]) document.addEventListener(type, e => { if (e.target.closest?.('aim-daily[data-place="gate"]')) e.stopPropagation(); }); // the player's own shortcuts and click-to-play

  // Autoplay is YouTube's own switch. Turned off while quiet, and put back the way it was afterward.
  const MARK = "aimDailyAutoplay";
  const mark = v => { try { if (v === undefined) return localStorage.getItem(MARK); v ? localStorage.setItem(MARK, v) : localStorage.removeItem(MARK); } catch {} return null; };
  function autoplayOff() { const b = $(YT.autoplay, $(YT.player) || document); if (b?.getAttribute("aria-checked") === "true") { mark("on"); b.closest("button")?.click(); } }
  function autoplayBack() { if (mark() !== "on") return; const b = $(YT.autoplay, $(YT.player) || document); if (!b) return; if (b.getAttribute("aria-checked") === "false") b.closest("button")?.click(); mark(""); }

  function shorts() {
    const id = location.pathname.match(/^\/shorts(?:\/([\w-]*))?\/?$/)?.[1] ?? (/^\/shorts\/?$/.test(location.pathname) ? "" : null);
    if (!on() || id == null) return clear("shorts");
    document.querySelectorAll("video").forEach(v => v.pause());
    place("shorts", $(YT.shorts) || $(YT.app) || document.body, ["shorts", id], "cover", () => [h("div", {}, h("h2", { textContent: "Shorts are resting" }), h("p", { textContent: view.study ? "They'll be back when you're done studying." : view.day ? "They come back when today's challenge is done." : "You've asked for YouTube to stay quiet." }),
      h("div", { className: "row" }, h("button", { className: "main", textContent: view.day && !view.study ? "Open today's challenge" : "Open Aim Daily", onclick: () => openApp("today") }), id && h("a", { className: "b", href: "/watch?v=" + id, textContent: "Watch just this one" }), pause(15, "Pause for 15 minutes")))]);
  }
  document.addEventListener("playing", e => { if (on() && /^\/shorts(\/|$)/.test(location.pathname) && e.target.tagName === "VIDEO") e.target.pause(); }, true);

  // ---------------- keeping up with a page that never reloads ----------------
  function apply() {
    root.dataset.aimDaily = view.mode;
    if (!document.body) return;
    home(); feeds(); results(); shorts(); watch();
    if (!on()) autoplayBack();
  }
  let queued = false;
  const later = () => { if (!queued && (on() || $("aim-daily"))) { queued = true; setTimeout(() => { queued = false; apply(); }, 150); } };
  addEventListener("yt-navigate-finish", () => { ungate(false); apply(); });
  document.addEventListener("visibilitychange", () => { if (!document.hidden) refresh(); });
  try { chrome.storage.onChanged.addListener(() => refresh()); } catch {}
  const start = () => { new MutationObserver(list => { if (list.some(m => !m.target.closest?.("aim-daily") && ![...m.addedNodes].every(n => n.localName === "aim-daily"))) later(); }).observe(document.body, { childList: true, subtree: true }); new MutationObserver(later).observe(root, { attributes: true, attributeFilter: ["dark"] }); apply(); };
  document.body ? start() : document.addEventListener("DOMContentLoaded", start);
  refresh();
})();
