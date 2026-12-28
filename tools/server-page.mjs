// Writes dist/server-page.html: a page with the whole "ai" function (supabase/functions/ai-dashboard.ts,
// from tools/bundle-ai.mjs) behind one Copy button, for pasting into Supabase's function editor from a
// phone or a computer without a terminal, and the Weekly Challenge's one-time SQL. Run it after any
// server change (after node tools/bundle-ai.mjs), then publish the page where the owner reads it.
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("..", import.meta.url));
const version = JSON.parse(readFileSync(root + "manifest.json", "utf8")).version.replace(/\.0$/, "");
const code = readFileSync(root + "supabase/functions/ai-dashboard.ts", "utf8");
const sql = readFileSync(root + "supabase/migrations/0007_weekly.sql", "utf8");
const lines = code.split("\n").length.toLocaleString("en-US"), kb = Math.round(Buffer.byteLength(code) / 1024);
// JSON inside <script>: escape "<" so nothing in the code can close the tag.
const embed = s => JSON.stringify(s).replace(/</g, "\\u003c");
const changes = process.argv.slice(2).join(" ").trim();

const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Aim Server Code</title>
<style>
/* One column: the steps, one big copy button, then the code itself. */
:root { --bg: #f3f5f2; --surface: #ffffff; --fg: #1b2420; --muted: #5d6b64; --line: #d7ddd8; --accent: #1f4d3a; --on-accent: #ffffff; --ok: #1f7a4a;
  --font: system-ui, -apple-system, "Segoe UI", sans-serif; --mono: ui-monospace, Menlo, Consolas, monospace; color-scheme: light; }
@media (prefers-color-scheme: dark) { :root { --bg: #121715; --surface: #1a211e; --fg: #e4ebe7; --muted: #9aa8a1; --line: #2c3632; --accent: #7fc3a2; --on-accent: #0f1a15; --ok: #7fd3a6; color-scheme: dark } }
body { margin: 0; background: var(--bg); color: var(--fg); font: 16px/1.5 var(--font); }
main { max-width: 760px; margin: 0 auto; padding: 28px max(16px, env(safe-area-inset-right, 0px)) 40px max(16px, env(safe-area-inset-left, 0px)); display: grid; gap: 20px; }
h1 { font-size: 26px; line-height: 1.2; margin: 0; text-wrap: balance; }
.meta { color: var(--muted); font-size: 14px; margin: 4px 0 0; font-variant-numeric: tabular-nums; }
ol { margin: 0; padding-left: 22px; display: grid; gap: 8px; }
ol b { font-weight: 600; }
.copy { appearance: none; border: 0; border-radius: 14px; background: var(--accent); color: var(--on-accent); font: 600 20px/1 var(--font); padding: 22px; width: 100%; cursor: pointer; }
.copy:focus-visible { outline: 3px solid var(--fg); outline-offset: 3px; }
.status { min-height: 1.5em; margin: -8px 0 0; color: var(--ok); font-weight: 600; text-align: center; }
.note { font-size: 14px; color: var(--muted); margin: 0; }
textarea { width: 100%; box-sizing: border-box; height: 340px; font: 12px/1.45 var(--mono); color: var(--fg); background: var(--surface); border: 1px solid var(--line); border-radius: 10px; padding: 12px; resize: vertical; white-space: pre; }
code { font-family: var(--mono); font-size: 0.92em; }
.once { display: grid; gap: 12px; padding: 16px 18px; border: 1px solid var(--line); border-radius: 14px; background: var(--surface); }
.once h2 { font-size: 18px; margin: 0; }
.copy.small { font-size: 16px; padding: 14px; }
.new { padding: 14px 18px; border-radius: 14px; border: 1px solid var(--accent); }
.new b { font-weight: 600; }
</style></head><body>
<main>
  <header>
    <h1>Aim server code</h1>
    <p class="meta">The <code>ai</code> function, Aim ${version} · ${lines} lines · ${kb} KB</p>
  </header>
${changes ? `  <p class="new"><b>What changed:</b> ${changes.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</p>\n` : ""}  <ol>
    <li>Tap <b>Copy all</b> below.</li>
    <li>In Supabase, open <b>Edge Functions</b> → your <b>ai</b> function → edit its code. Select everything there and delete it.</li>
    <li>Paste, then <b>Deploy</b>. Your keys stay in Supabase's secrets; nothing here contains them.</li>
  </ol>
  <button class="copy" id="copy" type="button">Copy all</button>
  <p class="status" id="status" role="status"></p>
  <p class="note">If copying is blocked here, tap inside the box, select all, and copy.</p>
  <textarea id="code" readonly spellcheck="false" aria-label="Server code"></textarea>
  <section class="once">
    <h2>Set up the Weekly Challenge once</h2>
    <ol>
      <li>If you haven't yet: in Supabase, open <b>SQL Editor</b>, tap <b>Copy SQL</b>, paste, and <b>Run</b>. It adds the table that holds each week's story and the <code>weekly</code> bucket for its picture. It's safe to run again.</li>
      <li>Open <b>Edge Functions</b> → <b>Secrets</b> and add <code>AIM_EDITORS</code>, set to the email you sign in to Aim with. That account (and only it) gets the Weekly Challenge editor. (<code>AIM_DAILY_EDITORS</code>, its old name, still works.)</li>
    </ol>
    <button class="copy small" id="copySql" type="button">Copy SQL</button>
    <p class="status" id="statusSql" role="status"></p>
  </section>
</main>
<script id="src" type="application/json">${embed(code)}</script>
<script id="sql" type="application/json">${embed(sql)}</script>
<script>
  const code = JSON.parse(document.getElementById("src").textContent);
  const sql = JSON.parse(document.getElementById("sql").textContent);
  const box = document.getElementById("code"), status = document.getElementById("status"), statusSql = document.getElementById("statusSql");
  box.value = code;
  document.getElementById("copy").addEventListener("click", () => {
    navigator.clipboard.writeText(code).then(
      () => { status.textContent = "Copied all ${lines} lines. Now paste in Supabase."; },
      () => { box.focus(); box.select(); status.textContent = "Selected. Use Copy from your keyboard or menu."; });
  });
  document.getElementById("copySql").addEventListener("click", () => {
    navigator.clipboard.writeText(sql).then(
      () => { statusSql.textContent = "Copied. Paste it in the SQL Editor and Run."; },
      () => { statusSql.textContent = "Couldn't copy here. It's in supabase/migrations/0007_weekly.sql."; });
  });
</script>
</body></html>
`;
mkdirSync(root + "dist", { recursive: true });
writeFileSync(root + "dist/server-page.html", page);
console.log(`Wrote dist/server-page.html: Aim ${version}, ${lines} lines, ${kb} KB.`);
