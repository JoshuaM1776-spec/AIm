// Aim Plus end to end: loads a copy of the extension pointed at a local stand-in for Supabase
// (Auth plus the real AI endpoint from supabase/functions/ai/, with a scripted Claude and an in-memory
// database), signs in through Settings, and uses Aim Plus on YouTube and Aim's pages.
// Set SHOTS=/some/dir to save screenshots.
// Run: node --experimental-strip-types tests/plus.test.mjs   (needs Playwright, like browser.test.js)
import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { handle } from "../supabase/functions/ai/handler.ts";
import { memDb, memSync, memWeekly } from "./helpers/memdb.mjs";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
// The Weekly Challenge's sample story, as Aim's drafting would return it (a flat chapter: the event as text).
const SAMPLE = JSON.parse(fs.readFileSync(path.join(ROOT, "weekly-sample.json"), "utf8"));
const WEEKLY_DRAFT = { ...SAMPLE, chapters: SAMPLE.chapters.map(c => ({ ...c, event: c.event?.text || "" })) };

// ---------- stand-in server ----------
const CODE = "123456";
const LINK_TOKEN = "b3c1f0e2a9d84c7f9e6a5b4c3d2e1f00aabbccdd";
const ev = (rating, evidence) => ({ rating, evidence, misconception: "", applied: false, note: "" });
const srv = { deletedUsers: [], rankCalls: 0, lastAskPrompt: "", talk: [], talkPrompts: [],
  ask: [
    { target: "Replace the alternator on my 2014 Tacoma", kind: "project", note: "The steps differ between the 2.7L and 4.0L engines.",
      searches: ["2014 tacoma alternator replacement", "tacoma alternator removal tools"], question: "Which engine does it have?",
      options: ["2.7L four-cylinder", "4.0L V6"], same_target: true },
    { target: "Replace the alternator on my 2014 Tacoma", kind: "project", note: "Here are V6-specific walkthroughs.",
      searches: ["2014 tacoma 4.0 v6 alternator replacement"], question: "", options: [], same_target: true }
  ],
  rank: req => ({ groups: [{ label: "Start here", videos: [{ id: "alt1aaa", reason: "Covers the 2014 Tacoma specifically" }, { id: "alt2bbb", reason: "Shows the tools you need" }] }] }),
  director: [
    { evaluation: ev("sound", "glucose and oxygen"), next: { action: "follow_up", objective: 1, student: "ivy", kind: "application", question: "So what does the plant do with that glucose later?" } },
    { evaluation: ev("partial", "stores the glucose as starch"), next: { action: "next_objective", objective: 2, student: "reese", kind: "question", question: "How do we know light is needed at all?" } },
    { evaluation: ev("unclear", ""), next: { action: "next_objective", objective: 3, student: "grant", kind: "question", question: "Which part of the cell, exactly?" } }
  ], scenario: [
    { title: "Picnic in the park", dispatch: "34-year-old female, trouble breathing at a park.", message: "She's sitting up, wheezing, hives on her arms and lips swelling.",
      readings: { hr: 128, sbp: 82, dbp: 50, rr: 28, spo2: 89, etco2: -1, gcs: 14, glucose: -1, rhythm: "sinus tachycardia", skin: "flushed, hives" }, done: false, debrief: { happening: "", why: "", counteracted: "", well: [], missed: [] } },
    { title: "", dispatch: "", message: "You give the auto-injector at 0.5 mg [R1.1]. Within minutes her wheezing eases.", readings: { ...{ hr: 128, sbp: 82, dbp: 50, rr: 28, spo2: 89, etco2: -1, gcs: 14, glucose: -1, rhythm: "sinus tachycardia", skin: "flushed, hives" }, hr: 112, sbp: 104, spo2: 94 }, done: false,
      debrief: { happening: "", why: "", counteracted: "", well: [], missed: [] } },
    { title: "", dispatch: "", message: "You hand her over at the ED with a clear report.", readings: { ...{ hr: 128, sbp: 82, dbp: 50, rr: 28, spo2: 89, etco2: -1, gcs: 14, glucose: -1, rhythm: "sinus tachycardia", skin: "flushed, hives" }, hr: 104, sbp: 112, spo2: 96 }, done: true,
      debrief: { happening: "Anaphylaxis from a bee sting.", why: "Histamine widened her vessels and swelled her airway.", counteracted: "Epinephrine 0.3 mg IM [R1.1] tightens vessels and opens airways.",
        well: ["You recognized the swelling early."], missed: ["Reassess after the epinephrine, as the protocol says [R1.1]."] } }
  ], deeper: [
    { what: "Histamine makes the walls of small blood vessels leaky and wide [R1.1].", why: "It loosens the joins between the cells lining them.", counter: "Epinephrine tightens the vessels again.",
      next: "Why does histamine loosen those joins?", floor: false, floor_note: "", background: false },
    { what: "Her pressure falls because fluid leaves the vessels.", why: "Less fluid in the pipes means less pressure.", counter: "", next: "Why do the vessels widen?", floor: false, floor_note: "", background: true }
  ], sent: [], refreshes: 0, revoked: 0, aiCalls: 0, plan: "free", expiresIn: 3600, sessions: new Map(), n: 0 };
const user = { id: "u1", email: "learner@example.com" };
function issue() {
  const access = `acc-${++srv.n}`, refresh = `ref-${srv.n}`;
  srv.sessions.set(access, { refresh, live: true });
  return { access_token: access, refresh_token: refresh, token_type: "bearer", expires_in: srv.expiresIn,
    expires_at: Math.floor(Date.now() / 1000) + srv.expiresIn, user };
}
const usage = [];
const deps = {
  getUser: async t => (srv.sessions.get(t)?.live ? user : null),
  getPlan: async () => srv.plan,
  usageSince: async () => ({ calls: usage.length, tokens: usage.length * 25 }),
  begin: async () => (usage.push(1), { usageId: usage.length, limited: null }),
  finish: async () => {},
  callClaude: async req => {
    srv.aiCalls++;
    const props = Object.keys(req.schema?.properties || {});
    const reply = !req.schema ? "ready" : JSON.stringify(
      // The Weekly Challenge (weekly.ts): its draft, and the narrator's three kinds of turn.
      props.includes("chapters") ? (srv.weeklyPrompts = [...(srv.weeklyPrompts || []), req.prompt], WEEKLY_DRAFT)
      : props.includes("said") ? (srv.weeklyPrompts = [...(srv.weeklyPrompts || []), req.prompt], { said: "The council nods: six bar on a four-and-a-half bar line leaves room to spare.",
          weighed: ["the pipe's rating against the pressure at the bottom", "a safety margin"], missed: ["carrying and installing it on a mountain path"] })
      : props.length === 1 && props[0] === "answer" ? (srv.weeklyPrompts = [...(srv.weeklyPrompts || []), req.prompt], { answer: "The team knows PN ratings are in bar, held continuously." })
      : props.includes("showed") ? (srv.weeklyPrompts = [...(srv.weeklyPrompts || []), req.prompt], { summary: "You worked the numbers before you spent the money, and it showed.",
          showed: ["Turning a flow rate into a daily total", "Rating a pipe for its lowest point"], next: [{ topic: "Friction loss", why: "Long pipes lose pressure as water flows.", search: "friction loss in pipes explained" }] })
      : props.includes("marks") ? (srv.talkPrompts.push(req.prompt), srv.talk.shift())
      : props.includes("units") ? (srv.pathPrompts = [...(srv.pathPrompts || []), req.prompt], (!req.prompt.includes("INTEREST: Biology") && srv.pathPrompts.filter(x => !x.includes("INTEREST: Biology")).length === 1 ? {
          title: "Earn a private pilot's license", scope: "The ground knowledge for a private pilot certificate; flying needs an instructor.", measure: "Ground knowledge",
          confirm: "Requirements change: confirm them with your flight instructor and the FAA.",
          units: [{ title: "How a plane flies", about: "Lift, weight, thrust and drag", lessons: 2 }, { title: "Weather", about: "What pilots read in the sky", lessons: 2 }, { title: "Airspace", about: "Who flies where", lessons: 1 }],
          outside: [{ title: "Get an FAA medical certificate", after: 2, note: "From an aviation medical examiner, before flying solo." }],
          lessons: [
            { title: "How does a wing make lift?", kind: "understand", minutes: 20, difficulty: "intro", why: "Everything else builds on it.", success: "Explain how a wing makes lift, in your own words.", materials: [], safety: "", unit: 1,
              plan: [{ do: "watch", title: "Lift", look: "Air turned downward", minutes: 8, search: "how does a wing make lift", source: "none", guess: "What do you think a wing does to the air?" },
                { do: "read", title: "On lift", look: "How the wing turns the air down", minutes: 6, search: "wing lift downwash", source: "faa", guess: "" },
                { do: "try", title: "Paper wing", look: "Fold a sheet into a wing and blow across it. What moves?", minutes: 3, search: "", source: "none", guess: "" },
                { do: "explain", title: "Why the air goes down", look: "Why does turning air down push a wing up?", minutes: 2, search: "", source: "none", guess: "" },
                { do: "show", title: "Attempt", look: "", minutes: 3, search: "", source: "none", guess: "" }] },
            { title: "Why can a plane stall at any speed?", kind: "understand", minutes: 20, difficulty: "intro", why: "Stalls are about angle.", success: "Explain why a stall depends on angle of attack.", materials: [], safety: "", unit: 1,
              plan: [{ title: "Angle of attack", look: "", minutes: 12, search: "angle of attack explained", guess: "What makes a wing stop lifting?" }, { title: "Attempt", look: "", minutes: 8, search: "", guess: "" }] }] }
        : req.prompt.includes("INTEREST: Biology") ? { title: "Biology 110", scope: "Unit 3, as your syllabus lists it.", measure: "Unit 3", confirm: "",
          units: [{ title: "Cells", about: "", lessons: 1 }, { title: "Cellular respiration", about: "", lessons: 2 }, { title: "Review", about: "", lessons: 1 }], outside: [],
          lessons: [{ title: "What does glycolysis make?", kind: "understand", minutes: 20, difficulty: "intro", why: "It starts respiration.", success: "Explain what glycolysis makes, and where.", materials: [], safety: "", unit: 2,
            plan: [{ do: "watch", title: "Glycolysis", look: "", minutes: 10, search: "what glycolysis makes", source: "none", guess: "" }, { do: "show", title: "Attempt", look: "", minutes: 5, search: "", source: "none", guess: "" }] }] }
        : { title: "x", scope: "", measure: "", confirm: "", units: [], outside: [], lessons: [] }))
      : props.includes("first_question") ? { type: "concepts", first_question: "What does a plant actually make during photosynthesis?",
          objectives: ["Explain what photosynthesis produces", "Explain the role of light", "Explain where it happens in the cell"] }
      : props.includes("shows") ? (srv.applyPrompt = req.prompt, { title: "Trace a sugar cube", task: "Follow one glucose molecule from breakfast to ATP and draw where each step happens.",
          steps: ["Draw a cell", "Mark glycolysis", "Mark the Krebs cycle"], shows: "You can explain where ATP comes from.", minutes: 30, safety: "" })
      : props.includes("floor_note") ? (srv.deeperPrompts = [...(srv.deeperPrompts || []), req.prompt], srv.deeper.shift())
      : props.includes("debrief") ? (srv.scenarioPrompts = [...(srv.scenarioPrompts || []), req.prompt], srv.scenario.shift())
      : props.includes("evaluation") ? srv.director.shift()
      : props.includes("hint") ? { hint: "Think about what the plant keeps for later." }
      : props.includes("topics") ? (srv.studyPrompt = req.prompt, { title: "Cellular respiration", scope_note: "",
          topics: [{ title: "Glycolysis", brief: "Glucose is split into pyruvate in the cytoplasm.", searches: ["glycolysis explained"] },
            { title: "Krebs cycle", brief: "Pyruvate's carbon is released as CO2 in the mitochondria.", searches: ["krebs cycle explained"] }] })
      // Pathways (pathways.ts), told apart by their schemas.
      : props.includes("regulated") ? (srv.videoCalls = (srv.videoCalls || 0) + 1, srv.videoPrompt = req.prompt, { subject: "Biology", regulated: false, references: [],
          concepts: [{ name: "Glycolysis", summary: "Glucose is split into two pyruvate.", chapter: 1, basis: "listed",
              contexts: [{ label: "Glycolysis in sprinting muscles", search: "glycolysis during sprinting" }, { label: "Fermentation in bread dough", search: "yeast fermentation bread glycolysis" }] },
            { name: "ATP yield", summary: "The energy glycolysis makes.", chapter: -1, basis: "likely", contexts: [] }] })
      : props.includes("uses") ? (srv.wherePrompt = req.prompt, { intro: "Algebra is how people find an unknown.",
          uses: [{ field: "Aviation", how: "Pilots plan fuel.", problem: "A plane burns 9 gallons an hour. How long do 45 gallons last?", hint: "Divide.", answer: "5 hours" }] })
      : props.includes("themes") ? { themes: [{ name: "aviation", offer: "You've been exploring aviation. Want to see some of the careers connected to it?",
          evidence: [...req.prompt.matchAll(/^(\d+)\. [^\n]*: (yes|maybe)/gm)].map(m => Number(m[1])) }] }
      : props.includes("careers") ? (srv.careersPrompt = req.prompt, { careers: [{ title: "Aircraft Mechanic", what: "Inspects and repairs aircraft.", connection: "You like how planes work." },
          { title: "Air Traffic Controller", what: "Guides aircraft safely.", connection: "Flight, from the ground." }] })
      : props.includes("tagline") ? { tagline: "Keep aircraft safe and ready to fly.", environment: "Hangars and shops", physical: "Moderate to high: lifting, ladders",
          education: "Certificate, apprenticeship or military", enjoy_if: ["You enjoy hands-on problem solving", "You like tools and machinery", "You like exact, careful work"], overview_search: "aircraft mechanic explained" }
      : props.includes("realities") ? { summary: "Inspections, repairs and a lot of paperwork.", realities: ["Every step is logged", "Night shifts happen"], searches: ["aircraft mechanic day in the life", "what I wish I knew before becoming an aircraft mechanic"] }
      : props.includes("client") ? { title: "Inspect a bicycle like an aircraft", client: "A cycling club", brief: "They want every bike checked before a race.",
          constraints: ["One hour per bike", "Every step logged"], deliverable: "A signed inspection log", materials: ["A bicycle", "A notebook"],
          steps: ["Write the checklist", "Inspect", "Log it"], rubric: [{ criterion: "Complete log", good: "Every item checked and signed" }],
          time: "One afternoon", together: true, together_reason: "Uses tools on a real bike.", skills: ["Attention to detail"] }
      : props.length === 1 && props[0] === "questions" ? { questions: ["Which steps make the most ATP?", "Where does each stage happen?"] }
      : props.includes("questions") ? { questions: ["What surprised you most?", "What does a hard day look like?"], ways: ["Ask family friends"], searches: ["aircraft hangar tour"] }
      : props.includes("routes") ? { skills: ["Troubleshooting"], knowledge: ["Aircraft systems"], study_next: ["Basic electricity"],
          routes: [{ route: "Aviation maintenance school", what: "An approved program, then exams.", time: "18 to 24 months" }] }
      : props.includes("searches") ? (srv.lastAskPrompt = req.prompt, srv.ask.shift())
      : props.includes("groups") ? (srv.rankCalls++, srv.rank(req))
      : { summary: "You explained what photosynthesis produces. Light and location weren't covered yet.", strengths: ["What photosynthesis produces"],
          objectives: [{ index: 1, note: "Clear and accurate.", explanation: "", search: "" },
            { index: 2, note: "Skipped.", explanation: "Light supplies the energy that drives the reactions.", search: "role of light in photosynthesis" }],
          next_step: "Review the light-dependent reactions." });
    return { ok: true, text: reply, model: "test", inputTokens: 20, outputTokens: 5 };
  },
  db: memDb(),
  account: {
    exportData: async () => ({ profile: { plan: srv.plan }, aiUsage: usage.map(() => ({ task: "x" })), learners: [...deps.db.learners.keys()].map(id => ({ id })),
      assessments: [...deps.db.assessments.values()], assessmentTurns: [], progress: deps.db.progress }),
    deleteUser: async id => { srv.deletedUsers.push(id); for (const v of srv.sessions.values()) v.live = false; }
  },
  // Stripe stand-in: Checkout and the portal are pages on this server.
  billing: {
    info: async () => ({ customer: srv.plan === "plus" ? "cus_test" : null, status: srv.plan === "plus" ? "active" : null,
      renewsAt: srv.plan === "plus" ? "2026-11-18T12:00:00Z" : null, cancelAtPeriodEnd: false }),
    checkout: async () => `${base}/stripe/checkout`,
    portal: async () => `${base}/stripe/portal`,
    close: async customer => { srv.closedCustomers = [...(srv.closedCustomers || []), customer]; }
  },
  sync: memSync(),
  weekly: memWeekly(),
  now: () => new Date(),
  config: { origins: [], limits: { dayCalls: 300, dayTokens: 400000, minuteCalls: 20 }, maxBodyBytes: 16384, maxSyncBytes: 1024 * 1024, editors: ["learner@example.com"] }
};

