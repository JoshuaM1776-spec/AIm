// Builds the website's copy of the app (site/play/) and the download (site/download/aim-daily.zip) from
// extension/, which is the only place to edit them. No dependencies.
//   node daily/tools/build.mjs                              the website and the extension keep separate valleys
//   node daily/tools/build.mjs --site https://example.com   ...and share one: the extension runs bridge.js on
//                                                           that website's play page (and nowhere else new)
//   node daily/tools/build.mjs --check                      says whether site/ is up to date, and changes nothing
import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { fileURLToPath } from "node:url";

const daily = fileURLToPath(new URL("..", import.meta.url)), ext = path.join(daily, "extension"), site = path.join(daily, "site");
const args = process.argv.slice(2), check = args.includes("--check"), i = args.indexOf("--site");
const url = i >= 0 ? new URL(args[i + 1]) : null;
if (url && url.protocol !== "https:" && url.hostname !== "localhost") { console.error("--site needs an https:// address."); process.exit(1); }

const walk = d => fs.readdirSync(d, { withFileTypes: true }).sort((a, b) => (a.name < b.name ? -1 : 1)).flatMap(e => (e.name.startsWith(".") ? [] : e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
const rel = f => path.relative(ext, f).split(path.sep).join("/");
const files = walk(ext).map(f => [rel(f), fs.readFileSync(f)]);

// The website plays the same app: its page, its style, the shared core, the fonts and the icon.
const forPlay = f => ["app.html", "app.css", "app.js", "icons/48.png"].includes(f) || f.startsWith("core/") || f.startsWith("fonts/");
const out = new Map(files.filter(([f]) => forPlay(f)).map(([f, d]) => ["play/" + (f === "app.html" ? "index.html" : f), d]));

const built = files.filter(([f]) => url || f !== "bridge.js").map(([f, d]) => {
  if (f !== "manifest.json" || !url) return [f, d];
  const m = JSON.parse(d), at = url.pathname.replace(/[^/]*$/, "");
  // Match patterns have no ports: http://localhost/* covers every one.
  m.content_scripts.push({ matches: [`${url.protocol}//${url.hostname}${at}play/*`], js: ["bridge.js"], run_at: "document_start" });
  return [f, Buffer.from(JSON.stringify(m, null, 2) + "\n")];
});

// A plain zip, with fixed dates so the same files always make the same download.
function zip(list) {
  const parts = [], dir = []; let at = 0;
  for (const [name, data] of list) {
    const n = Buffer.from("aim-daily/" + name), z = zlib.deflateRawSync(data, { level: 9 }), h = Buffer.alloc(30), c = Buffer.alloc(46), crc = zlib.crc32(data);
    h.writeUInt32LE(0x04034b50, 0); h.writeUInt16LE(20, 4); h.writeUInt16LE(8, 8); h.writeUInt16LE(0x5c21, 12); h.writeUInt32LE(crc, 14); h.writeUInt32LE(z.length, 18); h.writeUInt32LE(data.length, 22); h.writeUInt16LE(n.length, 26);
    c.writeUInt32LE(0x02014b50, 0); c.writeUInt16LE(20, 4); c.writeUInt16LE(20, 6); c.writeUInt16LE(8, 10); c.writeUInt16LE(0x5c21, 14); c.writeUInt32LE(crc, 16); c.writeUInt32LE(z.length, 20); c.writeUInt32LE(data.length, 24); c.writeUInt16LE(n.length, 28); c.writeUInt32LE(at, 42);
    parts.push(h, n, z); dir.push(c, n); at += 30 + n.length + z.length;
  }
  const d = Buffer.concat(dir), e = Buffer.alloc(22);
  e.writeUInt32LE(0x06054b50, 0); e.writeUInt16LE(list.length, 8); e.writeUInt16LE(list.length, 10); e.writeUInt32LE(d.length, 12); e.writeUInt32LE(at, 16);
  return Buffer.concat([...parts, d, e]);
}
out.set("download/aim-daily.zip", zip(built));
out.set("site-config.js", Buffer.from(`// Written by tools/build.mjs. linked: the extension in download/ was built for this website's address\n// (--site), so the two share one valley by themselves.\nself.AIM_SITE = { linked: ${!!url} };\n`));

const stale = [...out].filter(([f, d]) => { const p = path.join(site, f); return !fs.existsSync(p) || !fs.readFileSync(p).equals(d); }).map(([f]) => f);
const extra = fs.existsSync(path.join(site, "play")) ? walk(path.join(site, "play")).map(f => path.relative(site, f).split(path.sep).join("/")).filter(f => !out.has(f)) : [];
if (check) {
  if (stale.length || extra.length) { console.error("Out of date: " + [...stale, ...extra].join(", ") + "\nRun node daily/tools/build.mjs"); process.exit(1); }
  console.log("site/ is up to date.");
} else {
  for (const f of extra) fs.rmSync(path.join(site, f));
  for (const [f, d] of out) { fs.mkdirSync(path.dirname(path.join(site, f)), { recursive: true }); fs.writeFileSync(path.join(site, f), d); }
  console.log(`site/ built: ${out.size} files, download ${Math.round(out.get("download/aim-daily.zip").length / 1024)} KB${url ? `, sharing one valley with ${url.origin}${url.pathname}` : ""}.`);
}
