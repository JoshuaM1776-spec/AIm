// Aim Daily: the background. The only writer of the valley; the app, the popup, YouTube's pages and the
// website (bridge.js) all ask it. Nothing here, or anywhere in the extension, contacts a server.
importScripts("core/kit.js", "core/year.js", "core/spring-1.js", "core/spring-2.js", "core/spring-3.js", "core/council.js", "core/visits.js", "core/engine.js", "core/store.js");

const handle = makeAimStore({
  read: async () => (await chrome.storage.local.get("campaign")).campaign,
  write: v => chrome.storage.local.set({ campaign: v })
});

chrome.runtime.onMessage.addListener((m, sender, answer) => {
  if (sender.id !== chrome.runtime.id || !m || typeof m.do !== "string") return;
  if (m.do === "open") { openApp(m.page); answer({}); return; }
  handle(m).then(r => { answer(r); if (m.do !== "get" && m.do !== "youtube") badge(); }, e => { console.error(e); answer({ error: "That didn't save. Try again." }); });
  return true;
});

const PAGES = ["today", "research", "valley", "settings", "visit"];
// The app, in the tab it's already in if there is one.
async function openApp(page = "today") {
  const url = chrome.runtime.getURL("app.html"), hash = PAGES.includes(page) ? "#" + page : "";
  const [tab] = await chrome.runtime.getContexts({ contextTypes: ["TAB"], documentUrls: [url, ...PAGES.map(p => url + "#" + p)] });
  if (!tab) return chrome.tabs.create({ url: url + hash });
  await chrome.tabs.update(tab.tabId, { active: true, ...(tab.documentUrl === url + hash ? {} : { url: url + hash }) });
  chrome.windows.update(tab.windowId, { focused: true });
}

// A small dot on the icon while there's a challenge waiting for you.
async function badge() {
  const { state } = await handle({ do: "get" }), E = AimEngine, today = E.dateOf(Date.now()), ch = E.locked(state, today) ? null : E.current(state, today), waiting = !!ch;
  chrome.action.setBadgeBackgroundColor({ color: "#23704a" });
  chrome.action.setBadgeText({ text: waiting ? " " : "" });
  chrome.action.setTitle({ title: waiting ? `Aim Daily: ${E.headline(state, ch).title}` : "Aim Daily" });
}
const midnight = () => { const d = new Date(); d.setHours(24, 0, 5, 0); chrome.alarms.create("midnight", { when: d.getTime() }); };
chrome.alarms.onAlarm.addListener(() => { badge(); midnight(); });
chrome.runtime.onStartup.addListener(() => { badge(); midnight(); });
chrome.runtime.onInstalled.addListener(({ reason }) => { badge(); midnight(); if (reason === "install") openApp(); });
