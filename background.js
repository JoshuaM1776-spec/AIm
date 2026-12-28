// Aim — background service worker: the single writer for stored data (see store.js).
// Aim Free uses no AI and talks to no server. Aim Plus (plus.js) talks to Aim's server only
// after the user signs in, and only when config.js names a server.

importScripts("content/guess-shared.js", "content/weekly-shared.js", "store.js", "config.js", "plus.js", "sync.js");

// When Aim is removed, the website's goodbye page opens, if config.js names a website. Nothing is
// added to the address: the page learns nothing about you.
{
  const site = String(self.AIM_ABOUT?.siteUrl || "").trim().replace(/\/+$/, "");
  if (/^https:\/\/[^\s"']+$/.test(site)) chrome.runtime.setUninstallURL(`${site}/goodbye.html`).catch(() => {});
}

// Fires on first install and on every update or reload of the extension. A new install opens the
// welcome tour; an update from before onboarding existed skips it (see setOnboarding in store.js).
chrome.runtime.onInstalled.addListener(details => serial(async () => {
  await ensureMigrated();
  const { onboarding } = await chrome.storage.local.get("onboarding");
  if (details.reason === "install" && !onboarding) {
    await setOnboarding({});
    await chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
  } else if (details.reason === "update" && !onboarding) await setOnboarding({ seenAll: true });
  if (details.reason === "update") await chrome.storage.local.remove(["dailyCache", "dailyMine", "chToday"]);
  // A new release (0.88): the popup says so once, with a link to Help's What's new. Fixes within a
  // release (0.88.1, 0.88.2) say nothing.
  const now = chrome.runtime.getManifest().version, was = details.previousVersion || "";
  const release = v => String(v).split(".").slice(0, 2).join(".");
  if (details.reason === "update" && was && release(was) !== release(now)) await chrome.storage.local.set({ whatsNew: now });
}));

// Also checked before the first message after the worker starts, in case an update
// left a YouTube tab talking to the new worker before onInstalled finished.
let migrated = false;
async function ensureMigrated() {
  if (migrated) return;
  await migrateStorage();
  migrated = true;
}

// What the popup and settings page show.
async function fullState() {
  const d = await chrome.storage.local.get(["saved", "history", "avoid", "usage", "reasons"]);
  const status = await getStatus(), history = d.history || [];
  return { ...status, saved: d.saved || [], history, avoid: d.avoid || {}, reasons: (d.reasons || []).slice(-10).reverse(),
    week: weekSummary(d.usage || {}, history), recent: recentPurposes(history, status.purpose?.text),
    aimIsGoal: isAim(status.purpose), goalSuggestion: status.purpose && !isAim(status.purpose) ? suggestGoal(status.purpose.text) : null };
}

// What a YouTube tab needs to know.
async function tabState() {
  const { avoid = {}, history = [], paused = [], saved = [] } = await chrome.storage.local.get(["avoid", "history", "paused", "saved"]);
  const status = await getStatus();
  return { ...status, settings: { ...status.settings, avoid }, recent: recentPurposes(history, status.purpose?.text),
    // A goal or a session (0.67): what to call it, and a goal to suggest for a session.
    aimIsGoal: isAim(status.purpose), goalSuggestion: status.purpose && !isAim(status.purpose) ? suggestGoal(status.purpose.text) : null,
    // The homepage shows at most two set-aside aims; the aims page shows everything.
    paused: paused.slice(0, 2).map(p => summary(p, "paused")), pausedCount: paused.length,
    currentVideos: status.purpose ? recentVideos(status.purpose) : [],
    // A lesson on a plan: where it sits, for the panel beside the video.
    lesson: status.purpose?.pathRef ? await lessonContext(status.purpose.pathRef) : null,
    // The aim's subject, for its picture where it has no video yet (the same as its book in the Library).
    purposeSubject: status.purpose ? aimSubject(status.purpose).id : null,
    // Today's piece of each plan with a week (0.80), for Home.
    today: await weekToday(),
    // "Saved for later", newest first, for the homepage and the start of a break.
    saved: saved.slice(-12).reverse(), savedCount: saved.length };
}

// A family's plan is for one day: on a new day (or after half an hour), fetch it again.
let familyAt = 0, outboxAt = 0;
function familyFresh() {
  chrome.storage.local.get("homeschool").then(({ homeschool: hs }) => {
    // A new day asks right away, but never more than once a minute (offline, or the server failing).
    const due = hs?.date !== todayKey() ? Date.now() - familyAt > 60_000 : Date.now() - familyAt > 30 * 60_000;
    if (hs?.family && due) { familyAt = Date.now(); studentRefresh(); }
  });
}

// Changes to stored data run one at a time (see serial in store.js).
const writes = {
  "backup-import": (m, sender) => (ownPage(sender) ? backupImport(m.backup) : { result: "error", message: "Not from here." }),
  // Erasing also signs this browser out of Aim Plus; the account and what it keeps stay (Settings →
  // Aim Plus → Delete account removes those).
  "erase-all": async (m, sender) => {
    if (!ownPage(sender)) return { result: "error", message: "Not from here." };
    await plusSignOut().catch(() => {});
    return eraseAll();
  },
  "whats-new-seen": async () => { await chrome.storage.local.remove("whatsNew"); return { result: "applied" }; },
  "tick": m => recordTick(Math.min(30, Math.max(0, Number(m.seconds) || 0)), m.video?.id ? m.video : null),
  "purpose-start": m => startPurpose({ text: m.text, search: m.search, limitMin: m.limitMin, video: m.video, learn: m.learn }),
  "learn-cache": m => saveLearnCache(m.channels),
  "learn-seen": () => learnSeen(),
  "purpose-pivot": m => pivotPurpose(m.text, m.limitMin, m.video),
  "purpose-limit": m => setPurposeLimit({ minutes: m.minutes, add: m.add }),
  "purpose-refine": m => refinePurpose(m.text, !!m.deeper),
  "purpose-search": m => addSearch(m.query),
  "purpose-allow": m => allowVideos({ query: m.query, videos: m.videos, lists: m.lists }),
  "video-check": m => checkVideo(m.video),
  "memory-add": m => memoryAdd(m.items, m.aimId),
  "memory-forget": m => memoryForget(m.id),
  "memory-offered": m => memoryOffered(m.id),
  "review-offered": () => reviewOffered(),
  "goal-answer": m => goalAnswer(m.aimId, m.answer),
  "weekly-play-save": m => weeklyPlaySave(m.state, !!m.playtest),
  "weekly-playtest-set": m => weeklyPlaytestSet(m.week, m.story),
  "path-add": m => pathAdd({ interest: m.interest, goal: m.goal, why: m.why, syllabus: m.syllabus }),
  "path-remove": m => pathRemove(String(m.id || "")),
  "path-plan-save": m => pathPlanSave(String(m.id || ""), m.plan),
  "path-lesson-begin": m => pathLessonBegin(String(m.id || ""), String(m.lessonId || "")),
  "path-outside": m => pathOutsideDone(String(m.id || ""), String(m.outsideId || ""), m.done !== false),
  "guess-save": m => guessSave(String(m.aimId || ""), { partId: String(m.partId || ""), text: m.text, skip: !!m.skip }),
  "close-save": m => closeSave(String(m.aimId || ""), { partId: String(m.partId || ""), next: m.next }),
  "challenge-result": m => challengeResult(String(m.aimId || ""), { outcome: m.outcome, answer: m.answer, shown: m.shown }),
  "personal-reasons": m => personalReasons(m.reasons),
  "aim-goal": m => aimGoal(String(m.aimId || ""), m.on !== false, m.text || ""),
  "review-result": m => reviewResult(m.key, m.outcome),
  "talk-offered": m => talkOffered({ aimId: m.aimId, answer: m.answer }),
  "talk-marks": m => talkMarks(m.aimId, m.marks),
  "path-week": m => pathWeekSet(String(m.id || ""), m.week || null),
  "weekly-seen": m => weeklySeenSave(m.week),
  "weekly-hints-save": m => (m.playtest ? { result: "applied" } : weeklyHintsSave(m.week, m.title, m.shown)),
  "lesson-step": m => lessonStep(String(m.aimId || ""), m.index, { note: m.note, skip: m.skip === true }),
  "talk-verdict": m => talkVerdict(m.aimId, m.verdict),
  "captions-stat": m => captionsStat(!!m.found),
  "aim-notes": m => setAimNotes(String(m.id || ""), m.text),
  "ref-add": m => refAdd({ name: m.name, kind: m.kind, level: m.level, region: m.region, text: m.text }),
  "ref-update": m => refUpdate(String(m.id || ""), m.fields || {}),
  "ref-remove": m => refRemove(String(m.id || "")),
  "aim-gaps": m => gapsUpdate(String(m.aimId || ""), { add: m.add, videoFor: m.videoFor, resolve: m.resolve }),
  "chain-save": m => chainSave(String(m.aimId || ""), m.chain || {}),
  "scenario-save": m => scenarioSave(String(m.aimId || ""), m.scenario || {}),
  "practice-set": m => practiceSet(m.aimId, { practice: m.practice, tried: !!m.tried, note: m.note }),
  "map-remove": m => mapRemove(m.partId),
  "purpose-done": m => finishPurpose(m.outcome),
  "purpose-pause": () => pausePurpose(),
  "study-start": m => startStudy({ title: m.title, scopeNote: m.scopeNote, topics: m.topics, notes: m.notes }),
  "study-update": m => updateStudy({ topicId: m.topicId, videos: m.videos, current: m.current, check: m.check, end: !!m.end, apply: m.apply, applyDone: m.applyDone }),
  "librarian-apply": m => applyLibrarian({ request: m.request, answer: m.answer, newTarget: !!m.newTarget }),
  "librarian-picks": m => savePicks({ query: m.query, groups: m.groups }),
  "purpose-resume": m => resumePurpose(String(m.id || "")),
  "paused-drop": m => dropPaused(String(m.id || "")),
  "purpose-rate": m => ratePurpose(m.id, m.outcome),
  "break-start": m => startBreak({ minutes: m.minutes, oneVideoId: m.oneVideoId, theme: m.theme }),
  "theme-videos": m => addThemeVideos(m.videos),
  "target-notes": m => setTargetNotes(m.text),
  "break-extend": m => extendBreak(m.minutes),
  "break-end": () => endBreak(),
  "stop-clear": () => clearStop(),
  "reflection-clear": () => chrome.storage.local.remove("reflection").then(() => ({ result: "applied" })),
  "avoid": m => setAvoid(m.key, m.name, m.action, m.topic),
  "organize-apply": m => organizeApply({ reasons: m.reasons, groups: m.groups, channels: m.channels }),
  "subs-save": m => saveSubs(m.channels, !!m.complete),
  "design-applied": () => markDesigned(),
  "save": m => saveForLater(m.video || {}),
  "saved-remove": m => removeSaved(m.id),
  "reason": m => addReason({ kind: m.kind, text: m.text, detail: m.detail }),
  "history-clear": () => clearHistory(),
  "setting": m => setSetting(m.key, m.value),
  "homeschool-preview": m => setHomeschoolPreview(!!m.on),
  "interest": m => recordInterest({ topic: m.topic, subject: m.subject, source: m.source, answer: m.answer, note: m.note, ref: m.ref })
    .then(r => { if (r.refreshThemes) refreshThemes(); return r; }),
  "pathways-set": m => setPathways({ on: m.on, stage: m.stage, erase: !!m.erase }).then(r => { if (m.on) refreshThemes(); return r; }),
  "video-concepts-save": m => saveVideoConcepts(String(m.id || ""), m.data),
  "pathways-theme-seen": m => pathwayThemeSeen(m.name, !!m.dismiss),
  "exploration-start": m => explorationStart({ career: m.career, theme: m.theme, kind: m.kind, what: m.what, related: m.related }),
  "exploration-update": m => explorationUpdate({ id: m.id, step: m.step, content: m.content, done: m.done, saved: m.saved, reflection: m.reflection, end: !!m.end }),
  "onboarding": m => setOnboarding({ welcomed: m.welcomed, tip: m.tip, hsTour: m.hsTour, reset: !!m.reset }),
  "plan-start": m => planStart(String(m.id || "")),
  "plan-done": m => planDone(String(m.id || ""), m.done !== false)
};

// Chrome's dark toolbar hides the dark rings of the default icon, so pages that can see the
// color scheme (YouTube tabs, the popup) report it and the toolbar icon follows.
const ICONS = { light: "icons", dark: "icons/light" };
async function setToolbarTheme(dark) {
  const dir = dark ? ICONS.dark : ICONS.light;
  await chrome.action.setIcon({ path: { 16: `${dir}/16.png`, 32: `${dir}/32.png`, 48: `${dir}/48.png` } });
  return { result: "applied" };
}

const reads = {
  "open-options": m => chrome.tabs.create({ url: chrome.runtime.getURL("options.html" + ({ advanced: "#advanced", account: "#plus", learn: "#learn" }[m.section] || "")) }).then(() => ({ result: "applied" })),
  "theme": m => setToolbarTheme(!!m.dark),
  "status": () => { familyFresh(); return tabState(); },
  "state": () => fullState(),
  "search-check": m => checkSearch(m.query),
  "talk-session": m => talkSession(m.id || null),
  "talk-offer": m => talkOffer(m.aimId),
  "memory-for": m => memoryFor(m.id || null),
  "memory-match": m => memoryMatch(m.title),
  "review-due": () => reviewDue(),
  "goal-offer": () => goalOffer(),
  "paths": () => pathsView(),
  "path-get": m => pathGet(String(m.id || "")),
  "path-next": m => pathNext(String(m.id || "")),
  "path-context": m => pathContext(String(m.id || "")),
  "challenge-known": m => challengeKnown(String(m.interest || "")),
  "weekly-get": m => weeklyGet(!!m.refresh),
  "weekly-peek": () => weeklyPeek(),
  "weekly-playtest": () => weeklyPlaytestGet(),
  "memory-list": () => memoryList(),
  "captions-stats": () => captionsStats(),
  "aim-get": m => aimGet(String(m.id || "")),
  "ref-list": () => refList(),
  "ref-match": m => refMatches(String(m.about || "").slice(0, 600)),
  "ref-excerpts": m => refExcerpts(Array.isArray(m.ids) ? m.ids.map(String) : [], String(m.about || ""), Math.min(20000, Number(m.maxChars) || 12000)),
  "targets": () => readAll().then(resumable),
  "record": async () => learningRecord({ ...(await readAll()), paths: await pathsAll() }),
  "backup-export": (m, sender) => (ownPage(sender) ? backupExport() : { result: "error", message: "Not from here." }),
  "channels-page": () => channelsPage(),
  "open-design": m => chrome.tabs.create({ url: chrome.runtime.getURL("options.html" + (/^(home|shorts|watching)$/.test(m.stage || "") ? `#${m.stage}` : "#design")) }).then(() => ({ result: "applied" })),
  "open-path": m => chrome.tabs.create({ url: chrome.runtime.getURL(`path.html?id=${encodeURIComponent(String(m.id || ""))}`) }).then(() => ({ result: "applied" })),
  "open-channels": () => chrome.tabs.create({ url: chrome.runtime.getURL("channels.html") }).then(() => ({ result: "applied" })),
  "review-shorts": m => rankReviewShorts(m.shorts),
  "open-study": () => chrome.tabs.create({ url: chrome.runtime.getURL("study.html") }).then(() => ({ result: "applied" })),
  "open-welcome": () => chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") }).then(() => ({ result: "applied" })),
  "pathways": () => readPathways(),
  "video-concepts-get": m => getVideoConcepts(String(m.id || "")),
  "pathways-refresh": () => refreshThemes(true),
  "open-pathways": m => {
    const q = new URLSearchParams();
    if (typeof m.theme === "string" && m.theme.trim()) q.set("theme", m.theme.trim().slice(0, 80));
    return chrome.tabs.create({ url: chrome.runtime.getURL("pathways.html" + (q.size ? "?" + q : "")) }).then(() => ({ result: "applied" }));
  },
  // From the homepage's top bar (same: true), the Library opens in the same tab, like a place.
  "open-targets": (m, sender) => (m.same && sender?.tab?.id ? chrome.tabs.update(sender.tab.id, { url: chrome.runtime.getURL("targets.html") })
    : chrome.tabs.create({ url: chrome.runtime.getURL("targets.html") })).then(() => ({ result: "applied" })),
  "open-scenario": m => chrome.tabs.create({ url: chrome.runtime.getURL(`scenario.html?aim=${encodeURIComponent(String(m.aimId || ""))}`) }).then(() => ({ result: "applied" })),
  "open-aim": m => chrome.tabs.create({ url: chrome.runtime.getURL(`aim.html?id=${encodeURIComponent(String(m.id || ""))}`) }).then(() => ({ result: "applied" })),
  "open-record": () => chrome.tabs.create({ url: chrome.runtime.getURL("record.html") }).then(() => ({ result: "applied" })),
  "open-help": () => chrome.tabs.create({ url: chrome.runtime.getURL("help.html") }).then(() => ({ result: "applied" })),
  // YouTube tabs may only learn whether to offer Plus features.
  "plus-brief": () => plusBrief(),
  // The librarian's two tasks, which YouTube tabs may call for a signed-in account (see plus.js).
  "librarian": m => plusLibrarian(m.task, m.input)
};

// Pathways: look for themes in the student's "Want more of this?" answers (Aim Plus, and only once
// Pathways is on). Runs outside the write queue, since it waits on the network.
let themesRunning = null;
function refreshThemes(force = false) {
  themesRunning ||= (async () => {
    const { pathways, interests } = await readPathways();
    if (!pathways.on || !plusConfigured()) return { result: "skipped" };
    const recent = interests.slice(-60);
    const r = await plusCall("pathways-themes", { stage: pathways.stage || "other",
      items: recent.map(x => ({ topic: x.topic, answer: x.answer, note: x.note })) }).catch(e => ({ error: String(e.message || e) }));
    if (r.error) return { result: "error", message: r.error };
    await serial(() => savePathwayThemes(Array.isArray(r?.themes) ? r.themes : [], recent.map(x => x.id)));
    return { result: "applied", themes: Array.isArray(r?.themes) ? r.themes.length : 0 };
  })().finally(() => { themesRunning = null; });
  return force ? themesRunning : (themesRunning.catch(() => {}), { result: "started" });
}

// This week's Weekly Challenge for a YouTube tab: cached for the week, asked again hourly while it isn't
// out yet; the same story for everyone, so no account is needed. The fetch stays out of serial().
// This week's story from Aim's server (which stands in the latest one, or the first story, when none is
// published for the week). When the server can't be reached, or is older and has none, the first story,
// built in, so the box is never empty. A stand-in is kept like any story, and asked about again hourly.
async function weeklyGet(refresh = false) {
  const c = await weeklyCached();
  if (c.fresh && (c.story || !refresh)) return c;
  const standIn = async extra => {
    const story = c.story && c.from !== "week" ? c.story : await weeklyFirstStory();
    const from = c.story && c.from !== "week" ? c.from : "first";
    if (story) await serial(() => weeklyCacheSave(c.week, story, from));
    return { ...c, ...extra, story, from, fresh: true };
  };
  try {
    const r = await plusWeeklyCurrent(localDay());
    if (r.unavailable) return standIn({ unavailable: true });
    if (!r.story) return standIn({});
    await serial(() => weeklyCacheSave(c.week, r.story, r.from));
    return { ...c, story: r.story, from: r.from, fresh: true };
  } catch (e) {
    // "problem", not "error": the page drops any answer with an error, and the story has to reach it.
    return standIn({ problem: String(e.message || e) });
  }
}
// The homepage's first look: this week's story as kept here; with none kept yet, the first story, built
// in, shown at once while this week's is asked for (weeklyGet), which replaces it if it's different.
async function weeklyPeek() {
  const c = await weeklyCached();
  if (c.story) return c;
  const story = await weeklyFirstStory();
  return story ? { ...c, story, from: "first", standIn: true } : c;
}

// Your data (0.88): a backup, a restore or erasing everything comes only from Aim's own pages.
const ownPage = sender => !!sender?.url?.startsWith(chrome.runtime.getURL(""));

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (sender.id !== chrome.runtime.id || !msg) return;
  // Account messages come only from Aim's own pages, never from YouTube tabs.
  const p = plusHandlers[msg.type];
  if (p) {
    if (!sender.url?.startsWith(chrome.runtime.getURL(""))) return;
    if (msg.type !== "plus-status" && !plusConfigured()) { sendResponse({ error: "Aim Plus isn't available yet." }); return; }
    p(msg).then(res => sendResponse(res ?? null), e => sendResponse({ error: String(e.message || e), code: e.code || "" }));
    return true;
  }
  const w = writes[msg.type], r = reads[msg.type];
  if (!w && !r) return;
  // Make sure stored data is current before anything reads or changes it.
  const run = w ? serial(async () => { await ensureMigrated(); return w(msg, sender); })
    : serial(ensureMigrated).then(() => r(msg, sender));
  run.then(res => sendResponse(res ?? null), e => sendResponse({ error: String(e.message || e) }));
  if (SYNC_AFTER.has(msg.type)) run.then(syncSoon, () => {});
  // A student's lesson done (or watched to the end): tell the family's side soon.
  // Reports waiting to go to the parent: try after a lesson, and at most once a minute from ticks.
  if (msg.type === "plan-done" || (msg.type === "tick" && Date.now() - outboxAt > 60_000))
    run.then(() => chrome.storage.local.get("hsOutbox")).then(d => { if (d.hsOutbox?.length) { outboxAt = Date.now(); studentRefresh(); } }, () => {});
  return true;
});