const server = http.createServer(async (req, res) => {
  const body = await new Promise(r => { let b = ""; req.on("data", c => (b += c)); req.on("end", () => r(b)); });
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/functions/v1/ai") {
    // A server that's down, or answers with an error (0.82.1): the box still shows a story.
    // A server from before 1.0, which takes no learning plans.
    if (srv.oldSync && body.includes('"task":"sync"') && body.includes('"kind":"path"')) { res.writeHead(400, { "Content-Type": "application/json", "Access-Control-Allow-Origin": req.headers.origin || "*" }); return res.end(JSON.stringify({ ok: false, error: { code: "sync", message: "Unknown item kind." } })); }
    if (srv.weeklyDown && body.includes('"weekly-current"')) { res.writeHead(500, { "Content-Type": "application/json" }); return res.end(JSON.stringify({ ok: false, error: { code: "server", message: "boom" } })); }
    const r = await handle(new Request("http://x" + req.url, { method: req.method, headers: req.headers, body: req.method === "POST" ? body : undefined }), deps);
    res.writeHead(r.status, Object.fromEntries(r.headers));
    return res.end(await r.text());
  }
  // Supabase Auth answers browsers from any origin.
  const cors = { "Access-Control-Allow-Origin": req.headers.origin || "*", "Access-Control-Allow-Headers": "apikey, authorization, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS" };
  if (req.method === "OPTIONS") { res.writeHead(204, cors); return res.end(); }
  const send = (status, data) => { res.writeHead(status, { ...cors, "Content-Type": "application/json" }); res.end(JSON.stringify(data)); };
  const isEmailLink = url.pathname === "/auth/v1/verify" && req.method === "GET"; // opened from the email, no key
  if (!isEmailLink && req.headers.apikey !== "anon-test-key") return send(401, { message: "No API key found in request" });
  const data = JSON.parse(body || "{}");
  // Supabase's default email: a link to /auth/v1/verify, which redirects back with the session in the #fragment.
  if (url.pathname === "/auth/v1/verify" && req.method === "GET") {
    const to = url.searchParams.get("redirect_to");
    if (url.searchParams.get("token") !== LINK_TOKEN) { res.writeHead(303, { Location: `${to}#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired` }); return res.end(); }
    const t = issue();
    res.writeHead(303, { Location: `${to}#access_token=${t.access_token}&refresh_token=${t.refresh_token}&expires_in=3600&token_type=bearer&type=magiclink` });
    return res.end();
  }
  if (url.pathname === "/auth/v1/user" && req.method === "GET") {
    const t = (req.headers.authorization || "").replace("Bearer ", "");
    return srv.sessions.get(t)?.live ? send(200, user) : send(401, { msg: "invalid JWT" });
  }
  if (url.pathname === "/auth/v1/otp") { srv.sent.push(data.email); srv.redirect = url.searchParams.get("redirect_to"); return send(200, {}); }
  if (url.pathname === "/auth/v1/verify") {
    if (data.token_hash) return data.token_hash === LINK_TOKEN && data.type === "magiclink" ? send(200, issue()) : send(403, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" });
    return data.token === CODE && data.email === user.email ? send(200, issue()) : send(403, { code: 403, error_code: "otp_expired", msg: "Token has expired or is invalid" });
  }
  if (url.pathname === "/auth/v1/token" && url.searchParams.get("grant_type") === "refresh_token") {
    const s = [...srv.sessions.entries()].find(([, v]) => v.refresh === data.refresh_token && v.live);
    if (!s) return send(400, { error: "invalid_grant", error_description: "Invalid Refresh Token" });
    s[1].live = false;
    srv.refreshes++;
    return send(200, issue());
  }
  if (url.pathname === "/auth/v1/logout") {
    const t = (req.headers.authorization || "").replace("Bearer ", "");
    if (srv.sessions.get(t)) { srv.sessions.get(t).live = false; srv.revoked++; }
    return send(204, {});
  }
  send(404, {});
});
await new Promise(r => server.listen(0, "127.0.0.1", r));
const base = `http://127.0.0.1:${server.address().port}`;

// ---------- the extension, configured for the stand-in ----------
const ext = fs.mkdtempSync(path.join(os.tmpdir(), "aim-ext-"));
for (const f of fs.readdirSync(ROOT)) if (!["tests", "supabase", "docs", "tools", ".git"].includes(f)) fs.cpSync(path.join(ROOT, f), path.join(ext, f), { recursive: true });
fs.writeFileSync(path.join(ext, "config.js"), `self.AIM_PLUS = { supabaseUrl: ${JSON.stringify(base)}, supabaseAnonKey: "anon-test-key" };`);

const userData = fs.mkdtempSync(path.join(os.tmpdir(), "aim-"));
const ctx = await chromium.launchPersistentContext(userData, {
  executablePath: process.env.CHROMIUM_PATH || undefined,
  headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`]
});
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent("serviceworker");
const extId = sw.url().split("/")[2];
await new Promise(r => setTimeout(r, 500));
await sw.evaluate(() => serial(() => setOnboarding({ seenAll: true }))); // first-time tips are checked in browser.test.js
const step = (name, ok, extra = "") => { console.log(`${ok ? "  ok  " : "  FAIL"} ${name}${extra ? "  — " + extra : ""}`); if (!ok) process.exitCode = 1; };

const opt = await ctx.newPage();
await opt.goto(`chrome-extension://${extId}/options.html`);
await opt.waitForSelector("#plus:not([hidden]) #plusEmail");
step("Settings shows Aim Plus when a server is configured", true);

await opt.fill("#plusEmail", "not an email");
await opt.click("button:text-is('Send sign-in email')");
await opt.waitForFunction(() => /Check the email/.test(document.getElementById("plusMsg").textContent));
step("rejects a malformed email without contacting the server", srv.sent.length === 0);

await opt.fill("#plusEmail", " Learner@Example.com ");
await opt.click("button:text-is('Send sign-in email')");
await opt.waitForSelector("#plusCode");
step("sends a code to the normalized address", srv.sent[0] === "learner@example.com", srv.sent.join());

await opt.fill("#plusCode", "000000");
await opt.click("button:text-is('Sign in')");
await opt.waitForFunction(() => /didn't work/.test(document.getElementById("plusMsg").textContent));
step("a wrong code explains itself", true);

await opt.fill("#plusCode", CODE);
await opt.click("button:text-is('Sign in')");
await opt.waitForSelector("text=Plan: Aim Free");
step("signs in and shows the plan", (await opt.textContent("#plusBody")).includes(user.email));
step("free plan has no AI check", await opt.$("button:text-is('Check connection')") === null);
const [checkout] = await Promise.all([ctx.waitForEvent("page"), opt.click("button:text-is('Upgrade to Plus')")]);
step("Upgrade to Plus opens the payment page in a new tab (Stripe's, never Aim's)", checkout.url().endsWith("/stripe/checkout"), checkout.url());
await checkout.close();
await opt.waitForSelector("button:text-is(\"What's in Plus\"):not([disabled])", { timeout: 10000 });
const [front] = await Promise.all([ctx.waitForEvent("page"), opt.click("button:text-is(\"What's in Plus\")")]);
await front.waitForSelector(".feature");
const frontText = await front.textContent("main");
step("the Plus page, before Plus: what it does and the way to upgrade", frontText.includes("Plus helps you learn from it") && !!(await front.$("button:text-is('Upgrade to Plus')")) &&
  (await front.$$(".feature")).length === 7 && !(await front.$(".feature .row")) && !/study session/i.test(frontText));
await front.close();

const local = await sw.evaluate(() => chrome.storage.local.get(null));
step("the session isn't in chrome.storage.local (YouTube tabs can read that)", !/"(acc|ref)-\d+"/.test(JSON.stringify(local)));

srv.plan = "plus";
const [welcomePage] = await Promise.all([ctx.waitForEvent("page"), opt.reload()]);
await welcomePage.waitForSelector("h1");
step("becoming Plus opens the Plus page once, as a welcome, with a way into each feature",
  welcomePage.url().includes("plus.html?welcome") && (await welcomePage.textContent("h1")).includes("Welcome to Aim Plus") &&
  (await welcomePage.$$(".feature .row button")).length >= 4, welcomePage.url());
if (process.env.SHOTS) { await welcomePage.setViewportSize({ width: 1200, height: 900 }); await welcomePage.screenshot({ path: `${process.env.SHOTS}/plus-welcome.png`, fullPage: true }); }
await welcomePage.close();
await opt.reload();
await opt.waitForTimeout(800);
step("the welcome opens only once", ctx.pages().every(pg => !pg.url().includes("plus.html")));
await opt.waitForSelector("text=Renews");
step("Plus shows the subscription and a way to manage it, and no Upgrade", (await opt.textContent("#plusBody")).includes("Renews November 18, 2026") &&
  !!(await opt.$("button:text-is('Manage subscription')")) && !(await opt.$("button:text-is('Upgrade to Plus')")));
await opt.waitForSelector("button:text-is('Check connection')");
step("plus plan shows AI use", (await opt.textContent("#plusBody")).includes("of 300 requests"));
await opt.click("button:text-is('Check connection')");
await opt.waitForFunction(() => /Connected/.test(document.getElementById("plusMsg").textContent));
step("Check connection reaches the AI endpoint", srv.aiCalls === 1);
step("Settings no longer opens a separate TeachBack page", !(await opt.$("button:text-is('Test my understanding')")));
step("YouTube tabs are told Plus features can be offered", (await sw.evaluate(() => plusBrief())).plus === true);

// ---------- the librarian on a stand-in YouTube ----------
const ytPage = body => `<!doctype html><html><head><title>YouTube</title></head><body>
<ytd-masthead><div id="center"><input id="search" name="search_query" aria-label="Search"></div><div id="end"></div></ytd-masthead>${body}</body></html>`;
const ytResults = q => ytPage(`<ytd-search><div><ytd-section-list-renderer>${[["alt1aaa", `Tacoma alternator replacement (${q})`, "Truck Shop"],
  ["alt2bbb", "Alternator tools you need", "DIY Garage"], ["alt3ccc", "Funny truck fails", "Clips"]].map(([id, t, c]) =>
  `<ytd-video-renderer><a id="video-title" href="/watch?v=${id}">${t}</a><ytd-channel-name><a href="/@${c.replace(/ /g, "")}">${c}</a></ytd-channel-name>
   <div id="metadata-line">120K views · 2 years ago</div><div class="metadata-snippet-text">How to replace it step by step</div></ytd-video-renderer>`).join("")}
</ytd-section-list-renderer></div></ytd-search>
<script>var ytInitialData = ${JSON.stringify({ contents: { sectionListRenderer: { contents: [{ itemSectionRenderer: { contents: [
  { videoRenderer: { videoId: "alt1aaa", title: { runs: [{ text: `Tacoma alternator replacement (${q})` }] }, ownerText: { runs: [{ text: "Truck Shop" }] }, lengthText: { simpleText: "12:04" } } }] } }] } } })};</script>`);
const ytWatch = id => ytPage(`<ytd-watch-flexy video-id="${id}"><ytd-watch-metadata><h1 class="ytd-watch-metadata"><yt-formatted-string>Video ${id}</yt-formatted-string></h1>
  <div id="owner"><div id="channel-name"><a href="/@chan">Chan</a></div></div>
  <div id="description-inline-expander" style="white-space:pre-line">How cells break down glucose.
0:00 Intro
2:15 Glucose comes in
6:40 Pyruvate goes out</div><div id="actions"><button aria-label="Like">Like</button><button aria-label="Ask">Ask</button></div></ytd-watch-metadata>
  <div id="movie_player"><video class="html5-main-video" muted></video></div><div id="secondary"><div id="related">related</div></div></ytd-watch-flexy>
  <script>var ytInitialPlayerResponse = ${JSON.stringify({ videoDetails: { videoId: id }, captions: { playerCaptionsTracklistRenderer: { captionTracks: id.startsWith("rom")
    ? [{ languageCode: "en", baseUrl: `https://www.youtube.com/api/timedtext?v=${id}&lang=en` }] : [] } } })};</script>`);
// Caption tracks (json3): the Roman videos have them; others have none.
const CAPTIONS = { rom1: [[0, "Welcome back to another episode"], [45, "after the Marian reforms soldiers were loyal to the general who paid them"], [130, "and the Senate could not stop him"]],
  rom2: [[0, "The Gracchi brothers tried land reform"], [190, "and both were killed for it"]] };
await ctx.route(/^https:\/\/www\.youtube\.com\//, route => {
  const u = new URL(route.request().url());
  if (u.pathname === "/oembed") {
    const v = new URL(u.searchParams.get("url")).searchParams.get("v");
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ title: `Video ${v}`, author_name: "y", author_url: "https://www.youtube.com/@y" }) });
  }
  if (u.pathname === "/api/timedtext") { srv.captionFetches = (srv.captionFetches || 0) + 1;
    return route.fulfill({ contentType: "application/json", body: JSON.stringify({ events: (CAPTIONS[u.searchParams.get("v")] || []).map(([t, text]) => ({ tStartMs: t * 1000, segs: [{ utf8: text }] })) }) }); }
  const body = u.pathname === "/results" ? ytResults(u.searchParams.get("search_query") || "")
    : u.pathname === "/watch" ? ytWatch(u.searchParams.get("v"))
    : ytPage(`<ytd-browse page-subtype="home"><div id="primary"><ytd-rich-grid-renderer></ytd-rich-grid-renderer></div></ytd-browse>`);
  route.fulfill({ contentType: "text/html", body, headers: { "content-security-policy": "require-trusted-types-for 'script'" } });
});
const yt = await ctx.newPage();
// The homepage (0.73): Continue Learning holds the aim you're on; Aim's menu opens from "You".
const ytContinue = async () => { await yt.waitForSelector("#wp-home .wp-home-continue"); await yt.click("#wp-home .wp-home-continue"); await yt.waitForSelector("#wp-home .wp-cl"); };
const ytMenu = async () => yt.click((await yt.$("#wp-home.wp-scene .wp-scene-me")) ? "#wp-home .wp-scene-me" : "#wp-chip .wp-pill");
// The librarian folds away unless it has something new for this search; open it when it's folded.
async function openLibrarian() {
  await yt.waitForSelector("#wp-results-bar [aria-label='Ask the librarian'], .wp-lib-input");
  if (!(await yt.$(".wp-lib-input"))) await yt.click("#wp-results-bar [aria-label='Ask the librarian']");
  await yt.waitForSelector(".wp-lib-input");
}
await yt.goto("https://www.youtube.com/");
await yt.waitForSelector("#wp-home");
step("signed in, the homepage's search takes requests too", (await yt.getAttribute("#wp-home .wp-home-input", "placeholder")).includes("anything you want to learn"));
await yt.fill(".wp-home-input", "I need to replace the alternator on my 2014 Tacoma");
await yt.press(".wp-home-input", "Enter");
await yt.waitForURL(/results\?search_query=2014%20tacoma%20alternator%20replacement/);
await yt.waitForSelector("#wp-lib .wp-lib-note");
let bar = await yt.textContent("#wp-results-bar");
step("the request becomes an aim and the librarian's best search runs on YouTube",
  bar.includes("Replace the alternator on my 2014 Tacoma") && bar.includes("The steps differ between the 2.7L and 4.0L engines."), bar.slice(0, 160));
step("one question, as choices, plus its other search", bar.includes("Which engine does it have?") && bar.includes("4.0L V6") && bar.includes("tacoma alternator removal tools"));
await yt.waitForSelector("#wp-picks .wp-pick");
const picks = await yt.textContent("#wp-picks");
step("the librarian's picks from YouTube's results, with reasons", picks.includes("Start here") && picks.includes("Covers the 2014 Tacoma specifically") &&
  !picks.includes("Funny truck fails"), picks.slice(0, 160));
step("YouTube's own results stay below", await yt.isVisible("text=Funny truck fails"));
if (process.env.SHOTS) { await yt.setViewportSize({ width: 1100, height: 760 }); await yt.screenshot({ path: `${process.env.SHOTS}/librarian-results.png` }); }
const rankAfterFirst = srv.rankCalls;
await yt.reload();
await yt.waitForSelector("#wp-picks .wp-pick");
step("picks are remembered for that search (no second AI call)", srv.rankCalls === rankAfterFirst);
await yt.click("#wp-lib button:text-is('4.0L V6')");
await yt.waitForURL(/search_query=2014%20tacoma%204\.0%20v6/);
await yt.waitForSelector("#wp-lib .wp-lib-note:text('V6-specific')");
step("answering the question continues the same aim, with context", srv.lastAskPrompt.includes("CURRENT TARGET: Replace the alternator on my 2014 Tacoma") &&
  srv.lastAskPrompt.includes("Which engine does it have?") && srv.lastAskPrompt.includes("THE PERSON NOW SAYS: 4.0L V6"));
const libState = await sw.evaluate(() => chrome.storage.local.get("purpose").then(d => d.purpose));
step("the conversation is kept with the aim, in this browser", libState.librarian.thread.length === 4 && libState.text === "Replace the alternator on my 2014 Tacoma");
step("the results bar is one compact row: Aim, Change, done and the librarian", bar.includes("Change") &&
  !!(await yt.$("#wp-results-bar [aria-label='Done with this aim']")) && !!(await yt.$("#wp-results-bar [aria-label='Hide the librarian']")));
const asksBefore = srv.ask.length, callsBefore = srv.aiCalls;
await yt.fill(".wp-lib-input", "serpentine belt");
await yt.press(".wp-lib-input", "Enter");
await yt.waitForURL(/search_query=serpentine%20belt/);
step("a plain search goes straight to YouTube, no AI", srv.aiCalls === callsBefore && srv.ask.length === asksBefore);
// It shares no word with the aim, so Aim asks first, as with any search.
await yt.click("button:text-is(\"Yes, it's part of it\")");
// When the librarian can't help, the request still searches YouTube.
srv.ask.push(undefined);
step("with nothing new to say, the librarian stays folded away", await (async () => {
  await yt.waitForSelector("#wp-results-bar [aria-label='Ask the librarian']"); return !(await yt.$("#wp-lib")); })());
await openLibrarian();
await yt.fill(".wp-lib-input", "what socket size do I need for the tensioner bolt?");
await yt.press(".wp-lib-input", "Enter");
await yt.waitForURL(/search_query=what%20socket%20size/);
step("if the librarian fails, the request is searched on YouTube as typed", true);

// ---------- a study session ----------
srv.ask.push({ target: "Cellular respiration exam Friday", kind: "learn", note: "Start with glycolysis, then the Krebs cycle.",
  searches: ["cellular respiration explained"], question: "", options: [], same_target: false });
await yt.goto("https://www.youtube.com/results?search_query=serpentine%20belt");
await openLibrarian();
await yt.fill(".wp-lib-input", "I'm struggling with cellular respiration and have an exam Friday");
await yt.press(".wp-lib-input", "Enter");
await yt.waitForURL(/search_query=cellular%20respiration%20explained/);
await yt.waitForSelector("button:text-is('Make a plan for this')");
step("a learning goal offers a plan for it (0.81: study sessions are plans now)", (await yt.textContent("#wp-results-bar")).includes("Studying this?") &&
  !(await yt.$("button:text-is('Organize a study session')")));
await yt.click("button:text-is('Make a plan for this')");
await yt.waitForSelector(".wp-plan-dialog");
step("the goal comes from the aim", (await yt.inputValue(".wp-plan-dialog input[aria-label=Goal]")) === "Cellular respiration exam Friday");
await yt.setInputFiles(".wp-plan-dialog input[type=file]", new URL("./fixtures/syllabus-chrome.pdf", import.meta.url).pathname);
await yt.waitForFunction(() => /Glycolysis: where it happens/.test(document.querySelector(".wp-plan-dialog textarea")?.value || ""));
step("Upload a file: a syllabus PDF is read in the browser into the syllabus box",
  (await yt.textContent(".wp-plan-dialog .wp-study-file-note")).includes("Read syllabus-chrome.pdf") && (await yt.inputValue(".wp-plan-dialog textarea")).includes("BIO 110"));
