// Stand-in YouTube pages with the parts Aim Daily looks for, and YouTube's own Trusted Types rule.
// They check Aim Daily's wiring, not YouTube's real markup.
const shell = (body, title = "YouTube", dark = false) => `<!doctype html><html lang="en"${dark ? " dark" : ""}><head><title>${title}</title><style>
body{margin:0;font:14px Roboto,Arial,sans-serif;background:${dark ? "#0f0f0f" : "#fff"};color:${dark ? "#f1f1f1" : "#0f0f0f"}}a{color:inherit;text-decoration:none}
ytd-masthead{display:flex;align-items:center;gap:24px;height:56px;padding:0 24px}ytd-masthead form{flex:1;max-width:560px;margin:auto}ytd-masthead input{width:100%;box-sizing:border-box;height:40px;border-radius:20px;border:1px solid #bbb;padding:0 18px;font-size:16px;background:inherit;color:inherit}
ytd-browse,ytd-search,ytd-watch-flexy{display:block}[hidden]{display:none!important}ytd-rich-grid-renderer{display:grid;grid-template-columns:repeat(3,1fr);gap:24px;padding:24px}ytd-rich-item-renderer,ytd-video-renderer,ytd-reel-shelf-renderer,ytd-shelf-renderer{display:block}
.t{display:block;aspect-ratio:16/9;border-radius:12px;background:#9aa}ytd-search{max-width:1000px;margin:auto;padding:12px 24px}ytd-section-list-renderer{display:block}ytd-video-renderer{display:grid;grid-template-columns:300px 1fr;gap:16px;margin:16px 0}ytd-video-renderer #video-title{font-size:18px}
ytd-watch-flexy{display:grid;grid-template-columns:1fr 400px;gap:24px;padding:24px}#movie_player{position:relative;aspect-ratio:16/9;background:#111;border-radius:12px;overflow:hidden}h1{font-size:20px}#related{display:block}</style></head><body><ytd-app>
<ytd-masthead><b>YouTube</b><form><input name="search_query" aria-label="Search"></form><div id="end"></div></ytd-masthead>
<ytd-guide-entry-renderer id="guideShorts"><a title="Shorts" href="/shorts/">Shorts</a></ytd-guide-entry-renderer><ytd-mini-guide-entry-renderer id="miniShorts"><a aria-label="Shorts" href="/shorts/">Shorts</a></ytd-mini-guide-entry-renderer>${body}</ytd-app>
<script>document.addEventListener("click",e=>{const b=e.target.closest(".ytp-button"),t=b&&b.querySelector(".ytp-autonav-toggle-button");if(t)t.setAttribute("aria-checked",String(t.getAttribute("aria-checked")!=="true"))});
window.ytNav=u=>{history.pushState({},"",u);const id=new URL(location.href).searchParams.get("v"),f=document.querySelector("ytd-watch-flexy");if(id&&f)f.setAttribute("video-id",id);dispatchEvent(new Event("yt-navigate-finish"))}</script></body></html>`;

// Two seconds of silence, so a <video> really plays and really pauses.
const wav = (() => { const n = 16000, b = Buffer.alloc(44 + n); b.write("RIFF", 0); b.writeUInt32LE(36 + n, 4); b.write("WAVEfmt ", 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(8000, 24); b.writeUInt32LE(8000, 28); b.writeUInt16LE(1, 32); b.writeUInt16LE(8, 34); b.write("data", 36); b.writeUInt32LE(n, 40); b.fill(128, 44); return "data:audio/wav;base64," + b.toString("base64"); })();

export const TITLES = { trussvideo1: "Why Triangles Make Bridges Strong", archvideo22: "How a Stone Arch Holds Itself Up", catvideo333: "Funny Cats Compilation 2026", gamevideo44: "I Beat the Hardest Level", ropevideo55: "Tension and Compression Explained" };
const feed = `<div id="primary"><ytd-rich-grid-renderer>${Object.entries(TITLES).map(([id, t]) => `<ytd-rich-item-renderer><a class="t" href="/watch?v=${id}"></a><a href="/watch?v=${id}">${t}</a></ytd-rich-item-renderer>`).join("")}<ytd-rich-item-renderer id="feedShort"><a href="/shorts/s1abcdefghi">A Short</a></ytd-rich-item-renderer></ytd-rich-grid-renderer></div>`;
const home = dark => shell(`<ytd-browse page-subtype="home">${feed}</ytd-browse>`, "YouTube", dark);
const subs = dark => shell(`<ytd-browse page-subtype="subscriptions"><div id="subsGrid">Subscriptions feed</div></ytd-browse>`, "YouTube", dark);
const results = dark => shell(`<ytd-search><div id="contents"><ytd-section-list-renderer><ytd-reel-shelf-renderer id="shelf">Shorts shelf</ytd-reel-shelf-renderer>
${Object.entries(TITLES).map(([id, t]) => `<ytd-video-renderer id="r-${id}"><a class="t" href="/watch?v=${id}"></a><div><a id="video-title" href="/watch?v=${id}">${t}</a><p>12K views</p></div></ytd-video-renderer>`).join("")}</ytd-section-list-renderer></div></ytd-search>`, "results", dark);
const watch = (id, dark) => shell(`<ytd-watch-flexy video-id="${id}"><div><div id="movie_player"><video class="html5-main-video" src="${wav}" muted loop></video><div class="ytp-ce-element">end card</div><button class="ytp-button" aria-label="Autoplay"><div class="ytp-autonav-toggle-button" aria-checked="true"></div></button></div>
<ytd-watch-metadata><h1>${TITLES[id] || "Video"}</h1></ytd-watch-metadata></div><div id="secondary"><div id="related">Recommended for you</div></div></ytd-watch-flexy><script>document.querySelector("video").play().catch(()=>{})</script>`, TITLES[id], dark);
const shorts = dark => shell(`<ytd-shorts style="display:block;position:relative;height:640px"><div id="shorts-player"><video class="html5-main-video" src="${wav}" muted loop></video></div></ytd-shorts><script>document.querySelector("video").play().catch(()=>{})</script>`, "Shorts", dark);

export async function serveYouTube(ctx, { dark = false } = {}) {
  await ctx.route(/^https:\/\/www\.youtube\.com\//, route => {
    const u = new URL(route.request().url()), p = u.pathname;
    if (p === "/oembed") { const t = TITLES[new URL(u.searchParams.get("url")).searchParams.get("v")]; return t ? route.fulfill({ contentType: "application/json", body: JSON.stringify({ title: t }) }) : route.fulfill({ status: 404, body: "" }); }
    const body = p === "/watch" ? watch(u.searchParams.get("v"), dark) : p === "/results" ? results(dark) : /^\/shorts(\/|$)/.test(p) ? shorts(dark) : p === "/feed/subscriptions" ? subs(dark) : home(dark);
    route.fulfill({ contentType: "text/html", body, headers: { "content-security-policy": "require-trusted-types-for 'script'" } });
  });
}
