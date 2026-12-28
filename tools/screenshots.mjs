// Screenshots of Aim's own screens, for the Chrome Web Store listing and the website: Aim loaded in
// Chromium with a believable week of use (a learning plan with a lesson done, a few aims, this week's
// challenge), on a stand-in youtube.com so no YouTube logo, video or thumbnail is in any picture. Also
// draws the store's promo tiles from the homepage scene. Everything in them is Aim's or the owner's.
//
//   PLAYWRIGHT=… CHROMIUM_PATH=… node tools/screenshots.mjs [out-dir]
//
// Writes, into out-dir (default site/assets/shots/): home, lesson, plan, library, record and weekly
// (.jpg, 1280×800, the store's screenshot size), and promo-small (440×280) and promo-marquee
// (1400×560) .png. STORE_LISTING.md says which goes where.
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT || "playwright");
const root = fileURLToPath(new URL("..", import.meta.url));
const out = path.resolve(process.argv[2] || path.join(root, "site/assets/shots"));
fs.mkdirSync(out, { recursive: true });

// A copy of Aim as people install it without an account (no server), with the tips already seen.
const EXT = fs.mkdtempSync(path.join(os.tmpdir(), "aim-shots-"));
for (const f of fs.readdirSync(root)) if (!["tests", "supabase", "docs", "tools", "site", "web", ".git", "real-youtube-report"].includes(f)) fs.cpSync(path.join(root, f), path.join(EXT, f), { recursive: true });
fs.writeFileSync(path.join(EXT, "config.js"), 'self.AIM_PLUS = { supabaseUrl: "", supabaseAnonKey: "" };\nself.AIM_ABOUT = { siteUrl: "", supportEmail: "" };');

// A plain stand-in for YouTube: Aim covers its homepage, and the watch page's player is a quiet frame.
const page = (body, title = "YouTube") => `<!doctype html><html lang="en" dark><head><title>${title}</title><style>
  html, body { margin: 0; background: #0f0f0f; color: #f1f1f1; font: 14px Roboto, Arial, sans-serif; }
  ytd-masthead { display: flex; align-items: center; height: 56px; padding: 0 16px; }
  ytd-masthead #end { margin-left: auto; display: flex; align-items: center; }
  ytd-watch-flexy { display: grid; grid-template-columns: minmax(0, 1fr) 402px; gap: 24px; padding: 12px 24px; }
  #movie_player { aspect-ratio: 16 / 9; border-radius: 12px; overflow: hidden; background: radial-gradient(120% 120% at 30% 20%, #2b3346 0%, #141821 60%, #0b0d12 100%); position: relative; }
  #movie_player::after { content: ""; position: absolute; inset: 0; margin: auto; width: 68px; height: 48px; border-radius: 14px; background: rgba(255,255,255,.14); }
  #movie_player video { display: none; }
  #movie_player::after { display: none; }
  #movie_player svg { position: absolute; inset: 0; width: 100%; height: 100%; }
  h1.ytd-watch-metadata { font: 700 20px/28px Roboto, Arial, sans-serif; margin: 14px 0 6px; }
  #channel-name a { color: #aaa; text-decoration: none; }
</style></head><body><ytd-app><ytd-masthead><div id="end"></div></ytd-masthead>${body}</ytd-app></body></html>`;
const WING = `<svg viewBox="0 0 1600 900" aria-hidden="true"><defs><linearGradient id="w" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e9e2d6"/><stop offset="1" stop-color="#b9b2a6"/></linearGradient></defs>
  <g fill="none" stroke="#7fa6c9" stroke-width="3" stroke-linecap="round" opacity=".55">
    <path d="M80 300 C 420 300, 560 250, 760 250 S 1150 330, 1520 360"/><path d="M80 380 C 420 380, 560 330, 760 320 S 1150 420, 1520 470"/>
    <path d="M80 560 C 420 560, 600 560, 800 545 S 1150 560, 1520 620"/><path d="M80 640 C 420 640, 620 650, 820 640 S 1150 660, 1520 720"/></g>
  <g transform="rotate(12 800 450)"><path d="M470 450 C 520 360, 760 345, 1130 430 C 760 470, 560 480, 470 450 Z" fill="url(#w)"/></g>
  <g stroke="#f3bf8a" stroke-width="3" fill="none"><path d="M470 452 L 1180 452" stroke-dasharray="10 10" opacity=".8"/><path d="M470 452 L 1160 600" opacity=".9"/>
    <path d="M780 452 A 310 310 0 0 1 772 516"/></g>
  <text x="820" y="500" fill="#f3bf8a" font-family="Arial, sans-serif" font-size="34" font-weight="700">α</text>
  <text x="80" y="140" fill="#f1f1f1" font-family="Arial, sans-serif" font-size="46" font-weight="700">Angle of attack</text>
  <text x="80" y="196" fill="#aab4c3" font-family="Arial, sans-serif" font-size="30">the angle between the wing and the oncoming air</text>
  <rect x="0" y="852" width="1600" height="48" fill="rgba(0,0,0,.45)"/><rect x="24" y="872" width="1552" height="6" rx="3" fill="rgba(255,255,255,.25)"/>
  <rect x="24" y="872" width="560" height="6" rx="3" fill="#e9e2d6"/><circle cx="584" cy="875" r="9" fill="#e9e2d6"/></svg>`;