await yt.fill(".wp-plan-dialog input[aria-label=Interest]", "Biology");
await yt.fill(".wp-plan-dialog textarea", "Unit 3\n- glycolysis\n- Krebs cycle");
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/plan-from-syllabus.png` });
await yt.click(".wp-plan-dialog button:text-is('Make my plan')");
await yt.waitForURL(/search_query=what%20glycolysis%20makes/, { timeout: 15000 });
const bio = await sw.evaluate(() => chrome.storage.local.get(["paths", "purpose", "paused"]));
step("Make my plan: the syllabus shapes the plan and stays with it, the first lesson starts, and the aim waits on the shelf",
  srv.pathPrompts.at(-1).includes("THEIR SYLLABUS") && srv.pathPrompts.at(-1).includes("Unit 3\n- glycolysis") && bio.paths.some(x => x.interest === "Biology" && x.syllabus === "Unit 3\n- glycolysis\n- Krebs cycle") &&
  bio.purpose.text === "What does glycolysis make?" && !!bio.purpose.pathRef && bio.paused.some(a => a.text === "Cellular respiration exam Friday"), srv.pathPrompts.at(-1).slice(0, 300));
// A study session you already have keeps working, and stays readable.
const studyUrl = await sw.evaluate(() => serial(async () => {
  const d = await chrome.storage.local.get(["paths", "paused"]);
  await finishPurpose("no");
  await pathRemove(d.paths.find(x => x.interest === "Biology").id);
  await resumePurpose(d.paused.find(a => a.text === "Cellular respiration exam Friday").id);
  return (await startStudy({ title: "Cellular respiration", scopeNote: "", notes: "Unit 3\n- glycolysis\n- Krebs cycle",
    topics: [{ title: "Glycolysis", brief: "Glucose is split into pyruvate in the cytoplasm.", searches: ["glycolysis explained"] },
      { title: "Krebs cycle", brief: "Pyruvate's carbon is released as CO2 in the mitochondria.", searches: ["krebs cycle explained"] }] })).url;
}));
await yt.goto(studyUrl);
await yt.waitForSelector(".wp-study-bar");
bar = await yt.textContent("#wp-results-bar");
step("a topic's results lead with the topic and its brief", bar.includes("Topic 1 of 2") && bar.includes("Glucose is split into pyruvate"));
await yt.waitForSelector("#wp-picks .wp-pick");
await yt.waitForTimeout(400);
let study = (await sw.evaluate(() => chrome.storage.local.get("purpose").then(d => d.purpose))).study;
step("the librarian's picks become the topic's videos", study.topics[0].videos.map(v => v.id).join() === "alt1aaa,alt2bbb", JSON.stringify(study.topics[0].videos));
await yt.goto("https://www.youtube.com/watch?v=alt1aaa");
await yt.waitForSelector("#wp-aimpanel #wp-study");
const panel = await yt.textContent("#wp-aimpanel");
step("on the video, one panel (0.78): the study session's topic in focus, its topics as the steps, Check yourself, and no list from the search",
  panel.includes("Study session · Topic 1 of 2") && panel.includes("Glycolysis") && panel.includes("Krebs cycle") && !!(await yt.$("#wp-aimpanel .wp-ap-step.now")) &&
  !!(await yt.$("#wp-study button:text-is('Check yourself')")) && !(await yt.$("#wp-upnext")) && !(await yt.$("#secondary > #wp-study")), panel.slice(0, 200));
// ---------- In this video (What this video covers, folded into the panel) ----------
await yt.waitForSelector("#wp-aimpanel #wp-concepts .wp-concept", { state: "attached" });
step("What this video covers is folded into the panel", !(await yt.$eval("#wp-concepts", d => d.open)));
await yt.click("#wp-concepts summary");
const conceptsText = await yt.textContent("#wp-concepts");
step("In this video: the concepts, from the title, description and chapters", conceptsText.includes("Glycolysis") && conceptsText.includes("2:15") &&
  conceptsText.includes("not what was said") && conceptsText.includes("likely") && srv.videoPrompt.includes("1. 2:15 Glucose comes in") && srv.videoPrompt.includes("THE STUDENT'S GOAL:"));
await yt.click("#wp-concepts .wp-concept >> nth=0");
await ctx.grantPermissions(["clipboard-read", "clipboard-write"], { origin: "https://www.youtube.com" });
await yt.click("#wp-concepts .wp-concept-ask >> nth=0");
await yt.waitForTimeout(300);
step("Ask YouTube about this: the question is copied and YouTube's own Ask button is pointed out",
  (await yt.evaluate(() => navigator.clipboard.readText())) === "What does this video say about glycolysis? Where in the video?" &&
  await yt.evaluate(() => document.querySelector("#actions button[aria-label='Ask']").classList.contains("wp-point-here")));
await yt.evaluate(() => document.querySelector("#actions button[aria-label='Ask']").remove());
await yt.click("#wp-concepts .wp-concept-ask >> nth=0");
await yt.waitForTimeout(300);
step("without an Ask button (no Premium), it points to Ask in the search bar, with the video named",
  (await yt.evaluate(() => navigator.clipboard.readText())).startsWith("In the YouTube video “Video alt1aaa”, what does it say about glycolysis") &&
  await yt.evaluate(() => document.querySelector("input#search").classList.contains("wp-point-here")));
step("each concept: another context to see it in, as a YouTube search", (await yt.getAttribute("#wp-concepts .wp-concept-context >> nth=0", "href")).includes("search_query=glycolysis%20during%20sprinting"));
if (process.env.SHOTS) { await yt.setViewportSize({ width: 1100, height: 760 }); await yt.addStyleTag({ content: "ytd-watch-flexy{display:grid;grid-template-columns:1fr 380px;gap:24px;padding:24px} #movie_player{aspect-ratio:16/9;background:#000;border-radius:12px} #secondary{grid-column:2;grid-row:1/4}" });
  await yt.screenshot({ path: `${process.env.SHOTS}/study-panel.png` }); }
await yt.evaluate(() => document.querySelector("video").dispatchEvent(new Event("ended")));
await yt.waitForSelector(".wp-notice:has-text('Test yourself on this video?')");
step("when the video ends (never during it), Aim offers a test on it", (await yt.textContent(".wp-notice")).includes("glycolysis"));
// TeachBack on YouTube (the conversation, talk.js), from here on.
const talkBox = async () => {
  await yt.waitForSelector(".wp-talk .wp-talk-input", { state: "attached" });
  if (!(await yt.isVisible(".wp-talk .wp-talk-input"))) await yt.click(".wp-talk button:text-is('Type instead')");
  await yt.waitForSelector(".wp-talk .wp-talk-input");
};
srv.talk.push({ message: "Let's start with the video: what does glycolysis do to a glucose molecule?", done: false, memory: [], marks: [] });
await yt.click(".wp-notice button:text-is('Test me')");
await talkBox();
step("Test me on this video: the conversation on YouTube, its first question about the video and what it covers",
  (await yt.textContent(".wp-talk")).includes("what does glycolysis do") && srv.talkPrompts.at(-1).includes("FOLLOW UP ON: Video alt1aaa (the video you just watched, which covers Glycolysis, ATP yield)"));
await yt.click(".wp-talk button[aria-label='Close']");
await yt.waitForSelector(".wp-talk", { state: "detached", timeout: 5000 }).catch(() => {});
const callsBeforeReload = srv.videoCalls;
await yt.reload();
await yt.waitForSelector("#wp-concepts .wp-concept", { state: "attached" });
step("a video is looked at once (kept in this browser)", srv.videoCalls === callsBeforeReload);
srv.talk.push({ message: "Glycolysis, then: where in the cell does it happen, and what comes out of it?", done: false, memory: [], marks: [] },
  { message: "The place is right: the cytoplasm. What comes out, though, is more than pyruvate.", done: true, memory: [], marks: [{ topic: "Glycolysis", status: "partial" }],
    feedback: { explained: ["Glycolysis happens in the cytoplasm"], uncertain: ["What glycolysis makes besides pyruvate"], misconceptions: [] },
    gaps: [{ title: "What glycolysis makes", what: "What glycolysis makes besides pyruvate", search: "what does glycolysis produce" }] });
await yt.click("#wp-study button:text-is('Check yourself')");
await talkBox();
step("Check yourself: the conversation on YouTube, its first question about the topic", (await yt.textContent(".wp-talk")).includes("where in the cell") &&
  srv.talkPrompts.at(-1).includes("FOLLOW UP ON: Glycolysis (Glucose is split into pyruvate in the cytoplasm.)"));
await yt.fill(".wp-talk-input", "In the cytoplasm; glucose becomes two pyruvate.");
await yt.press(".wp-talk-input", "Enter");
await yt.waitForSelector(".wp-talk .wp-talk-feedback", { timeout: 10000 });
await yt.waitForTimeout(400);
study = (await sw.evaluate(() => chrome.storage.local.get("purpose").then(d => d.purpose))).study;
step("what it showed goes back to the study session as the topic's check (here, partly: what to revisit, with a search)", study.topics[0].check?.objectives?.[0]?.status === "partial" &&
  study.topics[0].check.objectives[0].text === "What glycolysis makes besides pyruvate" && study.topics[0].check.objectives[0].search === "what does glycolysis produce", JSON.stringify(study.topics[0].check));
await yt.click(".wp-talk button[aria-label='Close']");
// ---------- Pathways pieces on the study session's page ----------
const check = await ctx.newPage();
await check.goto(`chrome-extension://${extId}/study.html`);
await check.waitForSelector(".pw-interest");
step("the study page: Check yourself goes to the conversation on YouTube", true);
await check.click(".pw-interest button:text-is('Yes')");
await check.waitForTimeout(300);
let interests = (await sw.evaluate(() => chrome.storage.local.get("interests"))).interests || [];
step("Want more of this? is the student's own answer, kept in this browser", interests.length === 1 && interests[0].answer === "yes" && interests[0].source === "study" &&
  interests[0].topic === "Cellular respiration");
await check.click(".pw-where-btn:text-is('Where could this take me?') >> nth=0");
await check.waitForSelector(".pw-where .pw-use");
if (process.env.SHOTS) await check.screenshot({ path: `${process.env.SHOTS}/where-study.png`, fullPage: true });
step("Where could this take me? shows where it's used, with a problem to try and the answer hidden", (await check.textContent(".pw-where")).includes("Aviation") &&
  await check.isHidden(".pw-reveal >> nth=-1") && srv.wherePrompt.includes("SUBJECT OR TOPIC: Glycolysis"));
await check.close();
await yt.waitForTimeout(300);
await yt.click("#wp-study button:has-text('Next topic')");
await yt.waitForURL(/search_query=krebs%20cycle%20explained/);
await yt.waitForSelector(".wp-study-bar");
step("Next topic moves on", (await yt.textContent(".wp-study-bar")).includes("Topic 2 of 2"));

// ---------- Pathways ----------
const pw = await ctx.newPage();
pw.on("pageerror", e => console.log("pathways page error:", e.message));
pw.on("dialog", d => d.accept());
await pw.goto(`chrome-extension://${extId}/pathways.html`);
await pw.waitForSelector("button:text-is('Turn on Pathways')");
step("Pathways starts off, explains what it uses, and asks where you are", (await pw.textContent("main")).includes("Never your watch history") &&
  (await pw.textContent("main")).includes("What could I do with it?"));
await pw.click(".seg button:text-is('High school')");
await pw.click("button:text-is('Turn on Pathways')");
await pw.waitForSelector("h2:has-text(\"Explore something\")");
await pw.fill(".ask input", "aviation");
await pw.click(".ask button");
await pw.waitForSelector("button:text-is('Explore this path')");
if (process.env.SHOTS) { await pw.setViewportSize({ width: 1280, height: 900 }); await pw.screenshot({ path: `${process.env.SHOTS}/careers.png`, fullPage: true }); }
step("a typed interest shows connected careers", (await pw.textContent("main")).includes("Aircraft Mechanic") && srv.careersPrompt.includes("THE STUDENT'S INTEREST: aviation"));
await pw.click(".career-card:has-text('Aircraft Mechanic') button:text-is('Explore this path')");
await pw.waitForSelector(".hero h1");
await pw.waitForSelector(".enjoy");
const pathText = await pw.textContent("main");
step("a path: hero, four steps with Try it marked most important, quick facts with official figures, and 'you might enjoy this if'",
  pathText.includes("Aircraft Mechanic") && pathText.includes("Keep aircraft safe") && ["See it", "Try it", "Meet it", "Prepare for it", "Most important", "Hangars and shops", "See official figures on O*NET", "You might enjoy this if", "Related paths", "Air Traffic Controller"].every(t => pathText.includes(t)) &&
  !/\$\d/.test(pathText));
await pw.waitForSelector(".story");
if (process.env.SHOTS) { await pw.setViewportSize({ width: 1280, height: 1000 });
  for (const scheme of ["light", "dark"]) { await pw.emulateMedia({ colorScheme: scheme }); await pw.waitForTimeout(200); await pw.screenshot({ path: `${process.env.SHOTS}/path-${scheme}.png`, fullPage: true }); }
  await pw.emulateMedia({ colorScheme: "light" }); }
step("Real people, real stories: YouTube searches", (await pw.getAttribute(".story >> nth=0", "href")).includes("search_query=aircraft%20mechanic%20day%20in%20the%20life"));
await pw.click(".tabs button:has-text('Try it')");
await pw.waitForSelector(".brief");
if (process.env.SHOTS) await pw.screenshot({ path: `${process.env.SHOTS}/path-try.png`, fullPage: true });
const brief = await pw.textContent(".brief");
step("Try it is a real brief: client, constraints, deliverable, a professional's rubric, Do this together", ["For: A cycling club", "Constraints", "Every step logged", "How a professional would judge it", "Do this together"].every(t => brief.includes(t)));
await pw.click("button:text-is('I did it')");
await pw.fill(".reflect textarea >> nth=0", "Finding the loose brake cable");
await pw.fill(".reflect textarea >> nth=1", "Logging every single step got repetitive");
await pw.click(".reflect .seg button:text-is('Not for me')");
if (process.env.SHOTS) await pw.screenshot({ path: `${process.env.SHOTS}/path-reflect.png` });
await pw.click(".reflect button:text-is('Save')");
await pw.waitForSelector("h2:has-text(\"found out\")");
const pwState = await sw.evaluate(() => chrome.storage.local.get(["pathways", "interests"]));
const ex = pwState.pathways.explorations[0];
step("'Not for me' is saved as a result, in the student's words", ex.reflection.further === "no" && ex.done.try && !!ex.endedAt && ex.reflection.harder.includes("repetitive") &&
  pwState.interests.some(i => i.source === "path" && i.answer === "no") && (await pw.textContent("main")).includes("Not for me"));
await sw.evaluate(() => serial(() => recordInterest({ topic: "How wings make lift", source: "study", answer: "yes" })));
await pw.click("button:text-is('Look again')");
await pw.waitForSelector(".theme-card");
if (process.env.SHOTS) await pw.screenshot({ path: `${process.env.SHOTS}/pathways-home.png`, fullPage: true });
step("themes come from what the student was keen on", (await pw.textContent(".theme-card")).includes("Aviation") && (await pw.textContent(".theme-card")).includes("How wings make lift"));
await yt.goto("https://www.youtube.com/");
await yt.waitForSelector(".wp-theme-offer");
if (process.env.SHOTS) { await yt.setViewportSize({ width: 1100, height: 760 }); await yt.screenshot({ path: `${process.env.SHOTS}/theme-offer.png` }); }
step("the homepage offers the theme once, lightly", (await yt.textContent(".wp-theme-offer")).includes("You've been exploring aviation"));
await yt.click(".wp-theme-offer button:text-is('Not now')");
await yt.waitForTimeout(500);
step("Not now: offered, and not shown again", !(await yt.$(".wp-theme-offer")) && !!(await sw.evaluate(() => chrome.storage.local.get("pathways"))).pathways.themes[0].offeredAt);
await pw.click("button:text-is('Turn off Pathways and delete its data')");
await pw.waitForSelector("button:text-is('Turn on Pathways')");
const gone = await sw.evaluate(() => chrome.storage.local.get(["pathways", "interests"]));
step("turning Pathways off deletes all of it", !gone.pathways && !gone.interests);
await pw.close();
// Today, on YouTube's home page (under Continue Learning, 0.73): the next topic, and a review a day after a check that found gaps.
await yt.goto("https://www.youtube.com/");
await ytContinue();
await yt.waitForSelector("#wp-home .wp-study-today");
let today = await yt.textContent(".wp-study-today");
step("home: Today for the study session shows what's next and how far along", today.includes("Today · Cellular respiration") && today.includes("1 of 2 topics checked") &&
  today.includes("Next up") && today.includes("2. Krebs cycle") && !today.includes("Review today"), today);
await sw.evaluate(async () => { const { purpose } = await chrome.storage.local.get("purpose");
  purpose.study.topics[0].check.at = Date.now() - 86400000 * 1.5; await chrome.storage.local.set({ purpose }); });
