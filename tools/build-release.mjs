// Builds the zip to upload to the Chrome Web Store: dist/aim-<version>.zip, from the last commit.
//
//   node tools/build-release.mjs            checks the package, runs every test suite, writes the zip
//   node tools/build-release.mjs --quick    the fast suites only (store, server, Plus, website)
//   node tools/build-release.mjs --check    checks the package only; runs no tests, writes nothing
//
// The package is what's committed, minus what Chrome doesn't need: tests, the server, tools, docs,
// the websites and Markdown files. manifest.json loses its "key" (it pins Aim's ID for development;
// the store assigns its own). Before writing anything it checks that every file the manifest and the
// pages name is in the package, that config.js holds only the public anon key (never a service-role
// or other secret key), and that nothing points at a local server. The browser suites need
// Playwright and Chromium (CHROMIUM_PATH); see TESTING.md.
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { deflateRawSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import path from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
const args = new Set(process.argv.slice(2));
const git = (...a) => execFileSync("git", a, { cwd: root, maxBuffer: 64 << 20 });
const problems = [], notes = [];

// What goes in: committed files, minus these.
const LEAVE_OUT_DIRS = ["tests", "supabase", "docs", "tools", "web", "site", "daily", "real-youtube-report", "dist", "node_modules"];
const leaveOut = f => LEAVE_OUT_DIRS.includes(f.split("/")[0]) || /\.md$/i.test(f) || path.basename(f).startsWith(".");
export function packageFiles(all) { return all.filter(f => !leaveOut(f)); }

const tracked = git("ls-tree", "-r", "--name-only", "HEAD").toString().split("\n").filter(Boolean);
const files = packageFiles(tracked);
const read = f => git("show", `HEAD:${f}`);
const has = new Set(files);

// Packaged files that differ from what's committed would be left out silently: say so.
const dirty = git("status", "--porcelain").toString().split("\n").filter(Boolean).map(l => l.slice(3).replace(/^"|"$/g, ""))
  .filter(f => !leaveOut(f));
if (dirty.length) problems.push(`uncommitted changes to packaged files (the zip is made from the last commit): ${dirty.slice(0, 8).join(", ")}${dirty.length > 8 ? "…" : ""}`);

// The manifest, without its development key.
const manifest = JSON.parse(read("manifest.json"));
if (!/^\d+\.\d+\.\d+$/.test(manifest.version)) problems.push(`manifest version "${manifest.version}" isn't x.y.z`);
if ((manifest.description || "").length > 132) problems.push("the manifest description is over 132 characters");
delete manifest.key;

// Every file the manifest names is in the package.
const globMatch = (pattern) => { const re = new RegExp("^" + pattern.split("*").map(s => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&")).join("[^/]*") + "$"); return files.some(f => re.test(f)); };
const named = [
  manifest.background?.service_worker, manifest.action?.default_popup, manifest.options_page,
  ...Object.values(manifest.icons || {}), ...Object.values(manifest.action?.default_icon || {}),
  ...(manifest.content_scripts || []).flatMap(c => [...(c.js || []), ...(c.css || [])]),
  ...(manifest.web_accessible_resources || []).flatMap(w => w.resources || [])
].filter(Boolean);
for (const f of named) if (!(f.includes("*") ? globMatch(f) : has.has(f))) problems.push(`the manifest names ${f}, which isn't in the package`);

// The background worker's scripts.
const bg = read(manifest.background.service_worker).toString();
for (const m of bg.matchAll(/importScripts\(([^)]*)\)/g)) for (const [, f] of m[1].matchAll(/"([^"]+)"/g)) if (!has.has(f)) problems.push(`background.js imports ${f}, which isn't in the package`);

// Every page's own scripts, styles, images and links to other pages.
for (const page of files.filter(f => f.endsWith(".html"))) {
  const html = read(page).toString(), dir = path.posix.dirname(page);
  for (const [, url] of html.matchAll(/\b(?:src|href)="([^"#?]+)[^"]*"/g)) {
    if (/^(https?:|mailto:|data:|chrome:|javascript:)/.test(url) || url.startsWith("#")) continue;
    const f = path.posix.normalize(path.posix.join(dir, url));
    if (!has.has(f)) problems.push(`${page} uses ${url}, which isn't in the package`);
  }
}

// Secrets: config.js may hold only the public anon key. No other key-shaped string anywhere.
const config = read("config.js").toString();
for (const [jwt] of config.matchAll(/eyJ[\w-]+\.eyJ[\w-]+\.[\w-]+/g)) {
  let role = "";
  try { role = JSON.parse(Buffer.from(jwt.split(".")[1], "base64url").toString()).role; } catch {}
  if (role !== "anon") problems.push(`config.js holds a key whose role is "${role || "unknown"}": only the anon key belongs there`);
}
if (/sb_secret_/.test(config)) problems.push("config.js holds a Supabase secret key: only the publishable (anon) key belongs there");
if (/localhost|127\.0\.0\.1|0\.0\.0\.0/.test(config)) problems.push("config.js points at a local server");
const SECRET = /\b(sk_live_|sk_test_|rk_live_|whsec_|sk-ant-|sb_secret_)[\w-]{8,}/;
for (const f of files) {
  if (!/\.(js|json|html|css)$/.test(f)) continue;
  const m = read(f).toString().match(SECRET);
  if (m) problems.push(`${f} contains what looks like a secret key (${m[1]}…)`);
}
const plusOn = /supabaseUrl:\s*"https:\/\//.test(config);
if (!plusOn) notes.push("config.js has no Aim Plus server: this is a Free-only build (STORE_LISTING.md → Free-only build)");
if (/siteUrl:\s*""/.test(config)) notes.push("AIM_ABOUT.siteUrl is empty: nothing opens when Aim is removed, and Help has no website link");
if (/supportEmail:\s*""/.test(config)) notes.push("AIM_ABOUT.supportEmail is empty: Help points to the store listing's Support tab");

if (problems.length) {
  console.log("Not ready to package:\n" + problems.map(p => "  ✗ " + p).join("\n"));
  process.exit(1);
}
console.log(`Package checks passed: ${files.length} files, version ${manifest.version}${plusOn ? ", with Aim Plus" : ", Free only"}.`);
for (const n of notes) console.log("  note: " + n);
if (args.has("--check")) process.exit(0);

// The test suites.
const SUITES = [
  ["store", ["tests/store.test.js"]],
  ["server", ["--experimental-strip-types", "tests/ai.test.mjs"]],
  ["Aim Plus", ["--experimental-strip-types", "tests/plus.test.mjs"]],
  ["website", ["tests/site.test.mjs"]],
  ["parent website", ["--experimental-strip-types", "tests/web.test.mjs"]],
  ...(args.has("--quick") ? [] : [["browser", ["tests/browser.test.js"]], ["accessibility", ["tests/a11y.test.mjs"]]])
];
// The browser suites drive a real Chromium against stand-in pages, so a rare timing hiccup can fail
// one; a failed browser suite is run once more, and the result says so. Anything else fails at once.
const BROWSER_SUITES = new Set(["Aim Plus", "browser", "accessibility"]);
for (const [name, a] of SUITES) {
  process.stdout.write(`Running the ${name} tests… `);
  const run = () => spawnSync(process.execPath, a, { cwd: root, encoding: "utf8", env: process.env, maxBuffer: 64 << 20, timeout: 20 * 60e3 });
  let r = run(), retried = "";
  if (r.status !== 0 && BROWSER_SUITES.has(name)) {
    const first = ((r.stdout || "") + (r.stderr || "")).split("\n").find(l => /FAIL|TimeoutError/.test(l)) || "it failed";
    process.stdout.write(`failed once (${first.trim().slice(0, 140)}), running again… `);
    r = run(); retried = " on the second run";
  }
  const out = (r.stdout || "") + (r.stderr || "");
  if (r.status !== 0) {
    const lines = out.split("\n").filter(l => l.trim() && !/^\[agent-proxy\]|^- [\w.-]+:\d+ —|^If a host|^Use the Read/.test(l));
    console.log("failed.\n" + [...new Set([...lines.filter(l => /FAIL/.test(l)).slice(0, 15), ...lines.slice(-15)])].join("\n"));
    console.log(`\nFix the ${name} tests, then run this again. Nothing was written.`);
    process.exit(1);
  }
  const last = (r.stdout || "").trim().split("\n").filter(l => /passed|ok\b/i.test(l) && !/^\s*ok\s/.test(l)).pop() || "";
  console.log("ok" + retried + (last ? ` (${last.trim()})` : ""));
}

// The zip (stored with deflate; plain Node, so it works the same on any computer).
const CRC = new Uint32Array(256).map((_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc32 = buf => { let c = 0xffffffff; for (const b of buf) c = CRC[(c ^ b) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const [dosTime, dosDate] = (() => { const d = new Date(Number(git("log", "-1", "--format=%ct").toString().trim()) * 1000);
  return [(d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1), ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()]; })();
const locals = [], centrals = [];
let offset = 0;
for (const f of files.sort()) {
  const data = f === "manifest.json" ? Buffer.from(JSON.stringify(manifest, null, 2) + "\n") : read(f);
  const packed = deflateRawSync(data, { level: 9 }), useDeflate = packed.length < data.length, body = useDeflate ? packed : data;
  const name = Buffer.from(f), crc = crc32(data);
  const local = Buffer.alloc(30);
  local.writeUInt32LE(0x04034b50, 0); local.writeUInt16LE(20, 4); local.writeUInt16LE(0x0800, 6); local.writeUInt16LE(useDeflate ? 8 : 0, 8);
  local.writeUInt16LE(dosTime, 10); local.writeUInt16LE(dosDate, 12); local.writeUInt32LE(crc, 14);
  local.writeUInt32LE(body.length, 18); local.writeUInt32LE(data.length, 22); local.writeUInt16LE(name.length, 26);
  const central = Buffer.alloc(46);
  central.writeUInt32LE(0x02014b50, 0); central.writeUInt16LE(20, 4); central.writeUInt16LE(20, 6); central.writeUInt16LE(0x0800, 8);
  central.writeUInt16LE(useDeflate ? 8 : 0, 10); central.writeUInt16LE(dosTime, 12); central.writeUInt16LE(dosDate, 14); central.writeUInt32LE(crc, 16);
  central.writeUInt32LE(body.length, 20); central.writeUInt32LE(data.length, 24); central.writeUInt16LE(name.length, 28); central.writeUInt32LE(offset, 42);
  locals.push(local, name, body); centrals.push(central, name);
  offset += 30 + name.length + body.length;
}
const dir = Buffer.concat(centrals), end = Buffer.alloc(22);
end.writeUInt32LE(0x06054b50, 0); end.writeUInt16LE(files.length, 8); end.writeUInt16LE(files.length, 10);
end.writeUInt32LE(dir.length, 12); end.writeUInt32LE(offset, 16);
const zip = Buffer.concat([...locals, dir, end]);
mkdirSync(root + "dist", { recursive: true });
const out = `dist/aim-${manifest.version}.zip`;
writeFileSync(root + out, zip);
console.log(`\nWrote ${out}: ${files.length} files, ${(zip.length / 1048576).toFixed(1)} MB, from commit ${git("rev-parse", "--short", "HEAD").toString().trim()}.`);
console.log(`SHA-256 ${createHash("sha256").update(zip).digest("hex")}`);
console.log("Upload it at https://chrome.google.com/webstore/devconsole (STORE_LISTING.md has the rest).");