const HOME = page(`<ytd-browse page-subtype="home"><div id="primary"><ytd-rich-grid-renderer></ytd-rich-grid-renderer></div></ytd-browse>`);
const WATCH = (id, title, channel) => page(`<ytd-watch-flexy video-id="${id}"><div>
  <div id="movie_player"><video class="html5-main-video" src="data:video/mp4;base64," muted></video>${WING}</div>
  <ytd-watch-metadata><h1 class="ytd-watch-metadata"><yt-formatted-string>${title}</yt-formatted-string></h1>
  <div id="owner"><div id="channel-name"><a href="/@flightschool">${channel}</a></div></div></ytd-watch-metadata></div>
  <div id="secondary"><div id="related"></div></div></ytd-watch-flexy>`, `${title} - YouTube`);
const LESSON_VIDEO = { id: "aoaLesson01", title: "Angle of Attack, Explained", channel: "Ground School Notes" };

const ctx = await chromium.launchPersistentContext(fs.mkdtempSync(path.join(os.tmpdir(), "aim-shots-user-")), {
  executablePath: process.env.CHROMIUM_PATH || undefined, headless: true, colorScheme: "dark",
  viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1,
  args: [`--disable-extensions-except=${EXT}`, `--load-extension=${EXT}`]
});
await ctx.route(/^https:\/\/www\.youtube\.com\//, route => {
  const u = new URL(route.request().url());
  if (u.pathname === "/oembed") return route.fulfill({ contentType: "application/json", body: JSON.stringify({ title: LESSON_VIDEO.title, author_name: LESSON_VIDEO.channel, author_url: "https://www.youtube.com/@flightschool" }) });
  if (u.pathname.startsWith("/feeds/") || u.pathname === "/results") return route.fulfill({ status: 404, body: "" });
  route.fulfill({ contentType: "text/html; charset=utf-8", body: u.pathname === "/watch" ? WATCH(u.searchParams.get("v"), LESSON_VIDEO.title, LESSON_VIDEO.channel) : HOME });
});
await ctx.route(/^https:\/\/(i\.ytimg\.com|yt3\.ggpht\.com)\//, r => r.abort());
let [sw] = ctx.serviceWorkers();
if (!sw) sw = await ctx.waitForEvent("serviceworker");
const id = sw.url().split("/")[2];
await new Promise(r => setTimeout(r, 700));

// ---------- a believable few weeks ----------
const planId = await sw.evaluate(async VIDEO => serial(async () => {
  const DAY = 864e5;
  await setOnboarding({ seenAll: true });
  await setSetting("learnTopics", ["science", "engineering", "history"]);
  // A few aims, finished and set aside, for the Library and the record.
  const past = async (text, search, videos, outcome, daysAgo) => {
    await startPurpose({ text, search });
    const { purpose } = await chrome.storage.local.get("purpose");
    purpose.startedAt = Date.now() - daysAgo * DAY;
    purpose.videos = videos.map(([vid, title, channel, min], i) => ({ id: vid, title, channel, sec: min * 60, at: purpose.startedAt + i * 9e5 }));
    purpose.usedSec = videos.reduce((s, v) => s + v[3] * 60, 0);
    await chrome.storage.local.set({ purpose });
    if (outcome) await finishPurpose(outcome); else await pausePurpose();
  };
  await past("Learn to sharpen my chisels", "how to sharpen a chisel", [["chis0000001", "Sharpening Chisels by Hand", "Workshop Basics", 14], ["chis0000002", "Honing Guides Compared", "Workshop Basics", 9]], "yes", 12);
  await past("Understand why the Roman Republic fell", "fall of the roman republic", [["rome0000001", "The Late Republic in 20 Minutes", "History Desk", 20], ["rome0000002", "Caesar Crosses the Rubicon", "History Desk", 16]], null, 6);
  await past("Understand how vaccines train the immune system", "how vaccines work", [["vacc0000001", "Vaccines, Simply", "Science Hour", 11]], "yes", 9);
  await past("Fix a dripping kitchen faucet", "fix dripping faucet cartridge", [["fauc0000001", "Replacing a Faucet Cartridge", "Home Fix", 12]], "yes", 3);
  // A learning plan: the big picture, two lessons, and the first one done with its evidence.
  const r = await pathAdd({ interest: "Aviation", goal: "Earn a private pilot's license", why: "I want to fly my family to the coast." });
  const lesson = (title, unit, success, steps) => ({ title, kind: "understand", minutes: 25, success, unit, plan: steps });
  await pathPlanSave(r.path.id, {
    title: "Earn a private pilot's license", scope: "The ground knowledge for a private pilot certificate; flying needs an instructor.", measure: "Ground knowledge",
    confirm: "Requirements change: confirm them with your flight instructor and the FAA.",
    units: [{ title: "How a plane flies", about: "Lift, weight, thrust and drag", lessons: 3 }, { title: "Weather", about: "What pilots read in the sky", lessons: 3 },
      { title: "Airspace", about: "Who flies where", lessons: 2 }, { title: "Navigation", about: "Charts, headings and checkpoints", lessons: 3 }],
    outside: [{ title: "Get an FAA medical certificate", after: 2, note: "From an aviation medical examiner, before flying solo." }],
    lessons: [
      lesson("How does a wing make lift?", 1, "Explain, in your own words, how a wing's shape and angle make lift.", [
        { do: "watch", title: "Lift, step by step", look: "", minutes: 8, search: "how does a wing generate lift" },
        { do: "read", title: "Bernoulli and Newton", look: "Both explanations, and where each fits", minutes: 6, source: "faa", search: "lift Bernoulli Newton airfoil" },
        { do: "try", title: "A paper wing", look: "Blow across a strip of paper and watch it rise", minutes: 4 },
        { do: "explain", title: "Shape and angle", look: "Why does a wing's angle matter as much as its shape?", minutes: 3 },
        { do: "show", title: "Attempt", look: "", minutes: 4 }]),
      lesson("Why can a plane stall at any speed?", 1, "Explain why a stall depends on angle of attack, not speed.", [
        { do: "watch", title: "Angle of attack", look: "", minutes: 8, search: "angle of attack explained" },
        { do: "try", title: "A hand out the window", look: "Tilt your hand in the wind, safely, from a passenger seat", minutes: 3 },
        { do: "explain", title: "Angle, not speed", look: "Why is a stall about angle, not speed?", minutes: 3 },
        { do: "show", title: "Attempt", look: "", minutes: 4 }])]
  });
  await pathWeekSet(r.path.id, { minutes: 120, days: [1, 3, 5, 6] });
  const p1 = (await pathsAll()).find(x => x.id === r.path.id);
  await pathLessonBegin(r.path.id, p1.lessons[0].id);
  let { purpose } = await chrome.storage.local.get("purpose");
  purpose.startedAt = Date.now() - 4 * DAY;
  purpose.videos = [{ id: "lift0000001", title: "How Wings Really Make Lift", channel: "Ground School Notes", sec: 540, at: Date.now() - 4 * DAY }];
  purpose.usedSec = 1500;
  await chrome.storage.local.set({ purpose });
  await lessonStep(purpose.id, 0);
  await lessonStep(purpose.id, 1);
  await lessonStep(purpose.id, 2, { note: "The paper lifted as soon as I blew over the top. Curving it more lifted it sooner." });
  await lessonStep(purpose.id, 3);
  ({ purpose } = await chrome.storage.local.get("purpose")); // as the steps left it
  for (const part of purpose.map?.parts || []) if (["Lift, step by step", "Shape and angle"].includes(part.title)) Object.assign(part, { status: "explained", at: Date.now() - 4 * DAY });
  await chrome.storage.local.set({ purpose });
  await challengeResult(purpose.id, { outcome: "demonstrated", answer: "The wing is tilted and curved, so it turns the air downward; pushing air down pushes the wing up. More angle turns more air, until the flow can't follow the top.", shown: ["air turned downward", "angle and shape together"] });
  // The second lesson, under way: watched, the Try next.
  await pathLessonBegin(r.path.id, p1.lessons[1].id);
  ({ purpose } = await chrome.storage.local.get("purpose"));
  purpose.videos = [{ id: VIDEO.id, title: VIDEO.title, channel: VIDEO.channel, sec: 300, at: Date.now() - 6e5 }];
  purpose.usedSec = 600;
  await chrome.storage.local.set({ purpose });
  await lessonStep(purpose.id, 0);
  // Finished when they were, not all today.
  const { history } = await chrome.storage.local.get("history");
  for (const h of history) if (h.type === "purpose") h.endedAt = h.challenge ? Date.now() - DAY : (h.startedAt || Date.now()) + 2 * 36e5;
  await chrome.storage.local.set({ history });
  return r.path.id;
}), LESSON_VIDEO);

const shots = [];
const snap = async (p, name, { full = false } = {}) => {
  const file = path.join(out, `${name}.jpg`);
  await p.screenshot({ path: file, type: "jpeg", quality: 86, fullPage: full });
  shots.push(file);
};
const ext = async (url, name, ready, prep) => {
  const p = await ctx.newPage();
  await p.goto(`chrome-extension://${id}/${url}`);
  if (ready) await p.waitForSelector(ready, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(900);
  if (prep) await prep(p);
  await snap(p, name);
  await p.close();
};

// YouTube's homepage, as Aim greets you.
const yt = await ctx.newPage();
await yt.goto("https://www.youtube.com/");
await yt.waitForSelector("#wp-home .wp-home-title", { timeout: 10000 });
await yt.waitForTimeout(1500);
await yt.evaluate(() => document.querySelectorAll(".wp-coach, .wp-toast").forEach(n => n.remove()));
await snap(yt, "home");
// This week's challenge, opened.
await yt.click("#wp-home .wp-home-weekly");
await yt.waitForSelector("#wp-home .wp-wk-card", { timeout: 6000 }).catch(() => {});
await yt.waitForTimeout(1200);
await snap(yt, "weekly");
// A lesson beside the video it's about.
await yt.goto(`https://www.youtube.com/watch?v=${LESSON_VIDEO.id}`);
await yt.waitForSelector("#wp-aimpanel", { timeout: 10000 }).catch(() => {});
await yt.waitForTimeout(1500);
await yt.evaluate(() => document.querySelectorAll(".wp-coach, .wp-toast").forEach(n => n.remove()));
await snap(yt, "lesson");
await yt.close();

await ext(`path.html?id=${encodeURIComponent(planId)}`, "plan", ".unit");
await ext("targets.html", "library", ".aim-card");
// The record, on what's been completed: the finished lesson, with its evidence, first.
await ext("record.html", "record", ".entry, .lesson", async p => { await p.click("button:text-is('Completed')").catch(() => {}); await p.waitForTimeout(400); });

// ---------- promo tiles: the homepage scene, the mark and one line ----------
const tile = async (w, h, name, big) => {
  const p = await ctx.newPage();
  await p.setViewportSize({ width: w, height: h });
  const img = (f, type = "image/jpeg") => `data:${type};base64,${fs.readFileSync(path.isAbsolute(f) ? f : path.join(root, f)).toString("base64")}`;
  const font = f => `url(${img(f, "font/woff2")}) format("woff2")`;
  await p.setContent(`<!doctype html><html><head><style>
    @font-face { font-family: D; font-weight: 700; src: ${font("fonts/InterDisplay-Bold.woff2")}; }
    @font-face { font-family: T; font-weight: 500; src: ${font("fonts/Inter-Medium.woff2")}; }
    html, body { margin: 0; width: ${w}px; height: ${h}px; overflow: hidden; }
    body { background: #141a2b url(${img("scenes/home.jpg")}) center 78% / cover; color: #f8f1e7; display: flex; align-items: center; }
    .shot { position: absolute; right: 64px; top: 50%; width: 600px; transform: translateY(-50%); border-radius: 14px; border: 1px solid rgba(255, 255, 255, .22);
      box-shadow: 0 30px 70px -20px rgba(0, 0, 0, .7); }
    body::before { content: ""; position: absolute; inset: 0; background: linear-gradient(90deg, rgba(12, 16, 30, .86) 0%, rgba(12, 16, 30, .55) ${big ? 52 : 70}%, rgba(12, 16, 30, .2) 100%); }
    .t { position: relative; padding: 0 ${big ? 96 : 30}px; }
    .b { display: flex; align-items: center; gap: ${big ? 18 : 10}px; font: 700 ${big ? 64 : 34}px/1 D, sans-serif; letter-spacing: -.02em; }
    .b img { width: ${big ? 72 : 38}px; height: ${big ? 72 : 38}px; }
    .l { font: 700 ${big ? 44 : 22}px/1.15 D, sans-serif; margin-top: ${big ? 30 : 16}px; letter-spacing: -.01em; }
    .s { font: 500 ${big ? 22 : 13}px/1.4 T, sans-serif; color: rgba(248, 241, 231, .82); margin-top: ${big ? 16 : 8}px; max-width: ${big ? 560 : 300}px; }
  </style></head><body><div class="t">
    <div class="b"><img src="${img("icons/light/128.png", "image/png")}" alt="">Aim</div>
    <div class="l">YouTube, on purpose.</div>
    <div class="s">${big ? "Say what you're here for. Learn on a plan, explain it in your own words, and take a break when you choose." : "Learn on a plan. Break when you choose."}</div>
  </div>${big ? `<img class="shot" src="${img(path.join(out, "home.jpg"))}" alt="">` : ""}</body></html>`);
  await p.waitForTimeout(400);
  const file = path.join(out, `${name}.png`);
  await p.screenshot({ path: file });
  shots.push(file);
  await p.close();
};
await tile(440, 280, "promo-small", false);
await tile(1400, 560, "promo-marquee", true);

await ctx.close();
console.log(shots.map(f => path.relative(root, f)).join("\n"));