await yt.reload();
await ytContinue();
await yt.waitForSelector("#wp-home .wp-study-today-kind.wp-review");
today = await yt.textContent(".wp-study-today");
step("a day after a check that found gaps, the topic comes back as Review today", today.includes("Review today") && today.includes("Glycolysis"), today);
await yt.click(".wp-study-today-row:has-text('Review today') button");
await yt.waitForURL(/results\?search_query=/);
step("Review goes straight to a search for what needs practice", !/glycolysis%20explained$/.test(yt.url()), yt.url());
await yt.goto("https://www.youtube.com/results?search_query=krebs%20cycle%20explained");
await yt.waitForSelector(".wp-study-bar");
const [overview] = await Promise.all([ctx.waitForEvent("page"), yt.click(".wp-study-bar button:text-is('See summary')")]);
await overview.waitForSelector("h1:text-is('Cellular respiration')");
const ov = await overview.textContent("main");
step("the summary shows topics, videos, checks and what to review", ov.includes("2 topics · 1 checked") && ov.includes("Glycolysis") &&
  ov.includes("What your check showed") && ov.includes("Worth reviewing") && !/null|\[object/.test(ov), ov.slice(0, 200));
await overview.click(".apply button:text-is('Suggest a project')");
await overview.waitForSelector(".apply h3");
const ap = await overview.textContent(".apply");
step("Put it into practice: a project aimed at what needs practice", ap.includes("Trace a sugar cube") && ap.includes("About 30 min") && ap.includes("Mark glycolysis") &&
  /needs practice: /.test(srv.applyPrompt || ""), (srv.applyPrompt || "").slice(0, 200));
await overview.click(".apply button:text-is('I did it')");
await overview.fill(".apply textarea", "Drew it on the whiteboard and explained it to my sister.");
await overview.click(".apply button:text-is('Save')");
await overview.waitForSelector(".apply .pill.ok");
const studied = (await sw.evaluate(() => chrome.storage.local.get("purpose"))).purpose.study.apply;
step("I did it keeps the note with the session", !!studied.doneAt && studied.note.includes("whiteboard"));
overview.on("dialog", d => d.accept());
await overview.click("button:text-is('End study session')");
await overview.waitForSelector("text=Session ended");
step("ending the session keeps the summary", true);
await overview.close();

// ---------- notes on an aim ----------
await yt.click("#wp-chip .wp-pill");
await yt.click(".wp-dropdown button:has-text('Add notes')");
await yt.waitForSelector(".wp-notes-dialog textarea");
await yt.fill(".wp-notes-dialog textarea", "Exam Friday 9am.\n");
await yt.click(".wp-notes-dialog button:has-text('Suggest questions')");
await yt.waitForFunction(() => /most ATP/.test(document.querySelector(".wp-notes-dialog textarea")?.value || ""));
await yt.click(".wp-notes-dialog button:text-is('Done')");
await yt.waitForTimeout(700);
let notesNow = (await sw.evaluate(() => chrome.storage.local.get("purpose"))).purpose.notes;
step("notes on an aim save as you type, and Suggest questions adds to them", notesNow.startsWith("Exam Friday 9am.") && notesNow.includes("- Which steps make the most ATP?"), JSON.stringify(notesNow));
step("the results bar shows there are notes", !!(await yt.$("#wp-results-bar .wp-rb-icon.has[aria-label='Notes']")));

// ---------- relax with a theme ----------
srv.ask.push({ target: "Fun biology", kind: "relax", note: "Picked with your exam in mind.", searches: ["weird biology facts documentary", "amazing cells"], question: "", options: [], same_target: true });
await yt.goto("https://www.youtube.com/");
await yt.waitForSelector("#wp-home .wp-home-input");
await yt.fill(".wp-home-input", "I just want to enjoy some fun videos");
await yt.press(".wp-home-input", "Enter");
await yt.waitForURL(/search_query=weird%20biology/);
await yt.waitForSelector("#wp-results-bar.wp-rb-relax");
let relaxState = await sw.evaluate(() => chrome.storage.local.get(["brk", "purpose"]));
step("a request to relax starts a break with a theme, and the aim waits", relaxState.brk?.theme?.text === "Fun biology" && relaxState.brk.durationMin === 30 &&
  relaxState.purpose?.suspended === true && (await yt.textContent("#wp-chip")).includes("Relax: Fun biology"));
step("the librarian sees recent aims, for a vague request", srv.lastAskPrompt.includes("THEIR RECENT TARGETS:"));
step("relaxing: no study offers, no picks to work through", !(await yt.$("button:text-is('Make a plan for this')")) && (await yt.textContent("#wp-results-bar")).includes("Relaxing"));
await yt.waitForTimeout(500);
await yt.goto("https://www.youtube.com/watch?v=alt2bbb");
await yt.waitForSelector("#wp-theme-panel");
step("beside a video: More on the theme, from its searches", (await yt.textContent("#wp-theme-panel")).includes("More on fun biology") && !(await yt.$("#wp-concepts")));
await yt.click("#wp-chip .wp-pill");
await yt.click(".wp-dropdown button:has-text('Back to my aim')");
await yt.waitForTimeout(600);
relaxState = await sw.evaluate(() => chrome.storage.local.get(["brk", "history"]));
step("back on your aim: the themed break is over and recorded with its theme", !relaxState.brk && relaxState.history.some(h => h.type === "break" && h.theme === "Fun biology"));

// ---------- talking it through: TeachBack with one student ----------
// Answer aloud leads; where Chrome offers speech, the box shows after "Type instead".
const answerBox = async () => {
  await yt.waitForSelector(".wp-talk .wp-talk-input", { state: "attached" });
  if (!(await yt.isVisible(".wp-talk .wp-talk-input"))) await yt.click(".wp-talk button:text-is('Type instead')");
  await yt.waitForSelector(".wp-talk .wp-talk-input");
};
await sw.evaluate(() => serial(() => setSetting("captions", true)));
const roman = srv.talkPrompts.length; // the conversations before this one (Test me, Check yourself)
srv.talk.push(
  { message: "You watched two different takes on why the Republic fell. OverSimplified puts it on the army [V1 0:45]. If you had to bet on one cause, which would it be?", done: false, memory: [], marks: [] },
  { message: "The generals, then. Why would a soldier back his general over the Senate?", done: false, memory: [], marks: [],
    videos: [{ kind: "visual", search: "marian reforms explained animated", why: "To see how the army changed." }] },
  { message: "That's the Marian reforms in a nutshell, as I understand it: the army became a career, and the general was the one paying.", done: true,
    memory: [{ subject: "Marian reforms", idea: "Soldiers backed the generals who paid and settled them, not the Senate", understood: "solid" }], marks: [],
    feedback: { explained: ["Why soldiers backed their generals"], uncertain: [], misconceptions: ["Thought the Senate paid the legions"] },
    gaps: [{ title: "The Gracchi", what: "You haven't yet said how the Gracchi fit in", search: "gracchi brothers explained" }] });
await sw.evaluate(() => serial(async () => {
  await startPurpose({ text: "Why did the Roman Republic fall" });
  const { purpose } = await chrome.storage.local.get("purpose");
  purpose.videos = [{ id: "rom1", title: "The Fall of the Roman Republic", channel: "OverSimplified", sec: 900, t: 890, d: 900, at: Date.now() },
    { id: "rom2", title: "The Gracchi Brothers", channel: "Historia Civilis", sec: 600, at: Date.now() }];
  purpose.usedSec = 1500;
  await chrome.storage.local.set({ purpose });
  await finishPurpose(null);
}));
await yt.goto("https://www.youtube.com/");
await yt.bringToFront();
await yt.waitForSelector("#wp-home .wp-home-end .wp-talk-q", { timeout: 10000 });
const endCard = (await yt.textContent(".wp-home-end")).replace(/\s+/g, " ");
step("after Done, the librarian asks one specific question about the session, in place of the rating and the test",
  endCard.includes("bet on one cause") && !endCard.includes("Found what you needed?") && !(await yt.isVisible(".wp-home-end button:text-is('Test my understanding')")), endCard.slice(0, 200));
step("it sees titles, time and searches, and knows this was focused work",
  srv.talkPrompts[roman].includes("The Fall of the Roman Republic (OverSimplified), 15 min, watched to the end") && srv.talkPrompts[roman].includes("MODE: Focus"), srv.talkPrompts[roman].slice(0, 300));
step("with captions on (Plus): what was said in the videos watched longest, with times",
  srv.talkPrompts[roman].includes("WHAT WAS SAID (the creator's captions; excerpts):\n[0:00] Welcome back") && srv.talkPrompts[roman].includes("[0:45] after the Marian reforms") &&
  srv.talkPrompts[roman].includes("[3:10] and both were killed"), srv.talkPrompts[roman].slice(0, 600));
step("a moment it points to is a link to that time in that video", (await yt.getAttribute(".wp-home-end .wp-talk-moment", "href")) === "/watch?v=rom1&t=45s" &&
  (await yt.textContent(".wp-home-end .wp-talk-q")).includes("on the army 0:45."));
if (process.env.SHOTS) { await yt.setViewportSize({ width: 1100, height: 760 }); await yt.screenshot({ path: `${process.env.SHOTS}/talk-after-done.png` }); }
await yt.click(".wp-home-end button:text-is('Reply')");
await yt.waitForSelector(".wp-talk .wp-talk-question");
const tbHead = (await yt.textContent(".wp-talk")).replace(/\s+/g, " ");
step("TeachBack: one student with a role and an engraved medallion, the question as the focus, small progress",
  /(Reese · The Skeptic|Mara · The Curious One|Theo · The Beginner)/.test(tbHead) && !!(await yt.$(".wp-talk .wp-talk-head svg.wp-medal")) &&
  (await yt.textContent(".wp-talk .wp-talk-question")).includes("bet on one cause") && tbHead.includes("Question 1 of 3") && srv.talkPrompts[roman].startsWith("STUDENT: "), tbHead.slice(0, 200));
const hasSpeech = await yt.evaluate(() => !!(window.SpeechRecognition || window.webkitSpeechRecognition));
step("voice first: Answer aloud leads (typing a click away), and \"I don't know\" is an answer",
  (hasSpeech ? (await yt.isVisible(".wp-talk .wp-talk-voice")) && !(await yt.isVisible(".wp-talk .wp-talk-input")) : true) && !!(await yt.$(".wp-talk button:text-is(\"I don't know\")")));
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/teachback-question.png` });
await answerBox();
await yt.fill(".wp-talk-input", "Probably the generals. The armies ended up loyal to them, not to Rome.");
await yt.press(".wp-talk-input", "Enter");
await yt.waitForFunction(() => document.querySelector(".wp-talk .wp-talk-question")?.textContent.includes("Why would a soldier"));
step("the next question takes the focus; earlier turns fold away", (await yt.textContent(".wp-talk .wp-talk-progress")).includes("Question 2 of 3") &&
  (await yt.textContent(".wp-talk .wp-talk-earlier summary")).includes("Earlier in this conversation (2)"));
await yt.waitForSelector(".wp-talk .wp-talk-video:not(.wp-talk-video-loading)");
const vidCard = (await yt.textContent(".wp-talk .wp-talk-video")).replace(/\s+/g, " ");
step("a suggested video is a real one: YouTube's top result for the librarian's search, with what kind it is and why",
  vidCard.includes("A visual explanation") && vidCard.includes("Tacoma alternator replacement (marian reforms explained animated)") && vidCard.includes("To see how the army changed") &&
  (await yt.getAttribute(".wp-talk .wp-talk-video-thumb", "style")).includes("vi/alt1aaa/"), vidCard);
await yt.fill(".wp-talk-input", "Because after Marius the general paid them and got them land when they retired.");
await yt.press(".wp-talk-input", "Enter");
await yt.waitForSelector(".wp-talk .wp-talk-kept");
const talkText = (await yt.textContent(".wp-talk")).replace(/\s+/g, " ");
step("a conversation: it follows up on what you said, then ends on a remark and says what it kept",
  talkText.includes("Why would a soldier back his general") && talkText.includes("Marian reforms in a nutshell") && talkText.includes("Remembered: Marian reforms") &&
  !(await yt.$(".wp-talk .wp-talk-input")) && srv.talkPrompts[roman + 2].includes("THEM: Because after Marius"), talkText.slice(0, 240));
await yt.bringToFront(); // a background tab pauses animations
await yt.waitForTimeout(400);
const fb = (await yt.textContent(".wp-talk .wp-talk-feedback")).replace(/\s+/g, " ");
step("feedback keeps explained, misconceptions and what to revisit apart, never a score; each gap has Study this gap",
  fb.includes("Explained convincingly") && fb.includes("Why soldiers backed their generals") && fb.includes("Possible misconceptions") && fb.includes("Thought the Senate paid") &&
  fb.includes("To revisit") && fb.includes("how the Gracchi fit in") && !!(await yt.$(".wp-talk button:text-is('Study this gap')")) && !/\d+%|score/i.test(fb), fb);
step("the gap goes with the aim, for the gap loop", ((await sw.evaluate(() => chrome.storage.local.get("history"))).history.filter(h => h.type === "purpose").at(-1).gaps || []).some(g => g.title === "The Gracchi"));
step("the panel is fully opaque once it's in", await yt.$eval(".wp-talk", n => getComputedStyle(n).opacity === "1"));
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/talk-panel.png` });
const mem = (await sw.evaluate(() => chrome.storage.local.get("memory"))).memory || [];
step("what you explained is remembered in this browser", mem.length === 1 && mem[0].subject === "Marian reforms" && mem[0].understood === "solid");
await yt.click(".wp-talk button:text-is('Close')");
step("Close puts the panel away", !(await yt.$(".wp-talk")));
// ---------- spaced review: about a week later, once, on the homepage ----------
await sw.evaluate(() => serial(async () => {
  const { memory } = await chrome.storage.local.get("memory");
  memory[0].at = Date.now() - 8 * 864e5;
  await chrome.storage.local.set({ memory, reviews: {} });
}));
srv.talk.push({ message: "A while back you explained why Roman soldiers backed their generals. Why was that again?", done: false, memory: [], marks: [] },
  { message: "You still have it: the general paid them and settled them on land.", done: true, memory: [], marks: [], recalled: "yes",
    feedback: { explained: ["Generals paid and settled their soldiers"], uncertain: [], misconceptions: [] } });
await yt.goto("https://www.youtube.com/");
await yt.waitForSelector("#wp-home .wp-review-offer", { timeout: 10000 });
const offer = (await yt.textContent(".wp-review-offer")).replace(/\s+/g, " ");
step("a week after you explained it: \"Still remember?\", once, with Not now and Don't ask about this",
  offer.includes("Last week you explained Marian reforms") && offer.includes("Try it · 1 minute") && offer.includes("Not now") && offer.includes("Don't ask about this"), offer);
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/review-offer.png` });
await yt.click(".wp-review-offer button:text-is('Try it · 1 minute')");
await yt.waitForSelector(".wp-talk .wp-talk-question");
step("a review is one question about that idea, nothing to set up", (await yt.textContent(".wp-talk .wp-talk-progress")).includes("One question") &&
  srv.talkPrompts.at(-1).includes("MODE: Review") && srv.talkPrompts.at(-1).includes("REMEMBER: Marian reforms: Soldiers backed the generals"));
await answerBox();
await yt.fill(".wp-talk-input", "The generals paid them and gave them land, so they were loyal to the general.");
await yt.press(".wp-talk-input", "Enter");
await yt.waitForSelector(".wp-talk .wp-talk-recalled");
const rev = (await sw.evaluate(() => chrome.storage.local.get("reviews"))).reviews;
const revKey = Object.keys(rev).find(k => k.startsWith("m:"));
step("remembered: the next check is weeks away", (await yt.textContent(".wp-talk .wp-talk-recalled")).includes("Still there") &&
  Math.round((rev[revKey].next - Date.now()) / 864e5) === 21);
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/review-done.png` });
await yt.click(".wp-talk button:text-is('Close')");
await yt.reload();
await yt.waitForSelector("#wp-home .wp-home-input");
await yt.waitForTimeout(800);
step("never more than one review offer a day", !(await yt.$(".wp-review-offer")));
await opt.reload();
await opt.waitForSelector("#memoryCard:not([hidden]) #memoryList .setting");
step("Settings lists what the librarian remembers, each with Forget", (await opt.textContent("#memoryList")).includes("Marian reforms"));
await opt.click("#memoryList button:text-is('Forget')");
await opt.waitForTimeout(400);
step("Forget removes it", ((await sw.evaluate(() => chrome.storage.local.get("memory"))).memory || []).length === 0);
await sw.evaluate(() => serial(() => setSetting("captions", false)));
const fetchesBefore = srv.captionFetches;
// ---------- Challenges (0.70): find, choose, begin, attempt, complete ----------
// ---------- The Weekly Challenge (0.76): one story a week for everyone, drafted with Aim, checked, playtested and published by an editor ----------
await opt.goto(`chrome-extension://${extId}/options.html#plus`);
await opt.waitForSelector("#weeklyEditor", { timeout: 10000 }).catch(() => {});
step("Settings shows an editor's account the Weekly Challenge editor", (await opt.getAttribute("#weeklyEditor", "href").catch(() => "")) === "weekly-editor.html");
// Not (yet) an editor: the page says which email the server checked, and where to add it.
const editors = deps.config.editors;
deps.config.editors = [];
const notEd = await ctx.newPage();
await notEd.goto(`chrome-extension://${extId}/weekly-editor.html`);
await notEd.waitForFunction(() => document.getElementById("err").textContent.length > 0, null, { timeout: 10000 });
const notEdText = await notEd.textContent("#err");
step("an account that isn't an editor: the editor says which email the server checked, and where to add it",
  notEdText.includes("doesn't list learner@example.com as an editor") && notEdText.includes("AIM_EDITORS") && !(await notEd.$("#weeks .week")), notEdText);
await notEd.close();
deps.config.editors = editors;
// Before anything is published (0.82.1): the box shows Aim's first story, built in, at once, whatever the
// server says: here the server answers with an error, and an empty answer from an older version is kept.
srv.weeklyDown = true;
await sw.evaluate(() => chrome.storage.local.set({ weeklyCache: { week: wkWeekOf(localDay()), story: null, at: Date.now() - 10 * 60e3 } }));
await yt.goto("about:blank");
await yt.goto("https://www.youtube.com/");
await yt.waitForFunction(() => document.querySelector("#wp-home .wp-home-weekly")?.textContent.includes("A Resilient Water System"), null, { timeout: 8000 });
step("nothing published, the server failing, an empty answer kept from before: the box still shows the first story, with its picture",
  (await yt.$eval("#wp-home .wp-home-weekly-pic", n => n.style.backgroundImage)).includes("scenes/weekly/water-system.jpg"));
srv.weeklyDown = false;
await sw.evaluate(() => chrome.storage.local.remove("weeklyCache"));
const wkEd = await ctx.newPage();
const wkEdErrors = [];
wkEd.on("pageerror", e => wkEdErrors.push(e.message));
await wkEd.goto(`chrome-extension://${extId}/weekly-editor.html`);
await wkEd.waitForSelector("#weeks .week");
step("the editor: last week, this week and the next eight, all empty", (await wkEd.$$("#weeks .week")).length === 10 &&
  (await wkEd.textContent("#weeks .week >> nth=1")).includes("This week") && (await wkEd.textContent("#weeks .week >> nth=1")).includes("Empty"));
step("with nothing published, the editor says everyone sees Aim's first story, built in (0.82.1)",
  (await wkEd.textContent("#everyone")) === "Nothing is published yet, so everyone sees Aim's first story, A Resilient Water System, built in. Publish one below to replace it.");
const thisWk = wkEd.locator("#weeks .week").nth(1);
await thisWk.locator("summary").click();
await thisWk.locator("#theme").fill("water in the mountains");
await thisWk.locator("button:text-is('Draft with Aim')").click();
await wkEd.waitForSelector("#weeks .week >> nth=1 >> .pill.draft", { timeout: 15000 });
const wkWeek = [...deps.weekly.rows.keys()][0];
const wkTitle = thisWk.locator("label:has-text('Title') input").first();
step("Draft with Aim: the whole story in the form, from the card to the endings, as a draft", (await wkTitle.inputValue()) === "A Resilient Water System" &&
  (await thisWk.locator(".item-head:has-text('Chapter')").count()) === 9 && (await thisWk.locator(".item-head:has-text('Ending')").count()) === 6 &&
  srv.weeklyPrompts.at(-1).includes("THEME: water in the mountains") && deps.weekly.rows.get(wkWeek).status === "draft" && new Date(`${wkWeek}T12:00:00Z`).getUTCDay() === 1);
await wkTitle.fill("Water for the Valley");
await thisWk.locator("input[type=file]").setInputFiles(path.join(ROOT, "scenes", "weekly", "water-system.jpg"));
for (let i = 0; i < 100 && !deps.weekly.images.length; i++) await wkEd.waitForTimeout(100);
await wkEd.waitForFunction(() => document.querySelector("#weeks .week[open] .pic img")?.src.startsWith("https://"), null, { timeout: 10000 });
step("a picture: resized here, uploaded as a JPEG under 900 KB, and the story points at it", deps.weekly.images.length === 1 && deps.weekly.images[0].type === "image/jpeg" &&
  deps.weekly.images[0].bytes < 900 * 1024 && deps.weekly.images[0].week === wkWeek);
await thisWk.locator("button:text-is('Check')").click();
await wkEd.waitForSelector(".problems");
step("Check: the same rules the player uses say it's ready", (await wkEd.textContent(".problems")).includes("Ready to publish."));
const [ptPage] = await Promise.all([ctx.waitForEvent("page"), thisWk.locator("button:text-is('Playtest on YouTube')").click()]);
// Playwright can't stand in for the first load of a tab the extension opens: check where it went, then load it here.
const ptUrl = ptPage.url() === "about:blank" ? (await ptPage.waitForURL(/youtube/).then(() => ptPage.url())) : ptPage.url();
await ptPage.goto("about:blank");
await ptPage.goto("https://www.youtube.com/#aim-weekly-playtest");
await ptPage.waitForSelector("#wp-home .wp-wk-playtest", { timeout: 10000 });
step("Playtest on YouTube: the draft, in a new tab, marked as a playtest, with nothing published", ptUrl === "https://www.youtube.com/#aim-weekly-playtest" && (await ptPage.textContent("#wp-home .wp-wk-title")) === "Water for the Valley" &&
  (await ptPage.textContent("#wp-home .wp-wk-banner")).includes("Playtest of a draft") && (await deps.weekly.list("2000-01-03", "2100-01-01", true)).length === 0);
await ptPage.click("#wp-home .wp-wk-accept");
await ptPage.waitForSelector("#wp-home .wp-wk-num");
await ptPage.fill("#wp-home .wp-wk-num", "6912");
await ptPage.click("#wp-home .wp-wk-submit");
await ptPage.waitForSelector("#wp-home .wp-wk-ok");
const ptStore = await sw.evaluate(() => chrome.storage.local.get(["weeklyPlay", "weeklyPlaytest"]));
step("a playtest keeps its own playthrough, apart from the real one", !ptStore.weeklyPlay && ptStore.weeklyPlaytest.state.play.log.length === 1);
await ptPage.close();
await thisWk.locator("button:text-is('Publish')").click();
await wkEd.waitForFunction(() => document.getElementById("err").textContent.includes("tick the box"));
step("publishing asks you to say you checked it and playtested it", (await deps.weekly.list("2000-01-03", "2100-01-01", true)).length === 0);
await thisWk.locator(".check input").check();
await thisWk.locator("button:text-is('Publish')").click();
await wkEd.waitForSelector("#weeks .week >> nth=1 >> .pill.pub", { timeout: 10000 });
const wkPub = await deps.weekly.list("2000-01-03", "2100-01-01", true);
step("published, with your edits and its picture", wkPub.length === 1 && wkPub[0].data.title === "Water for the Valley" && wkPub[0].data.image.startsWith("https://") &&
  wkPub[0].data.chapters.length === 9 && wkPub[0].data.chapters[6].when?.flags?.[0] === "underRated" && !wkEdErrors.length, wkEdErrors.join(" | "));
if (process.env.SHOTS) { await wkEd.setViewportSize({ width: 1200, height: 1000 }); await wkEd.screenshot({ path: `${process.env.SHOTS}/weekly-editor.png` }); }
await wkEd.close();
// On YouTube: everyone's Weekly Challenge, signed in, so the narrator talks it through.
await sw.evaluate(() => chrome.storage.local.remove("weeklyCache"));
await yt.goto("https://www.youtube.com/");
await yt.bringToFront();
await yt.waitForFunction(() => document.querySelector("#wp-home .wp-home-weekly")?.textContent.includes("Water for the Valley"), null, { timeout: 10000 });
const wkChip = (await yt.textContent("#wp-home .wp-home-weekly")).replace(/\s+/g, " ");
step("Home (0.83): what you're here for, the search, and the Weekly Challenge as a button beside Learning plans, with a dot until you open it",
  (await yt.textContent("#wp-home .wp-scene-title")) === "What are you here for?" && !(await yt.$("#wp-home .wp-wk-card")) && wkChip.includes("Weekly Challenge") &&
  !!(await yt.$("#wp-home .wp-home-chips .wp-home-continue")) && !!(await yt.$("#wp-home .wp-home-weekly-new")), wkChip);
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/home-0.83.png` });
await yt.click("#wp-home .wp-home-weekly");
await yt.waitForSelector("#wp-home .wp-wk-page .wp-wk-card");
const wkCardText = (await yt.textContent("#wp-home .wp-wk-card")).replace(/\s+/g, " ");
step("its own page: the picture, title, premise and facts, Accept Challenge, what to be familiar with, and the impact",
  ["Weekly Challenge", "Water for the Valley", "~200 people", "Accept Challenge", "Be familiar with", "Terrain & elevation", "you'll still discover and apply the details yourself", "The Impact"].every(t => wkCardText.includes(t)) &&
  !!(await yt.$("#wp-home .wp-wk-card .wp-wk-pic")), wkCardText.slice(0, 200));
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/weekly-page.png` });
step("each topic a row, its hints hidden until you ask for one (0.82.4)", (await yt.$$("#wp-home .wp-wk-trow")).length === 4 && !(await yt.$("#wp-home .wp-wk-hint")) &&
  (await yt.textContent("#wp-home .wp-wk-hint-count")).includes("0 of 10 hints revealed"));
await yt.click("#wp-home .wp-wk-trow >> nth=0 >> .wp-wk-reveal");
step("Reveal a hint: one question worth looking into, with a video, and Another hint for the next",
  (await yt.$$("#wp-home .wp-wk-hint")).length === 1 && (await yt.textContent("#wp-home .wp-wk-trow >> nth=0")).includes("How do you turn a flow in liters per second into liters per day?") &&
  (await yt.textContent("#wp-home .wp-wk-trow >> nth=0 >> .wp-wk-reveal")).includes("Another hint") && (await yt.textContent("#wp-home .wp-wk-hint-count")).includes("1 of 10 hints revealed"));
await yt.click("#wp-home .wp-wk-hint-count button:text-is('Reveal all')");
const hintsText = await yt.textContent("#wp-home .wp-wk-trows");
const hintsKept = (await sw.evaluate(() => chrome.storage.local.get("weeklyHints"))).weeklyHints;
step("Reveal all: every hint, never the answers; what you revealed is kept for the week in this browser, and isn't a score",
  (await yt.$$("#wp-home .wp-wk-hint button")).length === 10 && !hintsText.includes("6,912") && !hintsText.includes("441") && !(await yt.$("#wp-home .wp-wk-reveal")) &&
  (await yt.textContent("#wp-home .wp-wk-hint-count")).includes("10 of 10 hints revealed") && hintsKept.title === "Water for the Valley" && hintsKept.shown[3] === 3, JSON.stringify(hintsKept));
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/weekly-card.png` });
await yt.click("#wp-home .wp-wk-hint button >> nth=0");
await yt.waitForURL(/search_query=flow%20rate%20unit%20conversion/);
await yt.goto("https://www.youtube.com/");
await yt.waitForSelector("#wp-home .wp-home-weekly");
step("opened once, the dot is gone", !(await yt.$("#wp-home .wp-home-weekly-new")));
await yt.click("#wp-home .wp-home-weekly");
await yt.waitForSelector("#wp-home .wp-wk-accept");
await yt.click("#wp-home .wp-wk-accept");
await yt.waitForSelector("#wp-home .wp-wk-panel .wp-wk-num");
let wkText = (await yt.textContent("#wp-home .wp-wk-panel")).replace(/\s+/g, " ");
step("Accept: chapter 1, the scene, what's given, and the budget and days the rules keep", wkText.includes("Chapter 1 of 8 · Mathematics") && wkText.includes("Is the spring enough?") &&
  wkText.includes("Budget: $40,000") && wkText.includes("Days to the dry season: 90") && wkText.includes("250 seconds"), wkText.slice(0, 200));
await yt.fill("#wp-home .wp-wk-num", "6000");
await yt.click("#wp-home .wp-wk-submit");
await yt.waitForSelector("#wp-home .wp-wk-again");
step("not quite: one more try, nothing given away", (await yt.textContent("#wp-home .wp-wk-again")).includes("one more try") && !(await yt.textContent("#wp-home .wp-wk-panel")).includes("6,912"));
await yt.fill("#wp-home .wp-wk-num", "6,912");
await yt.click("#wp-home .wp-wk-submit");
await yt.waitForSelector("#wp-home .wp-wk-ok");
step("worked out: the story goes on from it", (await yt.textContent("#wp-home .wp-wk-outcome")).includes("the spring is enough"));
await yt.click("#wp-home .wp-wk-next-btn");
await yt.fill("#wp-home .wp-wk-num", "441");
await yt.click("#wp-home .wp-wk-submit");
await yt.waitForSelector("#wp-home .wp-wk-ok");
await yt.click("#wp-home .wp-wk-next-btn");
await yt.waitForSelector("#wp-home .wp-wk-option");
await yt.reload();
await yt.waitForSelector("#wp-home .wp-home-weekly");
const savedChip = await yt.textContent("#wp-home .wp-home-weekly");
await yt.click("#wp-home .wp-home-weekly");
await yt.waitForSelector("#wp-home .wp-wk-accept");
step("a save point between chapters: the button says chapter 3, and the page picks up there", savedChip.includes("Chapter 3 of 8") &&
  (await yt.textContent("#wp-home .wp-wk-accept")).includes("Continue · Chapter 3 of 8"), savedChip);
await yt.click("#wp-home .wp-wk-accept");
await yt.waitForSelector("#wp-home .wp-wk-option");
await yt.click("#wp-home .wp-wk-team summary");
await yt.fill("#wp-home .wp-wk-ask-input", "What does PN mean?");
await yt.click("#wp-home .wp-wk-ask button");
await yt.waitForSelector("#wp-home .wp-wk-answer");
step("ask the narrator: answered only from what the team knows", (await yt.textContent("#wp-home .wp-wk-answer")).includes("PN ratings are in bar") &&
  srv.weeklyPrompts.at(-1).includes("WHAT THE TEAM KNOWS") && srv.weeklyPrompts.at(-1).includes("THE PLAYER ASKS: What does PN mean?"));
await yt.click("#wp-home .wp-wk-option:has-text('PN6')");
await yt.fill("#wp-home .wp-wk-why", "6 bar is well above the 4.4 bar at the bottom.");
await yt.click("#wp-home .wp-wk-decide");
await yt.waitForSelector("#wp-home .wp-wk-said", { timeout: 10000 });
wkText = (await yt.textContent("#wp-home .wp-wk-panel")).replace(/\s+/g, " ");
step("the rules decide what happened; the narrator reads your reasoning: what it weighed and what it missed", wkText.includes("a comfortable margin") &&
  wkText.includes("Your reasoning weighed") && wkText.includes("Worth weighing too") && wkText.includes("carrying and installing") &&
  srv.weeklyPrompts.at(-1).includes("THEIR REASONING: 6 bar is well above the 4.4 bar") && srv.weeklyPrompts.at(-1).includes("GOOD REASONING WEIGHS"), wkText.slice(0, 200));
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/weekly-feedback.png` });
await yt.click("#wp-home .wp-wk-next-btn");
// The morning rush, then where the tank goes.
await yt.fill("#wp-home .wp-wk-num", "1224");
await yt.click("#wp-home .wp-wk-submit");
await yt.waitForSelector("#wp-home .wp-wk-ok");
await yt.click("#wp-home .wp-wk-next-btn");
await yt.click("#wp-home .wp-wk-option:has-text('On the knoll')");
await yt.fill("#wp-home .wp-wk-why", "Above the taps, so gravity pushes the water out, and the long pipe can run all night.");
await yt.click("#wp-home .wp-wk-decide");
await yt.waitForSelector("#wp-home .wp-wk-said", { timeout: 10000 });
await yt.click("#wp-home .wp-wk-next-btn");
await yt.waitForSelector("#wp-home .wp-wk-bucket input");
wkText = (await yt.textContent("#wp-home .wp-wk-panel")).replace(/\s+/g, " ");
step("the budget: an event first, then share out what's left", wkText.includes("prices are up 25%") && wkText.includes("Budget: $28,000"));
for (const [i, v] of [10000, 6000, 8000].entries()) await yt.fill(`#wp-home .wp-wk-bucket input >> nth=${i}`, String(v));
await yt.fill("#wp-home .wp-wk-why", "Funded all three in full and kept $4,000 back.");
await yt.click("#wp-home .wp-wk-commit");
await yt.waitForSelector("#wp-home .wp-wk-said", { timeout: 10000 });
await yt.click("#wp-home .wp-wk-next-btn");
step("PN6 holds the pressure, so no pressure test: straight on to the storm", (await yt.textContent("#wp-home .wp-wk-panel")).includes("Chapter 7 of 8 · Judgment"));
await yt.click("#wp-home .wp-wk-option:has-text('Stop and secure')");
await yt.click("#wp-home .wp-wk-decide");
await yt.waitForSelector("#wp-home .wp-wk-said", { timeout: 10000 });
await yt.click("#wp-home .wp-wk-next-btn");
await yt.click("#wp-home .wp-wk-option:has-text('Train two caretakers')");
await yt.click("#wp-home .wp-wk-decide");
await yt.waitForSelector("#wp-home .wp-wk-said", { timeout: 10000 });
await yt.click("#wp-home .wp-wk-next-btn:has-text('See how it ends')");
await yt.waitForSelector("#wp-home .wp-wk-debrief", { timeout: 10000 });
wkText = (await yt.textContent("#wp-home .wp-wk-panel")).replace(/\s+/g, " ");
step("the end: how it ended (by the rules), each decision, the debrief, what to learn next, and how we know", wkText.includes("Water before the dry season") &&
  wkText.includes("Your decisions") && wkText.includes("right the first time") && wkText.includes("You worked the numbers") && wkText.includes("Friction loss") &&
  wkText.includes("How do we know?") && srv.weeklyPrompts.at(-1).includes("ENDING: Water before the dry season") && srv.weeklyPrompts.at(-1).includes("right on the second try"), wkText.slice(0, 300));
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/weekly-end.png`, fullPage: true });
const wkPlay = (await sw.evaluate(() => chrome.storage.local.get("weeklyPlay"))).weeklyPlay;
step("kept in this browser: the playthrough, the narrator's feedback and the debrief", wkPlay.play.done && wkPlay.play.log.length === 8 && !!wkPlay.feedback.pipe?.said && !!wkPlay.debrief?.summary);
await yt.click("#wp-home .wp-scene-x");
await yt.waitForSelector("#wp-home .wp-home-weekly");
step("back on Home: the button says See how it ended", (await yt.textContent("#wp-home .wp-home-weekly")).includes("See how it ended"));
// ---------- A lesson's challenge (0.70): a success condition decided up front, and a short plan ----------
// Each lesson on a learning plan starts this way (Paths, below, picks one from a plan).
const LIFT = { title: "How can an airplane fly upside down?", kind: "investigate", minutes: 15, difficulty: "intro", why: "Lift isn't only about the wing's shape.",
  success: "Explain how a wing makes lift upside down, including the angle of attack.", materials: [], safety: "", interest: "aviation",
  plan: [{ title: "What lift is", look: "How a wing turns air down", minutes: 5, search: "how wings make lift", guess: "What do you think a wing does to the air around it?" },
    { title: "Inverted flight", look: "Watch the angle", minutes: 6, search: "how planes fly upside down", guess: "How could a wing still lift when it's upside down?" },
    { title: "Attempt the challenge", look: "Explain it", minutes: 4, search: "" }] };
const started = await sw.evaluate(c => serial(() => challengeStart(c)), LIFT);
await yt.goto(started.url);
await yt.waitForURL(/search_query=how%20wings%20make%20lift/);
const chAim = (await sw.evaluate(() => chrome.storage.local.get("purpose"))).purpose;
step("a challenge becomes your aim: on the shelf, its plan as the map, starting with the first step's search",
  chAim.text === "How can an airplane fly upside down?" && chAim.goal === true && chAim.challenge.status === "active" && chAim.map.parts.length === 2);
// ---------- Guess first, explain after (0.71) ----------
await sw.evaluate(() => serial(async () => {
  const { purpose } = await chrome.storage.local.get("purpose");
  allow(purpose, [{ id: "lift00000aa", title: "How wings make lift", channel: "Flight Training Network" }], [], "how wings make lift");
  await chrome.storage.local.set({ purpose });
}));
await yt.goto("https://www.youtube.com/watch?v=lift00000aa");
await yt.waitForSelector("#wp-aimpanel .wp-pre", { timeout: 10000 });
const preText = (await yt.textContent("#wp-aimpanel .wp-pre")).replace(/\s+/g, " ");
step("before the video: a question to take a real guess at, from the plan, with Skip", preText.includes("Before you watch") && preText.includes("What do you think a wing does to the air around it?") &&
  preText.includes("Skip"), preText);
if (process.env.SHOTS) { await yt.setViewportSize({ width: 1100, height: 760 }); await yt.addStyleTag({ content: "ytd-watch-flexy{display:grid;grid-template-columns:1fr 380px;gap:24px;padding:24px} #movie_player{aspect-ratio:16/9;background:#000;border-radius:12px} #secondary{grid-column:2;grid-row:1/4}" });
  await yt.screenshot({ path: `${process.env.SHOTS}/guess-first.png` }); }
await yt.fill("#wp-aimpanel .wp-pre-input", "Maybe it pushes air down, so the wing goes up?");
await yt.click("#wp-aimpanel .wp-pre button:text-is('Save my guess')");
await yt.waitForSelector("#wp-aimpanel .wp-pre-saved");
let guessed = (await sw.evaluate(() => chrome.storage.local.get("purpose"))).purpose.map.parts[0].guessed;
step("the guess is kept with that part of the aim", guessed?.text === "Maybe it pushes air down, so the wing goes up?");
srv.talk.push({ message: "Before the video you guessed it pushes air down. Now: how does the wing do that?", done: false, memory: [], marks: [] },
  { message: "Yes: the wing's angle turns the air down, and the air pushes back up. The gap: why that stops at a steep angle.", done: true, memory: [], marks: [],
    gaps: [{ title: "Stalls", what: "Why lift stops at a steep angle", search: "why wings stall" }], next: "So why would tilting the wing too far make it stop lifting?",
    feedback: { explained: ["A wing makes lift by turning air down"], uncertain: [], misconceptions: [] } });
await yt.evaluate(() => document.querySelector("video").dispatchEvent(new Event("ended")));
await yt.waitForSelector("#wp-aimpanel button:text-is('Explain it in a minute')", { timeout: 8000 });
step("when it ends: your guess comes back, and one minute to explain", (await yt.textContent("#wp-aimpanel .wp-ap-prompt")).includes("you guessed: “Maybe it pushes air down"));
await yt.click("#wp-aimpanel button:text-is('Explain it in a minute')");
await answerBox();
step("the one-minute close knows what you watched and what you guessed", srv.talkPrompts.at(-1).includes("MODE: Close") && srv.talkPrompts.at(-1).includes("JUST WATCHED: What lift is") &&
  srv.talkPrompts.at(-1).includes("THEIR GUESS BEFORE WATCHING") && (await yt.textContent(".wp-talk .wp-talk-progress")).includes("about a minute"));
await yt.fill(".wp-talk-input", "The wing is tilted, so it turns the air downward, and the air pushes it up.");
await yt.press(".wp-talk-input", "Enter");
await yt.waitForSelector(".wp-talk .wp-fb-next");
const closeText = (await yt.textContent(".wp-talk .wp-talk-feedback")).replace(/\s+/g, " ");
const closed = (await sw.evaluate(() => chrome.storage.local.get("purpose"))).purpose;
step("it ends with one gap and an open question for next time, kept with the aim", closeText.includes("Next time") && closeText.includes("tilting the wing too far") &&
  closed.map.parts[0].closedAt > 0 && closed.openQuestion?.q.startsWith("So why would tilting"), closeText.slice(0, 200));
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/close-next.png` });
await yt.click(".wp-talk button:text-is('Close')");
await yt.goto("https://www.youtube.com/");
await ytContinue();
await yt.waitForSelector("#wp-home .wp-open-q");
step("back on the homepage, the open question waits under your aim", (await yt.textContent("#wp-home .wp-open-q")).includes("tilting the wing too far"));
await yt.goto("https://www.youtube.com/watch?v=lift00000aa");
await yt.waitForSelector("#wp-aimpanel .wp-pre", { timeout: 10000 });
step("next video: last time's open question is the one to guess at first", (await yt.textContent("#wp-aimpanel .wp-pre")).includes("Left open last time") &&
  (await yt.textContent("#wp-aimpanel .wp-pre")).includes("tilting the wing too far"));
await yt.click("#wp-aimpanel .wp-pre button:text-is('Skip')");
await yt.waitForTimeout(300);
step("Skip puts it away for now", !(await yt.$("#wp-aimpanel .wp-pre")));
srv.talk.push({ message: "Okay, the challenge: explain how a wing can make lift upside down, and what the angle of attack has to do with it.", done: false, memory: [], marks: [] },
  { message: "That's it: the pilot holds the nose up so the wing meets the air at a positive angle, upside down too.", done: true, memory: [], marks: [], verdict: "solid",
    feedback: { explained: ["Lift comes from the angle of attack, either way up"], uncertain: [], misconceptions: [] } });
await yt.goto("https://www.youtube.com/#aim-put-together");
await answerBox();
step("the Final Challenge asks for exactly the success condition", srv.talkPrompts.at(-1).includes("THE CHALLENGE: How can an airplane fly upside down?") &&
  srv.talkPrompts.at(-1).includes("SUCCESS CONDITION: Explain how a wing makes lift upside down"));
await yt.fill(".wp-talk-input", "Upside down the pilot pushes the nose up so the wing still meets the air at a positive angle of attack, so it still turns the air down.");
await yt.press(".wp-talk-input", "Enter");
await yt.waitForSelector(".wp-talk .wp-ch-outcome");
const outcome = (await yt.textContent(".wp-talk")).replace(/\s+/g, " ");
const doneAim = (await sw.evaluate(() => chrome.storage.local.get("purpose"))).purpose;
step("Challenge complete: restrained, what you demonstrated, kept with your answer as evidence, and what's next",
  outcome.includes("Challenge complete") && outcome.includes("You demonstrated: How can an airplane fly upside down?") && !(await yt.$(".wp-talk button:text-is('Find the next challenge')")) &&
  !!(await yt.$(".wp-talk button:text-is('Call it done')")) &&
  doneAim.challenge.status === "completed" && doneAim.challenge.attempts.at(-1).answer.startsWith("Upside down") && !/score|badge|%/i.test(outcome), outcome.slice(0, 200));
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/challenge-complete.png` });
await yt.click(".wp-talk button:text-is('Call it done')");
await yt.waitForTimeout(600);
// The learning record (0.87): the lesson with its steps and the Final Challenge's outcome, as evidence.
{
  const rec = await ctx.newPage();
  await rec.goto(`chrome-extension://${extId}/record.html`);
  await rec.waitForSelector("#record .entry .lesson");
  const recText = (await rec.textContent("#record")).replace(/\s+/g, " ");
  step("the learning record shows the lesson: its steps, and the Final Challenge demonstrated with your answer",
    recText.includes("How can an airplane fly upside down?") && recText.includes("Show it") && recText.includes("Demonstrated") &&
    recText.includes("Final Challenge") && recText.includes("Upside down the pilot pushes") && recText.includes("lessons demonstrated") && !/undefined|NaN|score/i.test(recText), recText.slice(0, 240));
  if (process.env.SHOTS) {
    await rec.setViewportSize({ width: 1100, height: 900 }); await rec.screenshot({ path: `${process.env.SHOTS}/record.png`, fullPage: true });
    await rec.emulateMedia({ media: "print" }); await rec.screenshot({ path: `${process.env.SHOTS}/record-print.png`, fullPage: true });
  }
  await rec.close();
  await yt.bringToFront();
}

// ---------- Paths (0.72): an interest and its goal, an ordered plan, lessons picked up in order ----------
await yt.goto("https://www.youtube.com/");
await yt.bringToFront();
await ytContinue();
await yt.waitForSelector("#wp-home .wp-pw");
await yt.click("#wp-home .wp-pw-plus");
await yt.fill("#wp-home .wp-pw-add input >> nth=0", "Aviation");
await yt.fill("#wp-home .wp-pw-add input >> nth=1", "Earn a private pilot's license");
await yt.click("#wp-home .wp-pw-add button:text-is('Add')");
await yt.waitForFunction(() => document.querySelector("#wp-home .wp-pw")?.textContent.includes("lessons to: How a plane flies"), null, { timeout: 20000 })
  .catch(async e => { console.log("  (the plans window said: " + ((await yt.textContent("#wp-home .wp-pw").catch(() => "")) || "nothing").replace(/\s+/g, " ").slice(0, 400) + ")"); throw e; });
const pwText = (await yt.textContent("#wp-home .wp-pw")).replace(/\s+/g, " ");
step("+ adds an interest with its goal; Aim drafts its path, and the window shows progress to the next checkpoint",
  pwText.includes("Aviation") && pwText.includes("Earn a private pilot's license") && pwText.includes("0%") && pwText.includes("Lesson 1 · How does a wing make lift?") && pwText.includes("2 lessons to: How a plane flies") &&
  srv.pathPrompts.some(x => x.includes("INTEREST: Aviation") && x.includes("GOAL: Earn a private pilot's license")), pwText.slice(0, 200));
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/start-a-challenge.png`, fullPage: true });
// Your week (0.80): five hours over every day, so today always has a piece.
await yt.click("#wp-home .wp-pw-row:has-text('Aviation') .wp-pw-week button:text-is('Set your week')");
await yt.waitForSelector("#wp-home .wp-week-edit");
await yt.click("#wp-home .wp-week-edit .wp-week-chip:text-is('5 hours')");
for (const d of ["Tue", "Thu", "Fri", "Sun"]) await yt.click(`#wp-home .wp-week-edit .wp-week-chip:text-is('${d}')`);
step("Set your week: how much time and which days, with what that means a day", (await yt.textContent("#wp-home .wp-week-edit")).includes("About 43 min on each. A day you miss rolls forward."));
await yt.click("#wp-home .wp-week-edit button:text-is('Save')");
await yt.waitForSelector("#wp-home .wp-pw-today");
const todayLine = (await yt.textContent("#wp-home .wp-pw-today")).replace(/\s+/g, " ");
step("the plan's row says today's piece: its minutes, and the lesson's steps", todayLine === "Today · 42 min · Lesson 1: Watch, Read, Try, Explain, Show it and the next lesson", todayLine);
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/week-row.png` });
await yt.click("#wp-home .wp-scene-x");
await yt.waitForSelector("#wp-home .wp-home-today");
const todayChip = (await yt.textContent("#wp-home .wp-home-today")).replace(/\s+/g, " ").trim();
step("Home: Continue becomes today's piece", todayChip === "Today · 42 min · Aviation, Lesson 1: Watch, Read, Try, Explain, Show it", todayChip);
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/week-home.png` });
await yt.click("#wp-home .wp-home-today");
await yt.waitForURL(/search_query=how%20does%20a%20wing%20make%20lift/);
let pathAim = (await sw.evaluate(() => chrome.storage.local.get("purpose"))).purpose;
step("picking it up starts the first lesson, in order, as a challenge", pathAim.text === "How does a wing make lift?" && !!pathAim.pathRef && pathAim.challenge.status === "active");
// On the lesson's video (0.78): one panel, with the plan on it. A document of their own, for Read (0.79).
const groundRef = await sw.evaluate(() => serial(() => refAdd({ name: "Ground school notes", kind: "course",
  text: "Lift\n\nA wing makes lift by turning the air that flows past it downward. Pushing air down pushes the wing up: the downwash behind a wing is the other half of lift. The angle of attack sets how much air is turned.\n\nWeight\n\nWeight acts through the centre of gravity, and changes as fuel burns during a flight." })));
await yt.waitForTimeout(800);
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/lesson-results.png` });
await yt.goto("https://www.youtube.com/watch?v=alt2bbb");
await yt.waitForSelector("#wp-aimpanel .wp-ap-steps", { timeout: 10000 });
const lessonPanel = (await yt.textContent("#wp-aimpanel")).replace(/\s+/g, " ");
const kinds = await yt.$$eval("#wp-aimpanel .wp-ap-step-kind", ns => ns.map(n => n.textContent));
step("on a lesson's video, one panel with the plan on it: where the lesson sits, its steps by kind with the one you're on, and the lesson after",
  lessonPanel.includes("Aviation · Unit 1 · Lesson 1 of about 5") && lessonPanel.includes("How does a wing make lift?") && kinds.join(",") === "Watch,Read,Try,Explain,Show it" &&
  (await yt.textContent("#wp-aimpanel .wp-ap-step.now")).includes("Lift") && (await yt.textContent("#wp-aimpanel .wp-ap-step.final")).includes("the Final Challenge") &&
  lessonPanel.includes("Then: Why can a plane stall at any speed?") && !!(await yt.$("#wp-aimpanel .wp-ap-step.now")) &&
  (await yt.evaluate(() => [...document.querySelector("#secondary").children].filter(n => n.classList.contains("wp")).length)) === 1, lessonPanel.slice(0, 300));
if (process.env.SHOTS) {
  await yt.setViewportSize({ width: 1100, height: 760 });
  await yt.addStyleTag({ content: "ytd-watch-flexy{display:grid;grid-template-columns:1fr 380px;gap:24px;padding:24px} #movie_player{aspect-ratio:16/9;background:#000;border-radius:12px} #secondary{grid-column:2;grid-row:1/4}" });
  await yt.waitForTimeout(1200);
  await yt.screenshot({ path: `${process.env.SHOTS}/lesson-watch.png` });
}
// One ask at a time (0.83.2): while the guess before the video is open, the next step waits as one line.
step("while the guess is open, the next step waits as one line", !!(await yt.$("#wp-aimpanel .wp-pre-input")) && !(await yt.$("#wp-aimpanel .wp-step-card")) &&
  (await yt.textContent("#wp-aimpanel .wp-ap-nextline")).includes("Read · On lift"));
await yt.click("#wp-aimpanel .wp-pre button:text-is('Skip')");
// Lessons as steps (0.79). Read: a trusted source by search, never a link the AI wrote, and their own documents.
await yt.waitForSelector("#wp-aimpanel .wp-step-card .wp-step-doc", { timeout: 8000 });
const readCard = (await yt.textContent("#wp-aimpanel .wp-step-card")).replace(/\s+/g, " ");
const readLinks = await yt.$$eval("#wp-aimpanel .wp-step-card a", as => as.map(a => [a.textContent, a.href, a.target]));
step("Read: what to look for, a search of the FAA's handbooks (Wikipedia too), and the matching passage of their own notes",
  readCard.includes("Next step") && readCard.includes("Read") && readCard.includes("On lift") && readCard.includes("How the wing turns the air down") &&
  readLinks[0][0] === "Find it in the FAA's handbooks" && readLinks[0][1] === "https://duckduckgo.com/?q=site%3Afaa.gov%20wing%20lift%20downwash" && readLinks[0][2] === "_blank" &&
  readLinks[1][1] === "https://en.wikipedia.org/w/index.php?search=wing%20lift%20downwash" && readCard.includes("In your documents") && readCard.includes("Ground school notes · Lift"),
  JSON.stringify(readLinks) + readCard.slice(0, 200));
await yt.click("#wp-aimpanel .wp-step-card summary");
step("a passage opens in place", (await yt.textContent("#wp-aimpanel .wp-step-doc p")).includes("downwash behind a wing"));
await sw.evaluate(id => serial(() => refRemove(id)), groundRef.reference.id);
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/lesson-read.png` });
await yt.click("#wp-aimpanel .wp-step-card button:text-is('Done reading')");
await yt.waitForFunction(() => document.querySelector("#wp-aimpanel .wp-step-card")?.textContent.includes("Paper wing"));
step("Done reading: the step is done, and Try is next", !!(await yt.$("#wp-aimpanel .wp-ap-step.done:has-text('On lift')")));
// Try: a small task, with a line on how it went.
await yt.fill("#wp-aimpanel .wp-step-note", "The paper rose when I blew over the top.");
await yt.click("#wp-aimpanel .wp-step-card button:text-is('Done')");
await yt.waitForFunction(() => document.querySelector("#wp-aimpanel .wp-step-card")?.textContent.includes("Why the air goes down"));
let lessonPlan = (await sw.evaluate(() => chrome.storage.local.get("purpose"))).purpose.challenge.plan;
step("Try: done, with how it went kept as evidence", !!lessonPlan[1].doneAt && !!lessonPlan[2].doneAt && lessonPlan[2].note === "The paper rose when I blew over the top.");
// Explain: one step of the lesson, opening on its question; done when the conversation ends.
srv.talk.push({ message: "Okay, why does turning air down push the wing up?", done: false, memory: [], marks: [] },
  { message: "Right: push the air down and the air pushes the wing up.", done: true, memory: [], marks: [] });
const beforeExplain = srv.talkPrompts.length;
await yt.click("#wp-aimpanel .wp-step-card button:text-is('Explain it')");
await answerBox();
const explainPrompt = srv.talkPrompts[beforeExplain] || "";
step("Explain: the conversation opens on the step's question, knowing what they read and tried",
  explainPrompt.includes("EXPLAIN THIS STEP: Why the air goes down: Why does turning air down push a wing up?") && explainPrompt.includes("THEY READ: On lift") &&
  explainPrompt.includes("THEY TRIED: Paper wing. What they said about it: The paper rose when I blew over the top."), explainPrompt.slice(0, 600));
await yt.fill(".wp-talk-input", "Newton: the wing pushes the air down, so the air pushes the wing up.");
await yt.press(".wp-talk-input", "Enter");
await yt.waitForSelector(".wp-talk button:text-is('Close')");
await yt.click(".wp-talk button:text-is('Close')");
await yt.waitForFunction(() => document.querySelector("#wp-aimpanel .wp-step-card")?.textContent.includes("Attempt the challenge"));
lessonPlan = (await sw.evaluate(() => chrome.storage.local.get("purpose"))).purpose.challenge.plan;
step("then Show it: the Final Challenge is all that's left", !!lessonPlan[3].doneAt && (await yt.textContent("#wp-aimpanel .wp-step-card")).includes("The Final Challenge"));
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/lesson-show.png` });
srv.talk.push({ message: "Okay: explain how a wing makes lift.", done: false, memory: [], marks: [] },
  { message: "Yes: the wing turns air down and the air pushes it up.", done: true, memory: [], marks: [], verdict: "solid", feedback: { explained: ["A wing turns air down"], uncertain: [], misconceptions: [] } });
await yt.goto("https://www.youtube.com/#aim-put-together");
await answerBox();
await yt.fill(".wp-talk-input", "The wing meets the air at an angle and turns it downward, so the air pushes the wing up.");
await yt.press(".wp-talk-input", "Enter");
await yt.waitForSelector(".wp-talk button:text-is('Next lesson')");
step("a lesson demonstrated: Challenge complete, then Next lesson", (await yt.textContent(".wp-talk .wp-ch-outcome")).includes("Challenge complete"));
await yt.click(".wp-talk button:text-is('Next lesson')");
await yt.waitForURL(/search_query=angle%20of%20attack%20explained/, { timeout: 10000 });
const paths1 = (await sw.evaluate(() => chrome.storage.local.get(["paths", "history"])));
step("Next lesson picks the path up where it left off; the finished lesson goes to history", paths1.paths[0].lessons[0].status === "completed" &&
  paths1.paths[0].lessons[1].status === "active" && paths1.history.some(h => h.text === "How does a wing make lift?" && h.challenge?.status === "completed"));
const pathPage = await ctx.newPage();
await pathPage.goto(`chrome-extension://${extId}/path.html?id=${encodeURIComponent(paths1.paths[0].id)}`);
await pathPage.waitForSelector(".units .unit");
const planText = (await pathPage.textContent("main")).replace(/\s+/g, " ");
step("the path page: the goal, progress, the units in order, the lesson in progress, and the step outside Aim with who to confirm with",
  planText.includes("Earn a private pilot's license") && planText.includes("20% of the plan · Ground knowledge") && planText.includes("1 lesson to the end of: How a plane flies") &&
  planText.includes("How a plane flies") && planText.includes("Weather") && planText.includes("Outside Aim") && planText.includes("Get an FAA medical certificate") &&
  planText.includes("confirm them with your flight instructor and the FAA") && !!(await pathPage.$("button:text-is('Continue on YouTube')")) && !/\bnull\b/.test(planText), planText.slice(0, 300));
step("the path page: your week, and the next steps laid on your days from today", planText.includes("Your week") && planText.includes("5 hours a week · Mon, Tue, Wed, Thu, Fri, Sat, Sun") &&
  (await pathPage.textContent(".week .days li.today")).includes("Lesson 2: Watch, Show it"), planText.slice(planText.indexOf("Your week"), planText.indexOf("Your week") + 200));
if (process.env.SHOTS) { await pathPage.setViewportSize({ width: 1100, height: 900 }); await pathPage.screenshot({ path: `${process.env.SHOTS}/path.png`, fullPage: true }); }
await pathPage.close();
await sw.evaluate(() => serial(() => finishPurpose("yes")));

// ---------- Your understanding: a learning aim's map, and its finish line ----------
srv.ask.push({ target: "Why the Western Roman Empire fell", kind: "learn", note: "Several causes worked together.", searches: ["fall of rome"], question: "", options: [], same_target: false,
  parts: [{ title: "Political instability", brief: "Civil wars and short reigns.", search: "roman political instability" },
    { title: "Economic pressures", brief: "Coins, taxes and trade.", search: "roman economy decline" },
    { title: "Military challenges", brief: "Armies loyal to their generals.", search: "late roman army" }] });
await yt.goto("https://www.youtube.com/");
await yt.bringToFront();
await yt.waitForSelector("#wp-home .wp-home-input");
await yt.fill(".wp-home-input", "I want to understand why the Western Roman Empire fell");
await yt.press(".wp-home-input", "Enter");
await yt.waitForURL(/search_query=fall%20of%20rome/);
let mapAim = (await sw.evaluate(() => chrome.storage.local.get("purpose"))).purpose;
step("a learning goal comes with a map of what understanding it takes", mapAim.map?.parts.map(x => x.title).join() === "Political instability,Economic pressures,Military challenges" &&
  mapAim.map.parts.every(x => x.status === "new"));
await yt.goto("https://www.youtube.com/");
await yt.waitForSelector("#wp-home .wp-home-todayline");
const todayLine2 = (await yt.textContent("#wp-home .wp-home-todayline")).replace(/\s+/g, " ");
step("in the middle of another aim, Continue is that aim, and today's piece of a plan is one quiet line under the buttons (0.83.2)",
  (await yt.textContent("#wp-home .wp-home-continue")).includes("Continue: Why the Western Roman Empire fell") && todayLine2.includes("Today") && todayLine2.includes("of Aviation, Lesson 2"), todayLine2);
await ytContinue();
await yt.waitForSelector("#wp-home .wp-map");
let mapText = (await yt.textContent(".wp-map")).replace(/\s+/g, " ");
step("Your understanding on the homepage: each part, not yet explored, how they fit together, and what's worth exploring next",
  mapText.includes("0 of 3 explained") && mapText.includes("Political instability") && mapText.includes("Not yet explored") && mapText.includes("How these fit together") &&
  mapText.includes("Worth exploring next: Political instability"), mapText);
// The Library (0.86): each card shows how far along it is, and what's up next.
const libPg = await ctx.newPage();
await libPg.goto(`chrome-extension://${extId}/targets.html`);
await libPg.waitForSelector("#list .plan-card");
const romeCard = (await libPg.textContent("#list .aim-card:has-text('Western Roman Empire')")).replace(/\s+/g, " ");
const planCardText = (await libPg.textContent("#list .plan-card")).replace(/\s+/g, " ");
step("the Library: each card shows its progress (evidence only) and what's up next",
  romeCard.includes("0 of 3 explained") && romeCard.includes("Up next") && romeCard.includes("Watch: Political instability") &&
  planCardText.includes("20% · 1 of about 5 lessons") && planCardText.includes("Up next") && planCardText.includes("Lesson 2") &&
  !!(await libPg.$("#list .plan-card .aim-card-progress [role=progressbar]")), `${romeCard} | ${planCardText}`);
if (process.env.SHOTS) { await libPg.setViewportSize({ width: 1200, height: 900 }); await libPg.screenshot({ path: `${process.env.SHOTS}/library-progress.png` }); }
await libPg.close();
await sw.evaluate(id => serial(() => talkMarks(id, [{ topic: "Political instability", status: "demonstrated" }, { topic: "Military challenges", status: "demonstrated" }])), mapAim.id);
await yt.reload();
await ytContinue();
await yt.waitForSelector("#wp-home .wp-map button:text-is('Put it together')");
mapText = (await yt.textContent(".wp-map")).replace(/\s+/g, " ");
step("explained by what you said: most of it there, Aim offers to put it together", mapText.includes("2 of 3 explained") && mapText.includes("Explained"), mapText);
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/understanding.png`, fullPage: true });
srv.talk.push({ message: "So, in a few sentences: why did the Western Roman Empire fall?", done: false, memory: [], marks: [], verdict: "none" },
  { message: "You connect the army and the money well. What it leaves out is why the East held on when the West didn't, which historians still argue about.", done: true,
    memory: [], marks: [{ topic: "Economic pressures", status: "demonstrated" }], verdict: "solid" });
await yt.click(".wp-map button:text-is('Put it together')");
await answerBox();
step("putting it together: the librarian asks for the whole answer, knowing what you've explained", (await yt.textContent(".wp-talk")).includes("in a few sentences") &&
  srv.talkPrompts.at(-1).includes("MODE: Synthesis") && srv.talkPrompts.at(-1).includes("- Political instability: explained it"));
await yt.fill(".wp-talk-input", "The armies backed generals over Rome, the money ran out, and the frontier couldn't hold.");
await yt.press(".wp-talk-input", "Enter");
await yt.waitForSelector(".wp-talk button:text-is('Call it done')");
step("a finish line: what it does well, what it leaves out, then Call it done or Explore the debates",
  (await yt.textContent(".wp-talk")).includes("historians still argue") && !!(await yt.$(".wp-talk button:text-is('Explore the debates')")));
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/finish-line.png` });
await yt.click(".wp-talk button:text-is('Call it done')");
await yt.waitForURL("https://www.youtube.com/");
await yt.waitForTimeout(600);
const finished = (await sw.evaluate(() => chrome.storage.local.get("history"))).history.filter(h => h.type === "purpose").at(-1);
step("Call it done ends the aim, with its map put together", finished.text === "Why the Western Roman Empire fell" && finished.map?.synthesis?.verdict === "solid" &&
  finished.map.parts.every(x => x.status === "explained"), JSON.stringify(finished.map?.parts));

step("with captions off, the librarian reads none", srv.captionFetches === fetchesBefore && !srv.talkPrompts.at(-1).includes("WHAT WAS SAID"));
// ---------- Put it into practice ----------
srv.talk.push({ message: "You've watched three takes on frame-and-panel doors. If your rails came out a hair short, what would you do?", done: false, memory: [], marks: [], verdict: "none" },
  { message: "That's the instinct you want. The best way to find out is on scrap, before the real door.", done: true, memory: [], marks: [], verdict: "none",
    practice: { title: "Build a miniature frame-and-panel door", why: "You'll see if your cope-and-stick joints line up before you cut good wood.", search: "miniature frame and panel door beginner" } });
await sw.evaluate(() => serial(async () => {
  await startPurpose({ text: "Learn to build strong cabinet doors" });
  const { purpose } = await chrome.storage.local.get("purpose");
  purpose.videos = [{ id: "cab1", title: "Frame and panel doors explained", channel: "Woodworking for Everyone", sec: 600, at: Date.now() }];
  await chrome.storage.local.set({ purpose });
}));
await yt.goto("https://www.youtube.com/");
await yt.bringToFront();
await ytContinue();
await yt.waitForSelector("#wp-home .wp-home-current");
await ytMenu();
await yt.click(".wp-dropdown button:has-text('Talk it through')");
await answerBox();
await yt.fill(".wp-talk-input", "Recut them. Or shim the joint, I guess.");
await yt.press(".wp-talk-input", "Enter");
await yt.waitForSelector(".wp-talk .wp-practice");
const prText = (await yt.textContent(".wp-talk .wp-practice")).replace(/\s+/g, " ");
step("a conversation can close with one small way to put it into practice, and a project video to find", prText.includes("Put it into practice") &&
  prText.includes("Build a miniature frame-and-panel door") && prText.includes("Find a project video") && prText.includes("Save for later"), prText);
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/practice.png` });
await yt.click(".wp-talk .wp-practice button:text-is('Save for later')");
await yt.waitForSelector(".wp-talk .wp-practice :text('Saved with your aim')");
await yt.click(".wp-talk button:text-is('Close')");
await yt.reload();
await ytContinue();
await yt.waitForSelector("#wp-home .wp-practice-home");
step("saved, it's on the homepage with the aim", (await yt.textContent(".wp-practice-home")).includes("Build a miniature frame-and-panel door"));
await yt.click(".wp-practice-home button:text-is('I tried it')");
await yt.fill(".wp-practice-home textarea", "The rails were short; I measured from the wrong edge.");
await yt.click(".wp-practice-home button:text-is('Save')");
await yt.waitForSelector(".wp-practice-home :text('You tried it')");
step("I tried it: your word for it, with a note", ((await sw.evaluate(() => chrome.storage.local.get("purpose"))).purpose.practice || {}).note === "The rails were short; I measured from the wrong edge.");
srv.talk.push({ message: "How did the miniature door come out? You said the rails were short.", done: false, memory: [], marks: [], verdict: "none" });
await yt.click(".wp-practice-home button:text-is('Talk about how it went')");
await answerBox();
step("the next conversation asks how it went, with your note", srv.talkPrompts.at(-1).includes("THEY TRIED: Build a miniature frame-and-panel door. What they said about it: The rails were short"));
await yt.click(".wp-talk [aria-label='Close']");
await sw.evaluate(() => serial(() => finishPurpose("yes")));

// Exploring: back on the homepage after a real stretch, one invitation; Maybe later backs off.
srv.talk.push({ message: "You went from Roman roads to aqueducts. If you had to get water into a hill town with no pumps, how would you do it?", done: false, memory: [], marks: [] });
await sw.evaluate(() => serial(async () => {
  await startPurpose({ text: "Exploring History", learn: { topic: "History", videos: [] } });
  const { purpose } = await chrome.storage.local.get("purpose");
  purpose.videos = ["r1", "r2", "r3"].map((id, i) => ({ id, title: ["How Roman roads were built", "Roman aqueducts", "Roman concrete"][i], channel: "History Dose", sec: 300, at: Date.now() }));
  await chrome.storage.local.set({ purpose });
}));
await yt.goto("https://www.youtube.com/");
await yt.waitForSelector("#wp-home .wp-talk-offer .wp-talk-q", { timeout: 10000 });
step("exploring: back on the homepage after three videos, one invitation to talk, lightly", (await yt.textContent(".wp-talk-offer")).includes("hill town") &&
  srv.talkPrompts[srv.talkPrompts.length - 1].includes("MODE: Explore") && srv.talkPrompts[srv.talkPrompts.length - 1].includes("at most 1 question"));
if (process.env.SHOTS) await yt.screenshot({ path: `${process.env.SHOTS}/talk-explore.png` });
await yt.click(".wp-talk-offer button:text-is('Maybe later')");
await yt.waitForTimeout(300);
let talkState = (await sw.evaluate(() => chrome.storage.local.get("talk"))).talk;
step("Maybe later: it goes, and the next one waits twice as long", !(await yt.$(".wp-talk-offer")) && talkState.wait === 2 * 86400000);
await yt.reload();
await yt.waitForSelector("#wp-home .wp-home-weekly");
await yt.waitForTimeout(800);
step("and it isn't offered again for this session", !(await yt.$(".wp-talk-offer")));
// While watching: a video that connects to something you explained before.
await sw.evaluate(() => serial(async () => {
  await memoryAdd([{ subject: "Roman concrete", idea: "Volcanic ash reacts with seawater and keeps strengthening", understood: "solid" }], "old");
  const { memory, purpose } = await chrome.storage.local.get(["memory", "purpose"]);
  memory[0].at = Date.now() - 20 * 86400000;
  purpose.allowed.push({ id: "conc9", title: "Why self-healing concrete works", channel: "Practical Engineering", at: Date.now() });
  await chrome.storage.local.set({ memory, purpose });
}));
await yt.goto("https://www.youtube.com/watch?v=conc9");
await yt.waitForSelector("#wp-aimpanel .wp-connect", { timeout: 8000 });
step("while watching: one quiet line when a video connects to something you explained before", (await yt.textContent(".wp-connect")).includes("Roman concrete"));
await sw.evaluate(() => serial(() => finishPurpose("yes")));
await yt.close();

// An expired access token refreshes quietly, once, even with calls racing.
await sw.evaluate(async () => { const s = await loadSession(); s.expiresAt = Date.now() - 1000; await saveSession(s); });
const tokens = await sw.evaluate(() => Promise.all([accessToken(), accessToken(), accessToken()]));
step("expired session refreshes once for racing calls", srv.refreshes === 1 && new Set(tokens).size === 1, `refreshes=${srv.refreshes}`);

// A revoked session (signed out elsewhere) falls back to signed out.
for (const v of srv.sessions.values()) v.live = false;
await sw.evaluate(async () => { const s = await loadSession(); s.expiresAt = Date.now() - 1000; await saveSession(s); });
await opt.reload();
await opt.waitForSelector("#plusEmail");
step("a revoked session shows the sign-in form again", (await sw.evaluate(() => loadSession())) === null);

// ---------- sync across devices: a second browser ----------
async function signInHere(page) {
  await page.waitForSelector("#plusEmail");
  await page.fill("#plusEmail", user.email);
  await page.click("button:text-is('Send sign-in email')");
  await page.fill("#plusCode", CODE);
  await page.click("button:text-is('Sign in')");
  await page.waitForSelector("button:text-is('Sign out')");
}
await signInHere(opt);
// Browser A: an aim set aside, one finished (with a study session), a saved video, strict mode, a hidden channel.
const sinkId = await sw.evaluate(async () => {
  await serial(() => startPurpose({ text: "Fix the kitchen sink drain", search: "sink drain clog" }));
  const { purpose } = await chrome.storage.local.get("purpose");
  await serial(() => pausePurpose());
  await serial(() => startPurpose({ text: "Understand derivatives" }));
  await serial(() => startStudy({ title: "Derivatives", topics: [{ title: "Limits", brief: "b", searches: ["limits intro"] }] }));
  await serial(() => finishPurpose("yes"));
  await serial(() => saveForLater({ id: "vidSaved01", title: "How drains work", channel: "Plumbing 101" }));
  await serial(() => setSetting("strict", true));
  await serial(() => setAvoid("/@noisy", "Noisy", "hide"));
  return purpose.id;
});
await opt.waitForSelector("#plusSync");
step("Plus shows Sync across devices, off until turned on", !(await opt.isChecked("#plusSync")));
const shotSync = async name => { if (process.env.SHOTS) { await opt.setViewportSize({ width: 1000, height: 900 }); await (await opt.$("#plus")).screenshot({ path: `${process.env.SHOTS}/${name}.png` }); } };
await opt.click("#plusSync");
await opt.waitForFunction(() => /Synced/.test(document.getElementById("plusMsg").textContent));
await shotSync("sync-on");
step("turning sync on sends this browser's aims, saved videos and settings", [...deps.sync.rows.values()].some(r => r.id === sinkId) && [...deps.sync.rows.values()].some(r => r.data?.record?.text === "Understand derivatives") &&
  [...deps.sync.rows.values()].some(r => r.kind === "saved") && (await opt.textContent("#plusSyncState")).includes("Last synced"));

const ctx2 = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), "aim-")), {
  executablePath: process.env.CHROMIUM_PATH || undefined,
  headless: true, args: [`--disable-extensions-except=${ext}`, `--load-extension=${ext}`]
});
let [sw2] = ctx2.serviceWorkers();
if (!sw2) sw2 = await ctx2.waitForEvent("serviceworker");
await new Promise(r => setTimeout(r, 500));
await sw2.evaluate(() => serial(() => setOnboarding({ seenAll: true })));
const opt2 = await ctx2.newPage();
await opt2.goto(`chrome-extension://${extId}/options.html`);
await signInHere(opt2);
await opt2.waitForSelector("#plusSync");
await opt2.click("#plusSync");
await opt2.waitForFunction(() => /Synced/.test(document.getElementById("plusMsg").textContent));
const b1 = await sw2.evaluate(() => chrome.storage.local.get(["paused", "history", "saved", "settings", "avoid", "paths"]));
const a1paths = (await sw.evaluate(() => chrome.storage.local.get("paths"))).paths || [];
step("the second browser gets the set-aside aim, ready to resume", b1.paused.some(p => p.id === sinkId && p.text === "Fix the kitchen sink drain" && p.searches?.[0]?.q === "sink drain clog"));
step("…the finished one, with its study session, for the learning record", b1.history.some(h => h.text === "Understand derivatives" && h.outcome === "yes" && h.study?.title === "Derivatives"));
step("…saved videos, settings and channel rules", b1.saved.some(v => v.id === "vidSaved01") && b1.settings.strict === true && b1.avoid["/@noisy"]?.action === "hide");
step("…and the learning plans (1.0), each with its lessons and where it stands", a1paths.length > 0 && a1paths.every(x => {
  const y = (b1.paths || []).find(z => z.id === x.id);
  return y && y.interest === x.interest && y.lessons.length === x.lessons.length && JSON.stringify(y.lessons.map(l => l.status)) === JSON.stringify(x.lessons.map(l => l.status));
}), `${a1paths.length} here, ${(b1.paths || []).length} there`);
const rec2 = await sw2.evaluate(() => readAll().then(learningRecord));
step("the learning record in the second browser includes the first browser's study", rec2.entries.some(e => e.study?.title === "Derivatives"));

// Browser B finishes the sink aim and removes the saved video; A catches up with Sync now.
await sw2.evaluate(async id => { await serial(() => resumePurpose(id)); await serial(() => finishPurpose("partly")); await serial(() => removeSaved("vidSaved01")); return syncNow(); }, sinkId);
await opt.click("#plusSyncNow");
await opt.waitForFunction(() => /Synced/.test(document.getElementById("plusMsg").textContent));
const a2 = await sw.evaluate(() => chrome.storage.local.get(["paused", "history", "saved"]));
step("finishing an aim in one browser finishes it in the other", !a2.paused.some(p => p.id === sinkId) && a2.history.some(h => h.id === sinkId && h.outcome === "partly"));
step("removing a saved video removes it everywhere", !a2.saved.some(v => v.id === "vidSaved01"));
// A plan added in B shows up in A; removed in B, it's removed in A.
const woodId = await sw2.evaluate(async () => { const r = await serial(() => pathAdd({ interest: "Woodworking", goal: "Build a small hardwood box" })); await syncNow(); return r.path.id; });
await sw.evaluate(() => syncNow());
const a3 = (await sw.evaluate(() => chrome.storage.local.get("paths"))).paths || [];
await sw2.evaluate(async id => { await serial(() => pathRemove(id)); return syncNow(); }, woodId);
await sw.evaluate(() => syncNow());
const a4 = (await sw.evaluate(() => chrome.storage.local.get("paths"))).paths || [];
step("a plan added in one browser shows up in the other, and removing it removes it there too", a3.some(x => x.id === woodId && x.goal === "Build a small hardwood box") && !a4.some(x => x.id === woodId));
// A server from before 1.0 says no to plans: everything else still syncs, and plans wait.
srv.oldSync = true;
await sw.evaluate(async () => { await serial(() => pathAdd({ interest: "Astronomy", goal: "Find five constellations" })); await serial(() => saveForLater({ id: "vidSaved02", title: "Stars", channel: "Sky" })); });
const old = await sw.evaluate(() => syncNow());
const oldSt = await sw.evaluate(() => syncState());
step("with a server from before plans synced, the rest still syncs and plans wait for a day", old.result === "synced" && !oldSt.error && oldSt.skip?.path > 0 &&
  [...deps.sync.rows.values()].some(r => r.id === "vidSaved02") && ![...deps.sync.rows.values()].some(r => r.data?.interest === "Astronomy"), JSON.stringify(old));
srv.oldSync = false;
await sw.evaluate(async () => { const st = await syncState(); await saveSyncState({ ...st, skip: { path: Date.now() - 2 * 864e5 } }); return syncNow(); });
step("…and once the server takes them, a day later, the plans go too", [...deps.sync.rows.values()].some(r => r.data?.interest === "Astronomy"));
await sw.evaluate(() => serial(async () => { const { paths } = await chrome.storage.local.get("paths"); await pathRemove(paths.find(x => x.interest === "Astronomy").id); }));
await sw.evaluate(() => syncNow()); await sw2.evaluate(() => syncNow());
step("nothing is sent back and forth once both agree", (await sw.evaluate(() => syncNow())).sent === 0 && (await sw2.evaluate(() => syncNow())).sent === 0);
// An aim in progress in one browser shows up in the other as one to pick up.
await sw.evaluate(async () => { await serial(() => startPurpose({ text: "Wire a three-way switch" })); return syncNow(); });
await sw2.evaluate(() => syncNow());
step("an aim in progress elsewhere can be picked up here", (await sw2.evaluate(() => chrome.storage.local.get("paused"))).paused.some(p => p.text === "Wire a three-way switch" && p.elsewhere));
await ctx2.close();

await opt.click("#plusSyncErase");
await opt.waitForFunction(() => /Removed from Aim's server/.test(document.getElementById("plusMsg").textContent) && !document.getElementById("plusSync")?.checked);
step("Remove synced copy empties the server and turns sync off; this browser keeps its data",
  deps.sync.rows.size === 0 && !(await opt.isChecked("#plusSync")) && (await sw.evaluate(() => chrome.storage.local.get("history"))).history.length > 0,
  `${deps.sync.rows.size} ${await opt.isChecked("#plusSync")}`);
await opt.click("#plusSync");
await opt.waitForFunction(() => /Synced/.test(document.getElementById("plusMsg").textContent));
await opt.click("button:text-is('Sign out')");
await opt.waitForSelector("#plusEmail");
step("signing out turns sync off", (await sw.evaluate(() => syncState())).on === false);
await sw.evaluate(() => serial(async () => { await chrome.storage.local.set({ purpose: null }); }));

// Sign in again, then sign out.
await opt.fill("#plusEmail", user.email);
await opt.click("button:text-is('Send sign-in email')");
await opt.fill("#plusCode", CODE);
await opt.click("button:text-is('Sign in')");
await opt.waitForSelector("button:text-is('Sign out')");
const revokedBefore = srv.revoked;
await opt.click("button:text-is('Sign out')");
await opt.waitForSelector("#plusEmail");
step("sign out clears the session and revokes it on the server", (await sw.evaluate(() => loadSession())) === null && srv.revoked === revokedBefore + 1);

// ---------- sign-in with the link in Supabase's default email ----------
const emailLink = token => `${base}/auth/v1/verify?token=${token}&type=magiclink&redirect_to=${encodeURIComponent(srv.redirect)}`;
await opt.fill("#plusEmail", user.email);
await opt.click("button:text-is('Send sign-in email')");
await opt.waitForSelector("#plusCode");
step("the email asks Supabase to send the link back to Aim's sign-in page",
  srv.redirect?.startsWith(`chrome-extension://${extId}/signin.html?state=`), srv.redirect);
// Clicking the link: Supabase's page redirects to the extension, which finishes the sign-in.
const landing = await ctx.newPage();
await landing.goto(emailLink(LINK_TOKEN));
await landing.waitForSelector("h1:text-is(\"You're signed in\")");
step("clicking the emailed link signs in", (await sw.evaluate(() => loadSession()))?.email === user.email);
step("the tokens don't stay in the address bar", !landing.url().includes("#") && !landing.url().includes("state="));
await opt.bringToFront();
await opt.evaluate(() => window.dispatchEvent(new Event("focus")));
await opt.waitForSelector("button:text-is('Sign out')");
step("Settings notices the sign-in from the other tab", true);
// The same link can't sign in twice, and a link this browser didn't start is refused.
await landing.goto(`chrome-extension://${extId}/signin.html?state=not-ours#access_token=x&refresh_token=y`);
await landing.waitForSelector("h1:text-is(\"Sign-in didn't work\")");
step("a link this browser didn't start is refused", (await landing.textContent("p")).includes("wasn't started here"));
await opt.click("button:text-is('Sign out')");
await opt.waitForSelector("#plusEmail");
// Pasting the link instead (when the email opens in another browser).
await opt.fill("#plusEmail", user.email);
await opt.click("button:text-is('Send sign-in email')");
await opt.waitForSelector("#plusCode");
await opt.fill("#plusCode", emailLink(LINK_TOKEN));
await opt.click("button:text-is('Sign in')");
await opt.waitForSelector("button:text-is('Sign out')");
step("pasting the emailed link signs in", (await sw.evaluate(() => loadSession()))?.email === user.email);
await opt.click("button:text-is('Sign out')");
await opt.waitForSelector("#plusEmail");
await opt.fill("#plusEmail", user.email);
await opt.click("button:text-is('Send sign-in email')");
await opt.fill("#plusCode", emailLink("expired0000000000000000"));
await opt.click("button:text-is('Sign in')");
await opt.waitForFunction(() => /didn't work/.test(document.getElementById("plusMsg").textContent));
step("an old or used link explains itself", true);
await landing.close();

// ---------- your data ----------
// Still on the code step from the expired link above.
await opt.fill("#plusCode", CODE);
await opt.click("button:text-is('Sign in')");
await opt.waitForSelector("#plusExport");
// ---------- Scenarios: a call from your own protocols ----------
const scenAim = await sw.evaluate(async () => {
  await serial(() => refAdd({ name: "County EMS Protocols", kind: "protocol", level: "EMT", region: "Region 5",
    text: "ANAPHYLAXIS\n\nEpinephrine auto-injector 0.3 mg IM for adults per medical direction. Reassess breathing and blood pressure after giving it, and again every five minutes.\n\nCHEST PAIN\n\nAspirin 324 mg chewed if no allergy and no recent bleeding. Reassess pain and vitals often." }));
  await serial(() => startPurpose({ text: "EMT medications: anaphylaxis" }));
  return (await chrome.storage.local.get("purpose")).purpose.id;
});
const sc = await ctx.newPage();
await sc.goto(`chrome-extension://${extId}/aim.html?id=${scenAim}`);
await sc.waitForSelector("#ways");
step("an EMS aim's best way to practice is a scenario", (await sc.textContent("#ways .way.best")).includes("Scenario"));
await sc.click("#ways .way.best button");
await sc.waitForSelector("text=Set up a scenario");
step("the scenario is set up from the aim, at your references' level", (await sc.inputValue(".setup input[type=text]")) === "EMT medications: anaphylaxis" &&
  (await sc.inputValue(".setup select[aria-label='Your level']")) === "EMT" && (await sc.inputValue(".setup select[aria-label='Field']")) === "medical" && (await sc.textContent(".setup .refs")).includes("County EMS Protocols"));
await sc.click("button:text-is('Start the call')");
await sc.waitForSelector(".monitor");
step("the call: dispatch, the scene, and the monitor with her vitals", (await sc.textContent(".msg.dispatch")).includes("trouble breathing") &&
  (await sc.textContent(".monitor .num.hr b")) === "128" && (await sc.textContent(".monitor")).includes("82/50"));
step("the opening was grounded in her protocol's passage, at her level", /\[R1\.\d+\] ANAPHYLAXIS:\nEpinephrine auto-injector 0\.3 mg/.test(srv.scenarioPrompts[0]) && /THEIR LEVEL: EMT/.test(srv.scenarioPrompts[0]));
if (process.env.SHOTS) { await sc.setViewportSize({ width: 1200, height: 860 }); await sc.screenshot({ path: `${process.env.SHOTS}/scenario.png`, fullPage: true }); }
await sc.fill(".act textarea", "Give her the epinephrine auto-injector");
await sc.click("button:text-is('Do it')");
await sc.waitForSelector(".msg.you");
const said = await sc.textContent(".feed .msg.aim:last-of-type");
step("a dose that isn't in her protocol never reaches the page; the citation opens the passage", said.includes("the dose in your protocol") && !said.includes("0.5 mg") &&
  (await sc.textContent(".monitor .num.hr b")) === "112", said);
await sc.click(".feed .msg.aim:last-of-type .cite");
step("the cited passage is the protocol's own text", (await sc.textContent(".passage")).includes("Epinephrine auto-injector 0.3 mg IM"));
await sc.fill(".act textarea", "Transport and give a handoff report");
await sc.click("button:text-is('Do it')");
await sc.waitForSelector("h2:text-is('Debrief')");
const deb = await sc.textContent("main");
step("the debrief: what was happening, why, what counteracts it, what went well and what to work on", ["What was happening", "Why", "What counteracts it", "What you did well", "To work on", "Anaphylaxis from a bee sting"].every(t => deb.includes(t)) &&
  deb.includes("Aim left out 1 dose"));
if (process.env.SHOTS) await sc.screenshot({ path: `${process.env.SHOTS}/scenario-debrief.png`, fullPage: true });
const kept = await sw.evaluate(async id => (await chrome.storage.local.get("purpose")).purpose.scenarios, scenAim);
step("the debrief is kept with the aim, and nothing of the call stays on the server", kept?.length === 1 && kept[0].happening === "Anaphylaxis from a bee sting." && kept[0].actions === 2);
await sc.click("button:text-is('Go deeper: why?')");
await sc.waitForSelector(".ladder .rung");
step("Go deeper from the debrief: the next level down, with what counteracts it there, from her references", (await sc.textContent(".ladder .rung")).includes("leaky and wide") &&
  (await sc.textContent(".ladder .rung")).includes("From your references") && (await sc.textContent(".ladder")).includes("Go deeper: Why does histamine loosen those joins?") &&
  /STARTING FROM: Anaphylaxis from a bee sting: Histamine widened her vessels/.test(srv.deeperPrompts[0]));
if (process.env.SHOTS) await sc.screenshot({ path: `${process.env.SHOTS}/scenario-deeper.png`, fullPage: true });
// The aim's map: go deeper on a part, then explain it yourself to the librarian.
await sw.evaluate(async () => {
  const { purpose } = await chrome.storage.local.get("purpose");
  purpose.map = { parts: [{ id: "p1", title: "Why pressure drops", brief: "Leaky, widened vessels lose volume", search: "anaphylaxis hypotension", status: "explored" },
    { id: "p2", title: "How epinephrine reverses it", brief: "Squeeze vessels, open airways", search: "epinephrine anaphylaxis", status: "new" }], links: [] };
  await chrome.storage.local.set({ purpose });
});
await sc.goto(`chrome-extension://${extId}/aim.html?id=${scenAim}`);
await sc.waitForSelector("#understanding");
await sc.click("#understanding .part:has-text('Why pressure drops') button:text-is('Go deeper')");
await sc.click("#understanding .ladder button:text-is('Go deeper: why?')");
await sc.waitForSelector("#understanding .ladder .rung");
const chains = await sw.evaluate(async () => (await chrome.storage.local.get("purpose")).purpose.chains);
step("Go deeper on a part of the map: a level marked general background, kept with the aim under that part", (await sc.textContent("#understanding .ladder .rung")).includes("General background") &&
  chains?.find(c => c.partId === "p1")?.levels.length === 1);
if (process.env.SHOTS) { await sc.setViewportSize({ width: 1200, height: 900 }); await sc.screenshot({ path: `${process.env.SHOTS}/aim-deeper.png`, fullPage: true }); }
srv.talk.push({ message: "Okay, but why would leaky vessels make her pressure drop that fast?", done: false, memory: [], marks: [] });
await sc.click("#understanding .ladder button:text-is('Explain it yourself')");
await sc.waitForSelector(".wp-talk .wp-talk-question", { timeout: 15000 });
step("Explain it yourself: the librarian asks the next why about exactly that part", (await sc.textContent(".wp-talk")).includes("why would leaky vessels") &&
  /MODE: Deeper/.test(srv.talkPrompts.at(-1)) && /GO DEEPER ON: Why pressure drops \(Leaky, widened vessels lose volume\)\nTHE CHAIN SO FAR: Her pressure falls because fluid leaves the vessels\./.test(srv.talkPrompts.at(-1)), srv.talkPrompts.at(-1)?.slice(0, 300));
// An in-flight emergency: the instrument panel instead of a vitals monitor.
srv.scenario.push({ title: "Quiet over the lake", dispatch: "Cessna 172S, 3,500 ft, cruise over the lake, clear day.", message: "The engine coughs, then RPM drops and the oil pressure needle sags.",
  readings: { ias: 95, alt: 3400, vsi: -500, hdg: 270, rpm: 1200, oilp: 10, oilt: 230, fuel: 30, volts: 28, annunciator: "OIL PRESS" }, done: false,
  debrief: { happening: "", why: "", counteracted: "", well: [], missed: [] } });
await sc.goto(`chrome-extension://${extId}/scenario.html?field=aviation`);
await sc.waitForSelector("text=Set up a scenario");
await sc.fill(".setup input[type=text]", "Engine failure in cruise");
step("a flying scenario: pilot levels, the aircraft, and the safety line for flying", (await sc.inputValue(".setup select[aria-label='Your level']")) === "Private pilot" &&
  (await sc.textContent(".setup")).includes("Aircraft") && (await sc.textContent(".safety")).includes("not flight instruction"));
await sc.click("button:text-is('Start the call')");
await sc.waitForSelector(".panel");
step("the panel: airspeed, altitude, vertical speed and heading dials, engine gauges and the warning light", (await sc.$$(".panel .dial")).length === 4 &&
  (await sc.textContent(".panel .annunciator")) === "OIL PRESS" && (await sc.textContent(".panel")).includes("1200") && /THEIR LEVEL: Private pilot/.test(srv.scenarioPrompts.at(-1) || "") &&
  (await sc.textContent(".msg.dispatch")).includes("Cessna 172S"));
if (process.env.SHOTS) await sc.screenshot({ path: `${process.env.SHOTS}/scenario-aviation.png`, fullPage: true });
await sc.close();
await sw.evaluate(() => serial(() => finishPurpose("yes")));
const [download] = await Promise.all([opt.waitForEvent("download"), opt.click("#plusExport")]);
const exported = JSON.parse(fs.readFileSync(await download.path(), "utf8"));
step("Download my data: account, server data and this browser's data in one file", exported.format === "aim-export-1" &&
  exported.account.email === user.email && Array.isArray(exported.assessments) &&
  !!exported.browser.settings && "history" in exported.browser, Object.keys(exported).join());
step("the download never includes the sign-in session", !/"(acc|ref)-\d+"/.test(JSON.stringify(exported))); // whole tokens; random ids can contain "acc-1"
await opt.click("#plusDelete");
await opt.fill("#plusDeleteConfirm", "delete");
step("Delete stays disabled until DELETE is typed exactly", await opt.isDisabled("#plusDeleteGo"));
await opt.fill("#plusDeleteConfirm", "DELETE");
await opt.click("#plusDeleteGo");
await opt.waitForSelector("#plusEmail");
step("deleting the account cancels the subscription, removes it on the server and signs out here", (srv.closedCustomers || []).join() === "cus_test" && srv.deletedUsers.join() === user.id && (await sw.evaluate(() => loadSession())) === null);

// Aim Free keeps working alongside: the regular settings still save.
await opt.selectOption("#leisureMin", "30");
await opt.waitForTimeout(200);
step("regular settings still save", (await sw.evaluate(() => chrome.storage.local.get("settings"))).settings.leisureMin === 30);

await ctx.close();
server.close();
console.log(process.exitCode ? "\nSome checks failed." : "\nAll Plus checks passed.");
