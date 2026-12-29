// Aim Daily: the valley, drawn from its state. AimValley.draw(world, { season, night }) returns an SVG
// element; every decision you've made is in it somewhere. It's painted like a watercolor: washes that fade
// into mist, edges that wobble, snow left as bare paper. All of that is shapes, not SVG filters, which are
// far too slow to zoom. No image files, no HTML strings (YouTube doesn't
// allow them), so the same picture works in the app, the popup, the website and on YouTube's homepage.
// AimValley.look(svg, slot) moves the camera to the place a day is about; look(svg) shows all of it.
self.AimValley = (() => {
  const NS = "http://www.w3.org/2000/svg", W = 1200, H = 900;
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElementNS(NS, tag);
    for (const [k, v] of Object.entries(attrs)) if (v != null) n.setAttribute(k, v);
    n.append(...kids.flat(9).filter(Boolean));
    return n;
  };
  const g = (...kids) => el("g", {}, kids);
  const at = (x, y, s, ...kids) => el("g", { transform: `translate(${x} ${y}) scale(${s})` }, kids);
  const path = (d, fill, more) => el("path", { d, fill: fill || "none", ...more });
  const line = (d, stroke, width = 2, more) => path(d, "none", { stroke, "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round", ...more });
  const dot = (x, y, r, fill, more) => el("circle", { cx: x, cy: y, r, fill, ...more });
  const oval = (x, y, rx, ry, fill, more) => el("ellipse", { cx: x, cy: y, rx, ry, fill, ...more });
  // Something that moves a little, forever: which way, how slowly, and how far into it to begin.
  const alive = (how, secs, from, kids, vars = {}) => { const n = el("g", { class: "aimv-a aimv-" + how }, kids); n.style.animationDuration = secs + "s"; n.style.animationDelay = -from + "s"; for (const k in vars) n.style.setProperty("--" + k, vars[k]); return n; };
  const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  // A little irregularity that's the same every time.
  const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  const hash = (x, y, k = 0) => { const v = Math.sin(x * 12.9898 + y * 78.233 + k * 37.719) * 43758.5453; return (v - Math.floor(v)) * 2 - 1; };
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => "#" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");

  // ---------------- paint ----------------
  // Where pigment pooled and where it didn't, and the tooth of the paper: small tiles, each made once.
  const tiles = {};
  function tile(kind) {
    if (tiles[kind]) return tiles[kind];
    const n = 192, cv = document.createElement("canvas"), x = cv.getContext("2d"); cv.width = cv.height = n;
    const img = x.createImageData(n, n), lattice = (i, j, f, k) => hash((i % f + f) % f, (j % f + f) % f, k + f), ease = t => t * t * (3 - 2 * t);
    const noise = (u, v, f, k) => { const a = u * f, b = v * f, i = Math.floor(a), j = Math.floor(b), s = ease(a - i), t = ease(b - j); return (lattice(i, j, f, k) * (1 - s) + lattice(i + 1, j, f, k) * s) * (1 - t) + (lattice(i, j + 1, f, k) * (1 - s) + lattice(i + 1, j + 1, f, k) * s) * t; };
    for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const u = i / n, v = j / n, o = (j * n + i) * 4; let w;
      if (kind === "grain") w = hash(i, j, 2) * .5 + noise(u, v, 64, 4) * .5;
      else { w = noise(u, v, 3, 1) * .55 + noise(u, v, 7, 2) * .3 + noise(u, v, 17, 3) * .2 + noise(u, v, 48, 5) * .18; const bloom = Math.abs(noise(u, v, 4, 8)); if (bloom < .035) w += .2 * (1 - bloom / .035); }
      const dark = w > 0; const night = kind === "night"; img.data.set(dark ? (night ? [8, 14, 38] : [44, 52, 48]) : night ? [150, 170, 222] : [255, 253, 246], o); img.data[o + 3] = Math.min(255, Math.abs(w) * (kind === "grain" ? (dark ? 15 : 34) : night ? (dark ? 100 : 34) : dark ? 58 : 175));
    }
    x.putImageData(img, 0, 0);
    return tiles[kind] = cv.toDataURL();
  }
  let ID = "", count = 0; // the drawing being made: its tiles and gradients are named after it
  const n1 = v => v.toFixed(1);
  // Straight-edged things, as a brush does them: corners a touch off, sides that bow a little.
  function hand(pts) {
    const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]), size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)), a = Math.min(2.2, size * .022);
    const q = pts.map(([x, y]) => [x + hash(x, y) * a, y + hash(y, x, 3) * a]);
    return `M${q[0].map(n1)}` + q.map((p, i) => { const r = q[(i + 1) % q.length], k = hash(p[0] + r[0], p[1] + r[1], 5) * .035 * (p[0] > r[0] || (p[0] === r[0] && p[1] > r[1]) ? -1 : 1); return `Q${n1((p[0] + r[0]) / 2 - (r[1] - p[1]) * k)},${n1((p[1] + r[1]) / 2 + (r[0] - p[0]) * k)} ${r.map(n1)}`; }).join("") + "Z";
  }
  // Paint dries darker at the edge of a stroke, and unevenly inside it.
  const edge = (fill, w = .7, o = .5) => fill?.[0] === "#" ? { stroke: mix(fill, "#2b2c28", .42), "stroke-width": w, "stroke-opacity": o, "stroke-linejoin": "round" } : {};
  const painted = (d, fill, big, more) => big ? el("g", more || {}, path(d, fill, edge(fill)), path(d, `url(#${ID}p)`)) : path(d, fill, more);
  const poly = (points, fill, more) => { const pts = points.split(" ").map(q => q.split(",").map(Number)), xs = pts.map(q => q[0]); return painted(hand(pts), fill, Math.max(...xs) - Math.min(...xs) > 14 && fill?.[0] === "#", more); };
  const rect = (x, y, w, h, fill, more) => more?.rx || Math.max(w, h) < 7 || fill?.[0] !== "#" ? el("rect", { x, y, width: w, height: h, fill, ...more }) : painted(hand([[x, y], [x + w, y], [x + w, y + h], [x, y + h]]), fill, w > 14, more);
  // A loose round dab.
  const soft = pts => { const m = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], e = m(pts.at(-1), pts[0]); return `M${e.map(n1)}` + pts.map((p, i) => `Q${p.map(n1)} ${m(p, pts[(i + 1) % pts.length]).map(n1)}`).join("") + "Z"; };
  const blob = (x, y, r, fill, more = {}, k = 0, squash = 1) => path(soft(times(9, i => { const a = i / 9 * 6.283, q = r * (.94 + .3 * hash(i, r, k)); return [x + Math.cos(a) * q, y + Math.sin(a) * q * squash]; })), fill, more);
  // A color that runs out as it goes down (stops: [offset, color, opacity]).
  const runs = (stops, more) => { const id = `${ID}w${count++}`; return [`url(#${id})`, el("linearGradient", { id, x1: 0, y1: 0, x2: 0, y2: 1, ...more }, stops.map(([o, k, a]) => el("stop", { offset: o, "stop-color": k, "stop-opacity": a })))]; };
  // The outline of a big wash, redrawn with an unsteady hand.
  const outlines = new Map();
  function rough(d, amp) {
    const key = d + amp; if (outlines.has(key)) return outlines.get(key);
    const p = path(d), len = p.getTotalLength(), n = Math.max(14, Math.round(len / 13)), pts = times(n, i => {
      const t = i / n * len, a = p.getPointAtLength(t), b = p.getPointAtLength(Math.min(len, t + 1)), m = Math.hypot(b.x - a.x, b.y - a.y) || 1;
      if (a.x <= 1 || a.x >= W - 1 || a.y >= H - 1) return [a.x, a.y];
      const k = (hash(i, n) * .5 + Math.sin(i * .9 + n) * .3 + Math.sin(i * .31) * .4) * amp; return [a.x - (b.y - a.y) / m * k, a.y + (b.x - a.x) / m * k]; });
    const out = soft(pts); outlines.set(key, out); return out;
  }
  const wash = (d, stops, { amp = 3, line: w = 1.1, more = {} } = {}) => { const o = rough(d, amp), [fill, def] = typeof stops === "string" ? [stops] : runs(stops), first = typeof stops === "string" ? stops : stops[0][1]; return el("g", more, def, path(o, fill, { ...edge(first, w, .4) }), path(o, `url(#${ID}p)`)); };

  // Firs: a thin trunk and ragged boughs, wider toward the ground. A few of each, drawn once.
  function fir(k, tiers) {
    let dark = "", light = "";
    for (let i = 0; i < tiers; i++) {
      const t = (i + .5) / tiers, y = -45 + t * 41, th = 40 / tiers;
      for (const dir of [-1, 1]) {
        const r = j => rnd(k * 97 + i * 13 + (dir + 1) * 5 + j), w = (1.6 + t * 12.5) * (.62 + .6 * r(0)), drop = w * (.1 + .16 * r(1)), X = v => n1(dir * v), y0 = y + (r(2) - .5) * th;
        const under = times(5, j => { const u = 1 - (j + 1) / 5.5; return `${X(w * (u + .05))},${n1(y0 + drop * u + th * (.25 + .75 * r(j + 3)))} ${X(w * u * .96)},${n1(y0 + drop * u + th * .22)}`; }).join(" ");
        dark += `M0,${n1(y0 - th * .6)} Q${X(w * .5)},${n1(y0 - th * .28)} ${X(w)},${n1(y0 + drop)} L${under} L0,${n1(y0 + th * .7)}Z`;
        if (r(9) > .35) light += `M${X(w * .25)},${n1(y0 - th * .4)} Q${X(w * .6)},${n1(y0 - th * .2)} ${X(w)},${n1(y0 + drop)} Q${X(w * .6)},${n1(y0 + th * .12)} ${X(w * .25)},${n1(y0 - th * .4)}Z`;
      }
    }
    return [dark, light];
  }
  const FIRS = times(6, k => fir(k, 8)), TALL = times(3, k => fir(k + 20, 17));

  // Each season's colors, by day and by night. Light comes from the right.
  const C = {
    spring: { sky: ["#e3ebea", "#fcfaf3"], paper: "#fcfaf3", far: "#9a928a", farS: "#6f7787", warm: "#cdbfa8", mid: "#b7c0a0", ridge: "#8d9f84", hill: "#bcc692", hillS: "#9bab7f", ground: "#c9d09f", groundS: "#a9b783", conifer: "#46604d", coniferS: "#2a3d33", tip: "#8b9458", leaf: "#b3c077", leafS: "#8fa062", blossom: "#eec9c6", water: "#8db3c0", waterL: "#dbe9e8", path: "#e6dabd", stone: "#cbc5b7", stoneS: "#98948a", soil: "#a3866a", crop: "#aebf77", grain: "#c0cb88", sun: "#f8e9bd", roofs: ["#b0705a", "#94604f", "#7d8690"] },
    summer: { sky: ["#d3e4ea", "#fdf8e8"], paper: "#fdf9ed", far: "#9b948d", farS: "#6b7b91", warm: "#d6c39b", mid: "#a3b088", ridge: "#7a9072", hill: "#aab56f", hillS: "#879a60", ground: "#bcc07c", groundS: "#9ba864", conifer: "#38553f", coniferS: "#20342a", tip: "#7f8c46", leaf: "#8fa654", leafS: "#6b8745", blossom: "#c25a48", water: "#6fa3b8", waterL: "#d0e4e8", path: "#eadbb2", stone: "#d2cab7", stoneS: "#a09a8b", soil: "#a88866", crop: "#8ba256", grain: "#e0c06a", sun: "#f9e2a0", roofs: ["#b36a50", "#8f5847", "#76818c"] },
    autumn: { sky: ["#dfe3e2", "#fcf1dd"], paper: "#fcf5e8", far: "#988c89", farS: "#737388", warm: "#d8b98d", mid: "#b9ab81", ridge: "#8d8d69", hill: "#cfb375", hillS: "#b0945f", ground: "#d8bf85", groundS: "#bda068", conifer: "#46584a", coniferS: "#2b3a32", tip: "#8f8447", leaf: "#cf8347", leafS: "#aa5c36", blossom: "#a84a38", water: "#7a9dab", waterL: "#d8e2df", path: "#e9d6ae", stone: "#cdc3b2", stoneS: "#9d9588", soil: "#94745a", crop: "#b99a57", grain: "#d9b25f", sun: "#f7dba0", roofs: ["#a4604a", "#855242", "#73777f"] },
    winter: { sky: ["#d6dfe8", "#fbf6f2"], paper: "#fbf9f6", far: "#959aa4", farS: "#65738c", warm: "#c9c6c6", mid: "#bccad4", ridge: "#cdd8df", hill: "#ecf0f1", hillS: "#d0dae1", ground: "#f5f6f4", groundS: "#dde4e8", conifer: "#4c625f", coniferS: "#2e413f", tip: "#e9eff0", leaf: "#94857b", leafS: "#786b63", blossom: "#94857b", water: "#93b4c6", waterL: "#e3eef2", path: "#ddd9d0", stone: "#cbccce", stoneS: "#979ba1", soil: "#c4c8c8", crop: "#e2e8e9", grain: "#e6e9e6", sun: "#f8ead0", roofs: ["#a4604a", "#855242", "#73777f"] }
  };
  // Night is the same painting in indigo: every color pulled toward it.
  const dusk = p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, k === "sky" ? ["#121d3b", "#53628a"] : k === "sun" ? "#f4efda" : k === "paper" ? "#4d5c86" : k === "roofs" ? ["#3b3a5a", "#46405f", "#35415f"] : mix(v, "#14214a", .6)]));

  // Where each decision lives: x, y, and how wide the camera looks at it.
  const PLACES = {
    bridge: [628, 716, 420], water: [1040, 520, 420], well: [872, 800, 380], fields: [285, 765, 600], garden: [770, 838, 380], clock: [838, 700, 380], river: [610, 780, 560],
    mill: [712, 632, 380], bees: [1070, 800, 440], forest: [215, 440, 560], cool: [1010, 612, 380], shade: [470, 655, 400], meadow: [360, 585, 520], music: [1100, 600, 420],
    stores: [120, 640, 400], granary: [232, 652, 380], larder: [1000, 742, 380], timber: [90, 545, 440], strip: [285, 862, 420], slope: [930, 560, 440], beacon: [790, 372, 460],
    warm: [900, 690, 460], school: [790, 690, 380], ice: [430, 508, 560], snow: [1080, 400, 520], lights: [880, 690, 560], book: [905, 690, 380], road: [660, 470, 640],
    hoist: [668, 706, 420], survey: [640, 600, 860], kiln: [800, 640, 440], signal: [800, 392, 400], hall: [872, 718, 340], chest: [800, 724, 360]
  };
  // Where the mess is, when something's broken.
  const MESS = { bridge: [590, 742, 1.1], water: [1010, 560, 1], well: [890, 822, 1], fields: [300, 770, 1.3], garden: [782, 880, 1], clock: [846, 746, .9], river: [708, 790, 1.2], hoist: [712, 774, 1.1], survey: [852, 748, .9], kiln: [822, 664, .9], signal: [812, 432, .9], granary: [246, 690, 1.1], hall: [868, 756, .8], chest: [756, 768, .8] };

  const HOUSES = [ // x, y, scale; back rows first
    [905, 622, 0.95], [962, 630, 0.95], [1018, 640, 0.95], [952, 686, 1.05], [1014, 698, 1.1], [1076, 704, 1.1], [832, 756, 1.15], [935, 760, 1.2], [1012, 770, 1.25], [790, 806, 1.2], [950, 836, 1.35]
  ];

  // The valley's small movements. They're slow, so one clock moves them all, 20 times a second, which is far less work
  // than every frame. It rests while the camera slides, when the picture's out of sight, and for anyone who'd rather
  // things kept still.
  function live(svg) {
    let last = performance.now(), seen = true, met = false;
    const eye = new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; }); eye.observe(svg);
    const beat = setInterval(() => {
      const now = performance.now(), gone = Math.min(100, now - last); last = now;
      if (!svg.isConnected) { if (met || now - born > 5000) { clearInterval(beat); eye.disconnect(); } return; }
      met = true;
      if (seen && !document.hidden && !svg.style.transform) for (const a of svg.getAnimations({ subtree: true })) a.currentTime += gone;
    }, 50), born = last;
  }
  const MOTION = `.aimv-a,.aimv-wheel,.aimv-cloud,.aimv-shimmer,.aimv-fall{animation:0s ease-in-out infinite;transform-box:fill-box}.aim-valley *{animation-play-state:paused!important}
.aimv-wheel{animation:aimv-t 14s linear infinite;transform-origin:center}@keyframes aimv-t{to{transform:rotate(-360deg)}}
.aimv-cloud{animation:aimv-c 90s ease-in-out infinite alternate}@keyframes aimv-c{to{transform:translateX(60px)}}
.aimv-shimmer{animation:aimv-s 4s ease-in-out infinite alternate}@keyframes aimv-s{to{transform:translate(5px,3px)}}
.aimv-fall{animation:aimv-f 16s linear infinite}@keyframes aimv-f{to{transform:translateY(900px)}}
.aimv-walk{animation-name:aimv-w}@keyframes aimv-w{0%,14%{transform:none}46%,60%{transform:translate(var(--x),var(--y))}92%,to{transform:none}}
.aimv-cross{animation-name:aimv-x;animation-timing-function:linear}@keyframes aimv-x{0%,8%,92%,to{transform:none}19%,81%{transform:translate(-34px,calc(var(--rise)*.75))}30%,70%{transform:translate(-69px,var(--rise))}41%,59%{transform:translate(-104px,calc(var(--rise)*.75))}50%{transform:translate(-138px,0)}}
.aimv-chat{animation-name:aimv-h}@keyframes aimv-h{0%,40%,70%,to{transform:none}50%{transform:translateX(1.4px)}85%{transform:translateX(-1px)}}
.aimv-sway{animation-name:aimv-y;transform-origin:50% 100%}@keyframes aimv-y{0%,to{transform:rotate(-.9deg)}50%{transform:rotate(1.3deg)}}
.aimv-smoke{animation-name:aimv-m;transform-origin:50% 100%}@keyframes aimv-m{0%,to{transform:skewX(-5deg);opacity:.6}50%{transform:translateY(-3px) skewX(7deg) scaleY(1.12);opacity:1}}
.aimv-graze{animation-name:aimv-g}@keyframes aimv-g{0%,30%,85%,to{transform:none}40%,75%{transform:translate(1px,4px)}}
.aimv-swim{animation-name:aimv-d}@keyframes aimv-d{0%,to{transform:none}50%{transform:translate(9px,2px)}}
.aimv-glide{animation-name:aimv-b}@keyframes aimv-b{0%,to{transform:none}30%{transform:translate(70px,-16px)}65%{transform:translate(120px,10px)}}
.aimv-flag{animation-name:aimv-l;transform-origin:0 50%}@keyframes aimv-l{0%,to{transform:skewY(-3deg)}50%{transform:skewY(5deg) scaleX(.93)}}
.aimv-bee{animation-name:aimv-e}@keyframes aimv-e{0%,to{transform:none}25%{transform:translate(9px,-6px)}50%{transform:translate(2px,-11px)}75%{transform:translate(-8px,-3px)}}
.still *{animation:none!important}@media(prefers-reduced-motion:reduce){.aim-valley *{animation:none!important}}`;

  function draw(world, { season = "spring", night = false, crowd = true, still = false } = {}) {
    const c = night ? dusk(C[season]) : C[season], b = world.built || {}, hurt = world.broken || {}, winter = season === "winter";
    const ink = night ? "#0a1330" : "#34403d", wood = night ? "#4a3f4d" : "#80634d", woodL = night ? "#6b5a5f" : "#ae8a69", white = night ? "#8f9cc0" : "#fdfaf2", red = night ? "#7d3550" : "#ad5644", glow = "#fbd074", snowC = night ? "#8292ba" : "#fffefb";
    const id = ID = "v" + Math.random().toString(36).slice(2, 8), items = []; count = 0;
    const put = (y, ...n) => items.push([y, n]);

    // ---------------- things ----------------
    const conifer = (x, y, s, tone = c.conifer, tall) => { const k = Math.abs(Math.round(x * 7 + y)), [dark, light] = tall ? TALL[k % 3] : FIRS[k % 6]; return at(x, y, s, poly("-.5,-45 .5,-45 1.4,2 -1.4,2", mix(wood, c.coniferS, .5)), path(dark, tone), path(light, mix(tone, c.tip, winter ? .85 : .62), { opacity: winter ? .95 : .8 })); };
    const tree = (x, y, s, fruit) => { const k = Math.round(x + y); return at(x, y, s, oval(3, 1, 15, 3.5, ink, { opacity: .13 }), line("M0,0 Q-1,-9 .5,-18 M.2,-13 L-7,-24 M.2,-12 L7,-23", mix(wood, ink, .25), 2.4), alive("sway", 5 + rnd(k) * 3, rnd(k + 1) * 8, [
      winter ? line("M0,-16 L0,-34 M0,-22 L-9,-32 M0,-20 L9,-31 M-5,-27 L-6,-36 M5,-26 L6,-35 M-7,-30 L-12,-32 M7,-29 L12,-30", mix(wood, ink, .2), 1.4) : g(blob(-7, -22, 9.5, c.leafS, { opacity: .85 }, k), blob(8, -21, 9, c.leafS, { opacity: .75 }, k + 1), blob(0, -29, 12, c.leaf, { opacity: .92, ...edge(c.leafS, .7, .55) }, k + 2), blob(5, -32, 6, mix(c.leaf, c.paper, .4), { opacity: .7 }, k + 3), blob(-4, -19, 5, mix(c.leafS, ink, .3), { opacity: .35 }, k + 4), times(7, i => blob(-15 + rnd(i + k) * 31, -38 + rnd(i + k + 9) * 24, 1.6 + rnd(i) * 1.4, i % 2 ? c.leaf : c.leafS, { opacity: .8 }, i))),
      !winter && fruit && times(8, i => blob(-11 + rnd(i) * 22, -37 + rnd(i + 9) * 20, season === "spring" ? 2.7 : 1.9, c.blossom, { opacity: .9 }, i))])); };
    const person = (x, y, s = 1, coat = 0) => at(x, y, s, oval(1, .5, 4, 1.2, ink, { opacity: .15 }), path("M-3,0 L-2.6,-8 Q0,-11 2.6,-8 L3,0 Z", night ? "#5a628c" : ["#b5523f", "#4f7791", "#cf9f4c", "#5b6876", "#7f5f7c", "#55785f"][coat % 6]), dot(0, -11.5, 2.3, night ? "#b49a98" : ["#e8b996", "#9c6644", "#f0cba8", "#6f4630"][coat % 4]));
    const sheep = (x, y, s = 1) => at(x, y, s, oval(0, -5, 6, 4, white), alive("graze", 9 + rnd(x) * 6, rnd(y) * 15, dot(6, -6.5, 2.2, ink)), line("M-3,-2 V0 M3,-2 V0", ink, 1.2));
    const smoke = (x, y, i) => (season === "autumn" || winter || i % 4 === 1) && alive("smoke", 6 + rnd(i) * 3, rnd(i + 5) * 9, path(`M${x},${y} q-5,-9 1,-17 q6,-8 0,-18`, "none", { stroke: white, "stroke-width": 5, "stroke-linecap": "round", opacity: .55 }));
    // How many homes have light: the valley's power, with last night's lamps still remembered.
    const lit = i => i < Math.round(HOUSES.length * Math.min(1, world.power / 9));
    const windowAt = (x, y, on, w = 5, h = 6) => g(on && night && dot(x + w / 2, y + h / 2, 11, glow, { opacity: .22 }), rect(x, y, w, h, on ? glow : night ? "#1a2447" : "#66757a"));
    const house = (x, y, s, i, { tall = 0, wall, roof, bell, bright } = {}) => {
      const f = wall || [white, night ? "#7f86ad" : "#efe2c8", night ? "#8c7f9f" : "#ead0b8"][i % 3], r = roof || c.roofs[i % 3], h = 20 + tall;
      const rt = winter ? snowC : r;
      return at(x, y, s, poly(`-22,1 34,1 44,5 -14,5`, ink, { opacity: .12 }), poly(`-22,0 -22,${-h} 8,${-h} 8,0`, mix(f, "#46536a", bright ? .07 : .22)), poly(`8,0 8,${-h} 19,${-h - 13} 30,${-h} 30,0`, f),
        poly(`-25,${-h + 1} -14,${-h - 14} 19.5,${-h - 14} 8,${-h + 1}`, rt), poly(`19,${-h - 15} 33,${-h + 2} 30,${-h + 3} 19,${-h - 10} 8,${-h + 3} 6,${-h + 1}`, mix(rt, "#3f4a5c", .18)),
        rect(-14, -h - 20, 6, 11, c.stoneS), smoke(-11, -h - 22, i), rect(16, -11, 6, 11, wood), windowAt(-16, -h + 7, lit(i)), windowAt(-5, -h + 7, lit(i)), tall && windowAt(16.5, -h + 3, lit(i)), bell && at(-3, -h - 14, 1, rect(-6, -14, 12, 14, white), rect(-3.5, -11, 7, 8, ink), poly("-8,-14 0,-24 8,-14", rt), dot(0, -6, 3, night ? "#a98b4a" : "#e0a53a")));
    };

    // ---------------- far away: sky, mountains, the pass ----------------
    const mist = (x, y, rx, ry, o = 1) => oval(x, y, rx, ry, `url(#${id}m)`, { opacity: o * (night ? .5 : 1) });
    // A mountain: warm grey running down into mist, blue in its shadows, snow where the paper was left bare.
    const peak = (x, y, w, k, blue = 0, base = 452) => {
      // Each side comes down in uneven steps: a steep face, then a shoulder.
      const side = dir => { const steps = times(22, i => .25 + rnd(k * 71 + i * 2 + dir) ** 1.6 * 2.2), all = steps.reduce((q, r) => q + r, 0); let down = 0; return steps.map((q, i) => { down += q; const t = (i + 1) / 22; return [x + dir * w * (t * .8 + t * t * .2) + hash(i, k, 1) * w * .012, y + (base - y) * (down / all * .72 + t * .28)]; }); };
      const L = side(-1), Rt = side(1), tone = mix(c.far, c.farS, blue), h = base - y, sky = "M" + [...L].reverse().concat([[x - w * .012, y + 2], [x + w * .02, y]], Rt).map(p => p.map(n1).join(",")).join(" L"), d = sky + "Z", clip = `${ID}k${count++}`;
      const [body, def] = runs([[0, mix(tone, ink, .06)], [.22, mix(tone, c.warm, .18)], [.5, mix(c.warm, tone, .3 + blue * .35)], [.76, mix(c.warm, c.paper, .62)], [.96, c.paper]]), [shade, def2] = runs([[0, c.farS, .5], [.5, c.farS, .24], [1, c.farS, 0]]), [rim, def3] = runs([[0, mix(tone, ink, .5), .7], [.6, tone, 0]]), [glaze, def4] = runs([[0, mix(c.warm, c.soil, .35), .4], [1, c.warm, 0]]);
      // Glazes laid over one another: cool in the lee of each spur, warm where the sun gets to it.
      const spur = (u, wd, deep, paint, o = 1) => { const top = [x + u * w, y + h * Math.abs(u) * .8]; return path(soft([top, ...times(8, i => { const t = (i + 1) / 8; return [top[0] + wd * (.1 + .3 * t) + hash(i, k, u * 9) * wd * .22, top[1] + h * deep * t]; }), ...times(8, i => { const t = 1 - i / 8; return [top[0] - wd * t + hash(i, k, u * 9 + 2) * wd * .25, top[1] + h * deep * t]; })]), paint, { opacity: o }); };
      const spurs = times(9, i => spur(-.62 + i * .155 + hash(i, k, 7) * .05, w * (.09 + rnd(i + k * 3) * .13), .3 + rnd(i * 3 + k) * .42, i % 3 === 1 ? glaze : shade, .55 + rnd(i + k) * .45));
      const snow = times(winter ? 34 : season === "summer" ? 15 : 24, i => { const dir = rnd(i + k * 5) > .3 ? 1 : -1, t = .05 + rnd(k * 31 + i) * .46, u = t * (.05 + .82 * rnd(k * 17 + i + 40)), len = h * (.018 + rnd(k + i * 3) ** 2 * (winter ? .12 : .085)), px = x + dir * u * w, py = y + h * (t * .94 + .03), lean = dir * w / h * (.45 + rnd(i + 5) * .3), m = Math.hypot(lean, 1);
        return path("M" + times(11, j => { const a = j / 11 * 6.283, q = 1 + hash(i, j, k) * .6, along = Math.cos(a) * len * q, across = Math.sin(a) * len * .3 * q; return `${n1(px + (along * lean + across) / m)},${n1(py + (along - across * lean) / m)}`; }).join(" L") + "Z", night ? "#a9b6d6" : c.paper, { opacity: .9 }); });
      const ribs = times(9, i => { const u = (i - 4) * .13, y0 = y + h * (Math.abs(u) + .08 + rnd(i) * .1); return line(`M${n1(x + u * w)},${n1(y0)} q${n1(w * .02)},${n1(h * .05)} ${n1(w * (.02 + u * .22))},${n1(h * (.1 + rnd(i + k) * .12))}`, mix(tone, ink, .45), .9 + rnd(i), { opacity: .22 }); });
      return g(def, def2, def3, def4, el("clipPath", { id: clip }, path(d)), path(d, body), el("g", { "clip-path": `url(#${clip})` }, spurs, path(d, `url(#${id}p)`), ribs, snow), path(sky, "none", { stroke: rim, "stroke-width": 1.4, "stroke-linejoin": "round" }));
    };
    const cloud = (x, y, s) => at(x, y, s, [[-34, 0, 46, 12], [8, -8, 58, 17], [44, 2, 44, 11]].map(([a, q, rx, ry]) => oval(a, q, rx, ry, `url(#${id}c)`)));
    // A far line of trees, fading down into mist.
    const treeline = (x0, x1, y, tall, tone, k, o = 1) => { let d = `M${x0},${y(x0) + 74}`, x = x0, i = k * 40; while (x < x1) { const w = 5 + rnd(i) * 9, h = tall * (.35 + rnd(i + 1) * .65) * (rnd(i + 2) > .8 ? 1.35 : 1), b = y(x); d += ` L${n1(x)},${n1(b)} L${n1(x + w * .3)},${n1(b - h * .45)} L${n1(x + w * .22)},${n1(b - h * .5)} L${n1(x + w * .42)},${n1(b - h * .8)} L${n1(x + w * .5)},${n1(b - h)} L${n1(x + w * .6)},${n1(b - h * .75)} L${n1(x + w * .78)},${n1(b - h * .48)} L${n1(x + w * .7)},${n1(b - h * .42)}`; x += w * .82; i += 3; }
      const [fill, def] = runs([[0, tone], [.42, mix(tone, c.paper, .3)], [1, c.paper, 0]]); return el("g", { opacity: o }, def, path(d + ` L${x1},${y(x1) + 74}Z`, fill), path(d + ` L${x1},${y(x1) + 74}Z`, `url(#${id}p)`, { opacity: .7 })); };
    const bird = (x, y, s) => at(x, y, s, path("M-11,-4 Q-5,-6 0,1 Q5,-7 12,-5 Q5,-3.5 .6,4 Q-4,-2.5 -11,-4 Z", ink, { opacity: .8 }));
    const back = g(
      rect(0, 0, W, H, `url(#${id}s)`), rect(0, 0, W, 430, `url(#${id}p)`, { opacity: night ? .8 : .16 }),
      night && times(60, i => dot(rnd(i) * W, rnd(i + 60) * 260, .7 + rnd(i + 7) * 1.2, "#fdf8ea", { opacity: .35 + rnd(i + 3) * .6 })),
      dot(900, 116, 190, `url(#${id}h)`), night ? path("M900,72 A44,44 0 1 1 862,138 A38,38 0 1 0 900,72 Z", c.sun, { opacity: .95 }) : g(dot(900, 116, 40, c.sun, { opacity: .55 }), blob(899, 117, 37, c.sun, { opacity: .75 }, 8)),
      el("g", { class: "aimv-cloud" }, cloud(230, 110, 1.6), cloud(640, 84, 1.2), cloud(1090, 190, 1.3)),
      peak(40, 250, 300, 1, .7), peak(560, 226, 330, 12, .8), peak(1190, 210, 340, 3, .65), mist(600, 396, 520, 60, .85),
      peak(1010, 226, 300, 16, .35), peak(770, 168, 330, 5, .28), peak(286, 122, 390, 14, .04), mist(330, 428, 460, 62), mist(900, 424, 480, 56, .95),
      treeline(330, 640, x => 424 + Math.sin(x / 47) * 7 - (x - 330) * .03, 34, mix(c.mid, c.paper, .35), 3, .85), treeline(680, 1200, x => 418 + Math.sin(x / 60) * 9 - Math.max(0, x - 900) * .1, 38, mix(c.mid, c.paper, .25), 4, .9),
      wash("M0,402 Q120,366 260,388 T520,432 L625,410 L740,430 Q900,392 1040,404 T1200,380 V560 H0 Z", [[0, c.mid], [.45, mix(c.mid, c.paper, .45)], [1, mix(c.mid, c.paper, .2)]], { amp: 4, line: .6 }),
      !night && [[452, 176, .9], [492, 204, .7], [420, 214, .5]].map((q, i) => alive("glide", 46 + i * 9, i * 13, bird(...q)))
    );

    // The road over the pass, once it's open.
    const roadW = { wide: 15, gate: 10, path: 4, high: 12, low: 14, ours: 10 }[b.road];
    const road = roadW ? g(line("M622,399 Q650,412 626,424 T640,446 T690,470 Q760,500 800,560 T880,660", mix(c.path, "#554433", .25), roadW + 3), line("M622,399 Q650,412 626,424 T640,446 T690,470 Q760,500 800,560 T880,660", c.path, roadW, { "stroke-dasharray": b.road === "path" ? "7 7" : null }),
      b.road === "low" && line("M690,470 Q646,520 556,560 T520,650 T500,712", c.path, 13), b.road === "high" && g(line("M690,470 Q770,452 800,440 T930,452 T1010,520 T1000,600", mix(c.path, "#554433", .25), 11), line("M690,470 Q770,452 800,440 T930,452 T1010,520 T1000,600", c.path, 8)),
      (b.road === "gate" || b.road === "ours") && at(700, 478, 1, line("M-14,4 V-16 M16,8 V-12", wood, 4), line("M-14,-10 L16,-5", red, 4)), (b.road === "wide" || b.road === "low" || b.road === "high") && at(b.road === "high" ? 880 : b.road === "low" ? 590 : 772, b.road === "high" ? 446 : b.road === "low" ? 548 : 520, 520, .9, rect(-13, -15, 17, 13, red), rect(4, -11, 9, 9, white), dot(-7, -1, 3.4, ink), dot(8, -1, 3.4, ink))) : null;

    // The forested ridge on the left, and what was done about fire and timber.
    const ridge = g(treeline(0, 400, x => 414 - 24 * Math.sin(Math.min(x, 260) / 260 * 2.4) + Math.max(0, x - 230) * .36, 40, mix(c.ridge, c.paper, .15), 6), wash("M0,430 Q110,372 230,398 Q330,418 420,478 L420,560 H0 Z", [[0, c.ridge], [1, mix(c.ridge, c.paper, .35)]]));
    const woods = times(58, i => { const t = rnd(i), x = 8 + t * 372, y = 420 + rnd(i + 80) * 88 + Math.max(0, x - 235) * .3 - (x < 235 ? 8 : 0); return [x, y, .66 + (y - 400) / 210]; }).sort((p, q) => p[1] - q[1])
      .filter(([x, y]) => !(b.forest === "break" && Math.abs(x - 205 - (y - 440) * .45) < 25)).map(([x, y, s], i) => { const far = Math.max(0, Math.min(1, (500 - y) / 90)), tone = mix(mix(c.conifer, c.coniferS, .35), mix(c.conifer, c.paper, .5), far); return g(conifer(x, y, s, b.forest === "burn" && y < 470 ? mix(tone, c.leaf, .45) : tone), i % 13 === 7 && mist(x, y + 6, 120, 20, .5)); });
    const forest = g(ridge, b.forest === "break" && poly("176,396 214,398 262,520 208,524", winter ? c.groundS : c.path), woods,
      b.forest === "burn" && times(9, i => dot(40 + i * 34, 455 + rnd(i) * 40, 4, c.leaf)));

    // The steep white slope on the right, and what holds the snow.
    const steep = g(wash("M590,560 Q760,436 930,415 Q1040,330 1200,300 V620 H700 Z", [[0, c.hillS], [.4, mix(c.hillS, c.paper, .3)], [1, mix(c.hillS, c.paper, .1)]], { amp: 4 }), wash("M930,415 Q1040,330 1200,300 V480 Q1050,470 930,415 Z", [[0, winter ? snowC : c.hill], [1, mix(winter ? snowC : c.hill, c.paper, .6)]], { more: { opacity: winter ? .95 : .7 } }),
      b.snow === "fences" && times(4, i => line(`M${1012 + i * 34},${392 - i * 14} l34,-13 M${1018 + i * 34},${396 - i * 14} v-13 M${1030 + i * 34},${391 - i * 14} v-13 M${1042 + i * 34},${386 - i * 14} v-13`, wood, 3)),
      b.snow === "shed" && g(poly("1000,470 1120,452 1126,464 1006,484", woodL), poly("1006,484 1126,464 1126,474 1006,494", wood), times(5, i => line(`M${1012 + i * 27},${492 - i * 4.4} v10`, wood, 3))),
      b.snow === "closed" && g(path("M1010,455 Q1060,420 1110,440 Q1150,455 1160,480 Q1080,500 1010,455 Z", snowC, { opacity: .95 }), line("M996,474 V458 M1022,482 V466", wood, 3), line("M996,462 Q1009,470 1022,470", red, 2.5)));

    // The lake, with ice on it in winter.
    const lake = g(wash("M234,510 Q250,480 430,478 Q610,480 626,510 Q610,542 430,543 Q250,542 234,510 Z", winter ? [[0, c.waterL], [1, mix(c.water, c.paper, .35)]] : [[0, mix(c.water, c.paper, .72)], [.5, mix(c.water, c.paper, .15)], [1, c.water]], { amp: 2.4 }), mist(430, 482, 210, 17, .75), el("g", { class: "aimv-shimmer", opacity: .7 }, line("M320,502 h60 M400,494 h44 M470,512 h76 M360,520 h40", c.paper, 2.4)),
      b.ice === "flags" && times(8, i => { const x = 300 + i * 34, y = 520 - i * 3.2 + (i > 4 ? 8 : 0); return g(line(`M${x},${y} v-15`, wood, 2), poly(`${x},${y - 15} ${x + 9},${y - 12} ${x},${y - 8}`, red)); }),
      b.ice === "shore" && g(line("M250,498 Q330,470 440,472 T616,500", c.path, 4, { "stroke-dasharray": "6 6" }), times(4, i => g(line(`M${288 + i * 88},${484 - (i % 3) * 5} v-13`, wood, 2.5), dot(288 + i * 88, 469 - (i % 3) * 5, 3.5, glow), night && dot(288 + i * 88, 469 - (i % 3) * 5, 11, glow, { opacity: .25 })))),
      b.ice === "sled" && at(500, 510, 1, poly("-16,0 18,0 22,-5 -16,-5", wood), oval(0, -8, 12, 4, red), line("M22,-5 Q60,-2 92,-8", ink, 1.5)),
      b.music === "lake" && at(372, 508, 1, rect(-20, -4, 40, 6, woodL), person(-8, -4, .95, 1), person(6, -4, .95, 3), line("M16,-4 v-16", wood, 2), dot(16, -22, 4, glow), dot(16, -22, 13, glow, { opacity: .3 })));

    // ---------------- the valley floor ----------------
    const floor = g(wash("M0,540 Q180,506 430,536 T760,520 Q960,470 1200,470 V900 H0 Z", [[0, mix(c.ground, c.paper, .5)], [.3, c.ground], [1, mix(c.ground, c.groundS, .4)]], { line: .7 }), wash("M640,700 Q770,566 930,560 T1200,520 V900 H640 Z", [[0, mix(c.hill, c.paper, .3)], [.5, c.hill], [1, mix(c.hill, c.hillS, .5)]], { line: .6 }), wash("M0,650 Q240,606 430,660 T610,690 Q600,770 566,830 L540,900 H0 Z", [[0, c.groundS, .3], [1, c.groundS, .75]], { line: 0 }),
      times(26, i => { const x = rnd(i + 200) * W, y = 560 + rnd(i + 230) * 330; return blob(x, y, 16 + rnd(i) * 30, i % 3 ? c.groundS : c.paper, { opacity: i % 3 ? .2 : .26 }, i, .3); }), !winter && times(70, i => { const x = rnd(i + 300) * W, y = 550 + rnd(i + 340) * 345; return line(`M${n1(x)},${n1(y)} l-2,-6 m4,6 l1,-7 m2,7 l3,-5`, i % 2 ? c.hillS : c.leafS, 1.1, { opacity: .6 }); }));
    const wide = b.river === "channel" ? 9 : 0;
    const river = wash(`M600,520 Q668,560 ${632 - wide},610 Q${590 - wide},660 ${598 - wide},716 Q${606 - wide},770 ${566 - wide},830 L${540 - wide},900 L${690 + wide},900 Q${694 + wide},840 ${676 + wide},780 Q${654 + wide},720 ${672 + wide},660 Q${700 + wide},590 622,520 Z`, [[0, mix(c.water, c.paper, .4)], [.4, c.water], [1, mix(c.water, c.farS, .22)]], { amp: 2.6, line: 1.4 });
    const flow = el("g", { class: "aimv-shimmer" }, [[640, 556, 10, 40, 5], [628, 636, -13, 60, 6], [646, 690, 5, 46, 3], [622, 738, -8, 62, 6], [654, 786, 6, 70, 5], [598, 826, -16, 66, 6], [630, 846, -3, 44, 3]].map(([x, y, dx, dy, w]) => path(`M${x},${y} q${dx * .9 + w},${dy * .4} ${dx},${dy} q${dx * .1 - w * .4},${-dy * .5} ${-dx},${-dy} Z`, c.paper, { opacity: .7 })));
    // Paths join the houses, the square, the bridge and the fields.
    const lanes = g(line("M690,718 Q760,722 838,726 T1060,732 M905,640 Q890,690 880,726 T868,860 M568,718 Q500,712 440,690 T140,664", mix(c.path, c.soil, .35), 10.5, { opacity: .45 }), line("M690,718 Q760,722 838,726 T1060,732 M905,640 Q890,690 880,726 T868,860 M568,718 Q500,712 440,690 T140,664", c.path, 8.5));

    // The spring, on the slope.
    const spring = g(line("M1062,508 Q1046,526 1030,540 T990,600", c.water, 4), at(1064, 506, 1, oval(0, 0, 10, 5, c.stoneS), oval(0, -1, 6, 3, c.waterL)));
    const water = { tank: () => at(1032, 536, 1.05, oval(4, 2, 30, 6, ink, { opacity: .14 }), path("M-26,0 V-20 A26,8 0 0 1 26,-20 V0 A26,8 0 0 1 -26,0 Z", c.stone), path("M-26,0 V-20 A26,8 0 0 1 -6,-28 V7 A26,8 0 0 1 -26,0 Z", c.stoneS), path("M-29,-20 Q0,-42 29,-20 A29,9 0 0 1 -29,-20 Z", winter ? snowC : red)),
      pond: () => at(1026, 538, 1, oval(0, 0, 44, 13, c.soil), oval(0, -1.5, 40, 10.5, winter ? c.waterL : c.water), line("M-18,-2 h16 M6,2 h14", c.waterL, 2), alive("swim", 17, 0, [oval(-8, -5, 5, 2.6, white), dot(-3, -8, 2, white)]), alive("swim", 23, 9, [oval(14, -3, 4, 2.2, white), dot(18, -6, 1.8, white)])),
      taps: () => g(line("M1052,516 Q1010,560 990,600 T880,716", c.stoneS, 4), [[990, 604], [958, 662], [886, 716]].map(([x, y]) => at(x, y, 1, line("M0,0 V-14 H8 V-9", ink, 3), oval(8, 1, 5, 2, c.waterL)))) }[b.water]?.();

    const slope = { drains: () => times(3, i => line(`M${880 + i * 14},${566 + i * 15} q46,-14 104,${-4 + i}`, c.stone, 5, { "stroke-dasharray": "2 7" })),
      terraces: () => times(3, i => g(path(`M${872 + i * 6},${560 + i * 17} q60,-22 132,-6 v8 q-70,-14 -132,6 Z`, c.stoneS), times(5, k => tree(888 + i * 6 + k * 25, 556 + i * 17 - 5 * Math.sin(k), .42)))),
      moved: () => g(path("M880,588 Q900,552 950,558 Q1000,566 1022,594 Q950,612 880,588 Z", c.soil, { opacity: .8 }), times(6, i => dot(900 + i * 20, 584 + rnd(i) * 10, 4 + rnd(i + 2) * 3, c.stoneS))) }[b.slope]?.();

    const cool = { cellar: () => at(1062, 628, 1.1, path("M-26,2 Q-22,-28 2,-28 Q26,-28 28,2 Z", c.hillS), path("M-11,2 V-10 A11,11 0 0 1 11,-10 V2 Z", c.stone), path("M-7,2 V-9 A7,7 0 0 1 7,-9 V2 Z", wood)),
      pots: () => [[892, 632], [1046, 646], [924, 700], [1000, 780]].map(([x, y]) => at(x, y, 1.15, path("M-6,-9 Q-9,0 -4,3 H4 Q9,0 6,-9 Z", night ? "#7a4a52" : "#c9703f"), oval(0, -9, 6.5, 2.6, white))),
      cheese: () => at(1064, 640, 1.1, rect(-22, -30, 44, 3, wood), rect(-22, -18, 44, 3, wood), rect(-22, -6, 44, 3, wood), rect(-22, -30, 3, 32, wood), rect(19, -30, 3, 32, wood), times(9, i => rect(-17 + (i % 3) * 12, -24 + Math.floor(i / 3) * 12, 10, 6, night ? "#a58d5b" : "#dfb95c", { rx: 2 }))) }[b.cool]?.();

    // ---------------- the left bank: fields, meadow, barn ----------------
    const crops = { rotation: ["grain", "leaf", "crop", "blossomy"], wheat: ["grain", "grain", "grain", "grain"], fallow: ["grain", "rest", "rest", "grain"] }[b.fields] || ["bare", "bare", "bare", "bare"];
    const plots = [["150,700 312,692 306,758 118,770", 700, 762], ["326,692 470,694 484,756 320,758", 694, 756], ["112,784 304,772 296,846 62,862", 784, 852], ["318,772 488,770 506,842 312,846", 772, 844]];
    const color = k => winter ? c.crop : k === "grain" ? c.grain : k === "leaf" ? c.leafS : k === "crop" ? c.crop : k === "rest" ? mix(c.groundS, c.hillS, .4) : k === "blossomy" ? mix(c.leaf, night ? "#5a4a80" : "#c77fb0", .4) : c.soil;
    const fields = g(plots.map(([p, , ], i) => { const [a, b2, d, e] = p.split(" ").map(q => q.split(",").map(Number)), k = crops[i], t = color(k);
      return g(poly(p, t), k !== "rest" && times(7, j => { const u = (j + .7) / 7.4; return line(`M${a[0] + (b2[0] - a[0]) * u},${a[1] + (b2[1] - a[1]) * u} L${e[0] + (d[0] - e[0]) * u},${e[1] + (d[1] - e[1]) * u}`, mix(t, k === "bare" ? "#3b2a20" : "#3f4a5c", winter ? .1 : .2), 3); })); }));
    if (b.fields === "fallow") for (let i = 0; i < 5; i++) put(735 + i, sheep(350 + i * 24, 720 + rnd(i) * 26, 1));
    put(841, { rules: () => null }[b.meadow]?.());

    const worn = b.meadow === "open";
    const high = g(wash("M196,592 Q206,548 330,544 T494,570 Q520,604 430,624 T250,622 Q190,614 196,592 Z", worn ? mix(c.ground, c.soil, .28) : mix(c.hill, c.groundS, .3), { line: .5, more: { opacity: .75 } }), worn && !winter && oval(340, 590, 74, 17, mix(c.soil, c.ground, .3)),
      b.meadow === "fences" && line("M300,552 L286,630 M392,548 L396,630 M206,590 L470,588", wood, 3, { "stroke-dasharray": "1 0" }), b.meadow === "fences" && times(13, i => line(`M${210 + i * 21},${594 - rnd(i)} v-10`, wood, 2.5)),
      times(worn ? 15 : b.meadow === "rules" ? 9 : 7, i => sheep(222 + rnd(i + 20) * 226, 566 + rnd(i + 40) * 46, .85)),
      b.meadow === "rules" && at(470, 612, 1, line("M-9,0 V-24 M9,0 V-24", wood, 3), rect(-14, -30, 28, 15, white), line("M-9,-25 h17 M-9,-20 h12", ink, 1.8)));

    // The barn, and what's kept there.
    put(668, at(112, 668, 1.5, oval(6, 2, 44, 6, ink, { opacity: .12 }), rect(-38, -26, 52, 26, mix(red, "#3f4a5c", .25)), poly("14,0 14,-26 27,-40 40,-26 40,0", red), poly("-42,-25 -29,-41 27.5,-41 14,-25", winter ? snowC : night ? "#38355c" : "#7b6256"), rect(20, -16, 14, 16, wood), line("M20,-16 L34,0 M34,-16 L20,0", white, 1.5), rect(24, -30, 6, 6, night ? glow : ink)));
    put(690, { ration: () => at(60, 686, 1.3, line("M-9,0 V-24 M9,0 V-24", wood, 3), rect(-13, -30, 26, 18, ink), line("M-8,-26 v9 M-4,-26 v9 M0,-26 v9 M4,-26 v9 M-10,-18 L6,-26", white, 1.6)),
      flock: () => times(3, i => sheep(40 + i * 20, 688 + (i % 2) * 6, 1.1)),
      pool: () => times(7, i => at(36 + (i % 4) * 17 + Math.floor(i / 4) * 8, 692 - Math.floor(i / 4) * 12, 1, path("M-7,0 Q-9,-10 -4,-13 H4 Q9,-10 7,0 Z", night ? "#7a7391" : "#e2cda0"), line("M-4,-13 h8", wood, 2))) }[b.stores]?.());
    put(672, { staddle: () => at(232, 672, 1.35, [-20, 0, 20].map(x => g(poly(`${x - 3},0 ${x + 3},0 ${x + 2},-8 ${x - 2},-8`, c.stoneS), oval(x, -9, 6.5, 2.6, c.stone))), rect(-26, -34, 52, 23, woodL), times(6, i => line(`M${-22 + i * 9},-33 v21`, wood, 1.4)), poly("-31,-33 -20,-50 20,-50 31,-33", winter ? snowC : night ? "#38355c" : "#a8873f"), rect(-5, -28, 10, 14, wood)),
      jars: () => times(8, i => at(196 + (i % 5) * 18 + Math.floor(i / 5) * 9, 666 + Math.floor(i / 5) * 12, 1.15, path("M-5,-17 Q-10,-8 -5,0 H5 Q10,-8 5,-17 Z", night ? "#7a4a52" : "#c9703f"), oval(0, -17, 5.5, 2.2, night ? "#a58d5b" : "#f3dd9b"))),
      cats: () => [[196, 674, "#e0913a"], [226, 668, "#4b4b55"], [252, 677, "#f3efe4"]].map(([x, y, f]) => at(x, y, 1.25, path("M-5,0 Q-7,-9 0,-10 L1,-15 L3.5,-12.5 H6 L8,-15 L8.5,-9 Q8,-5 5,-5 L5,0 Z", night ? mix(f, "#14224a", .5) : f), line("M-5,-1 Q-12,-3 -10,-10", night ? mix(f, "#14224a", .5) : f, 2.4))) }[b.granary]?.());
    put(680, { rest: () => g(tree(470, 676, 1.3), at(486, 678, 1, rect(-22, -4, 14, 4, red, { rx: 2 }), dot(-24, -3, 2.4, "#c99a78"), rect(4, -4, 14, 4, night ? "#5a628c" : "#2f6f9f", { rx: 2 }), dot(2, -3, 2.4, "#8a5a3e"))),
      shade: () => at(478, 676, 1.2, line("M-20,0 V-24 M20,0 V-24", wood, 3), path("M-27,-22 Q0,-36 27,-22 Q20,-19 13.5,-22 T0,-22 T-13.5,-22 T-27,-22 Z", white), path("M-7,0 V-9 H7 V0 Z", wood), oval(0, -9, 7, 2.4, c.waterL)),
      push: () => [[452, 670], [482, 676], [510, 668]].map(([x, y]) => at(x, y, 1.1, path("M-13,0 Q-14,-20 0,-25 Q14,-20 13,0 Z", winter ? snowC : night ? "#8b7f63" : "#d9b765"), line("M-7,-2 Q-6,-14 0,-22 M6,-2 Q5,-14 0,-22", night ? "#5f5852" : "#b98f34", 1.5))) }[b.shade]?.());
    put(872, { orchard: () => times(6, i => tree(110 + i * 62, 884 - i * 3.5, .95, true)), wall: () => g(path("M40,884 L500,858 V868 L40,896 Z", c.stone), times(24, i => line(`M${48 + i * 19},${884 - i * 1.05} v9`, c.stoneS, 1.6))),
      council: () => g(poly("50,876 500,854 508,874 40,896", c.soil), times(16, i => dot(64 + i * 27, 884 - i * 1.4, 5.5, winter ? snowC : c.leafS)), at(270, 868, 1, line("M0,0 V-22", wood, 3), rect(-14, -29, 28, 11, white))) }[b.strip]?.());
    put(641, blob(18, 654, 40, c.hillS, { opacity: .5 }, 2, .22), blob(70, 643, 32, c.hillS, { opacity: .5 }, 4, .22), conifer(14, 652, 5.2, mix(c.conifer, c.coniferS, .45), true), conifer(66, 640, 3.7, mix(c.conifer, c.coniferS, .2), true));
    put(642, { old: () => [[70, 562, 1.5]].map(([x, y, s]) => at(x, y, s, poly("-12,0 -9,-11 10,-11 13,0", wood), oval(.5, -11, 9.6, 3.6, woodL), oval(.5, -11, 6, 2.2, "none", { stroke: wood, "stroke-width": 1 }), oval(.5, -11, 2.6, 1, "none", { stroke: wood, "stroke-width": 1 }))),
      thin: () => g(conifer(40, 566, 1.25), conifer(94, 570, 1.35), conifer(150, 562, 1.2), at(118, 574, 1.1, times(6, i => dot((i % 3) * 9 + (i > 2 ? 4.5 : 0), i > 2 ? -9 : -2, 4.6, woodL, { stroke: wood, "stroke-width": 1.4 })))),
      coppice: () => times(6, i => at(36 + i * 27, 566 + (i % 2) * 9, 1.15, poly("-6,0 -5,-6 5,-6 6,0", wood), line("M-3,-6 L-8,-26 M0,-6 V-30 M3,-6 L8,-25", winter ? wood : c.leafS, 2.4), !winter && [[-8, -27], [0, -31], [8, -26]].map(([x, y]) => dot(x, y, 4, c.leaf)))) }[b.timber]?.());

    // ---------------- the river: what was done about the flood, the mill, the bridge ----------------
    const banks = { levee: g(path("M700,640 Q678,700 692,770 Q704,830 704,900 L728,900 Q728,830 714,768 Q700,704 720,642 Z", c.soil), line("M711,646 Q690,704 704,768 Q716,830 716,898", winter ? snowC : c.hillS, 6)),
      meadow: g(path("M556,760 Q510,752 500,800 Q500,850 520,880 L556,884 Q580,830 590,790 Z", c.waterL, { opacity: winter ? 1 : .85 }), !winter && times(9, i => line(`M${514 + rnd(i) * 56},${790 + rnd(i + 5) * 80} q-2,-9 -5,-13 m5,13 q1,-9 4,-14`, c.leafS, 2.4))),
      channel: g(line("M594,650 Q574,716 584,770 Q584,820 556,876", c.soil, 7), line("M690,660 Q676,720 692,776 Q706,830 704,890", c.soil, 7)) }[b.river];
    const spin = (r, n, paddle) => el("g", { class: "aimv-wheel" }, dot(0, 0, r, "none", { stroke: wood, "stroke-width": 3.4 }), dot(0, 0, r * .7, "none", { stroke: wood, "stroke-width": 2 }), times(n, i => el("g", { transform: `rotate(${i * 360 / n})` }, line(`M0,0 V${-r}`, wood, 2), rect(-paddle / 2, -r - 4, paddle, 6, woodL))));
    put(668, at(735, 662, 1.2, oval(6, 2, 34, 5, ink, { opacity: .12 }), rect(-20, -32, 28, 32, mix(c.stone, "#3f4a5c", .15)), poly("8,0 8,-32 19,-45 30,-32 30,0", c.stone), poly("-24,-31 -12,-46 19.5,-46 8,-31", winter ? snowC : night ? "#38355c" : "#7d8690"), rect(15, -13, 8, 13, wood), windowAt(-13, -24, !!b.mill, 6, 7), windowAt(-2, -24, !!b.mill, 6, 7)),
      { overshot: () => g(line("M716,598 L700,602", c.waterL, 4), rect(684, 600, 40, 5, wood), at(690, 636, 1.15, spin(24, 12, 9)), line("M686,606 Q668,620 668,660", c.waterL, 3)), undershot: () => at(694, 652, 1, spin(16, 8, 7)),
        turbine: () => g(line("M716,590 Q700,610 702,646", c.stoneS, 8), at(702, 656, 1, rect(-11, -9, 22, 13, ink, { rx: 3 }), dot(0, -3, 4.5, red)), line("M698,664 q-8,6 -18,6", c.waterL, 5)) }[b.mill]?.());
    const lame = (slot, n) => (n && hurt[slot] ? el("g", { transform: "rotate(7 575 718)" }, n) : n);
    put(728, lame("bridge", { truss: () => at(633, 718, 1, rect(-62, -2, 124, 8, wood), line("M-60,-2 L-40,-30 H40 L60,-2 M-40,-30 L-20,-2 L0,-30 L20,-2 L40,-30", woodL, 5), line("M-62,-2 H62", mix(woodL, "#ffffff", .15), 3), rect(-66, -2, 9, 16, c.stoneS), rect(57, -2, 9, 16, c.stoneS), winter && line("M-39,-33 H39", snowC, 3)),
      arch: () => at(633, 718, 1, path("M-72,4 Q0,-46 72,4 L72,16 H58 Q44,-16 0,-16 Q-44,-16 -58,16 H-72 Z", c.stone), path("M-58,16 Q-44,-16 0,-16 Q44,-16 58,16", "none", { stroke: c.stoneS, "stroke-width": 5, "stroke-dasharray": "9 3" }), line("M-72,1 Q0,-49 72,1", winter ? snowC : mix(c.stone, "#ffffff", .5), 4)),
      rope: () => at(633, 716, 1, line("M-58,8 V-18 M58,8 V-18", wood, 5), line("M-58,-16 Q0,6 58,-16 M-58,0 Q0,20 58,0", night ? "#8b82a0" : "#d9bf8c", 2.6), times(11, i => { const x = -50 + i * 10, y = 10 - (x * x) / 336; return line(`M${x},${y + 1} v-15`, night ? "#8b82a0" : "#d9bf8c", 1.2); }), times(12, i => { const x = -55 + i * 10, y = 10 - (x * x) / 336; return rect(x - 3, y, 6, 3, woodL); })) }[b.bridge]?.()) || g(line("M566,724 V706 M578,728 V712 M690,722 V704 M680,728 V714", wood, 5)));

    // ---------------- the village ----------------
    const moved = b.slope === "moved";
    HOUSES.forEach(([x, y, s], i) => { if (moved && i < 3) [x, y, s] = [[1078, 762, 1.15], [1092, 830, 1.2], [1030, 838, 1.25]][i]; put(y, house(x, y, s, i, b.kiln === "wash" ? { wall: night ? "#a4aed0" : "#fffdf8", bright: true } : {})); });
    put(702, house(795, 700, 1.25, 0, { tall: 4, wall: night ? "#8c7f9f" : "#f0dcb0", roof: night ? "#38355c" : "#5f7f82", bell: b.clock === "bell" })); // the school
    put(724, house(888, 716, 1.35, 1, { tall: 8, wall: white, roof: night ? "#46345c" : "#a65a47" })); // the hall
    put(727, { sundial: () => at(840, 734, 1.3, oval(0, 0, 13, 5, c.stoneS), oval(0, -2.5, 13, 5, c.stone), poly("0,-2 0,-14 9,-2", ink)), noon: () => at(838, 738, 1.2, line("M-16,6 L14,-4", red, 3), line("M14,-4 V-24", wood, 3.4)), bell: () => null }[b.clock]?.());
    put(792, at(872, 800, 1.15, oval(0, 0, 12, 5, c.stoneS), path("M-12,0 V-8 A12,5 0 0 1 12,-8 V0 A12,5 0 0 1 -12,0 Z", c.stone), oval(0, -8, 9, 3.6, ink), b.well !== "newwell" && line("M-11,-8 V-26 M11,-8 V-26", wood, 2.6), b.well !== "newwell" && poly("-16,-24 0,-36 16,-24", winter ? snowC : wood),
      b.well === "closed" && g(rect(-10, -11, 20, 4, woodL), line("M-8,-20 L8,-9 M8,-20 L-8,-9", red, 3)), b.well === "chlorine" && at(18, 0, 1, rect(-5, -13, 10, 13, white, { rx: 2 }), rect(-5, -9, 10, 4, night ? "#5a78a8" : "#5f93a6"))));
    if (b.well === "newwell") put(676, at(1110, 668, 1.15, path("M-12,0 V-8 A12,5 0 0 1 12,-8 V0 A12,5 0 0 1 -12,0 Z", c.stone), oval(0, -8, 9, 3.6, c.waterL), line("M-11,-8 V-28 M11,-8 V-28 M-11,-19 H11", wood, 2.6), poly("-16,-26 0,-38 16,-26", winter ? snowC : red)));
    put(852, { frames: () => times(6, i => at(738 + (i % 3) * 34, 846 + Math.floor(i / 3) * 24, 1.1, poly("-13,0 -10,-11 16,-11 13,0", wood), poly("-10,-3 -8,-11 14,-11 11,-3", mix(c.waterL, "#ffffff", .3)), times(3, k => dot(-4 + k * 6, -6, 2.6, c.leafS)))),
      beds: () => times(4, i => g(line(`M724,${838 + i * 14} h92`, c.soil, 9), !winter && times(9, k => dot(730 + k * 10, 836 + i * 14, 3.4, c.leaf)))),
      homes: () => [[760, 834], [806, 826], [846, 772], [926, 782], [1000, 794], [938, 856]].map(([x, y]) => at(x, y, 1, rect(-9, -4, 18, 5, wood), !winter && times(3, k => dot(-5 + k * 5, -7, 3.6, c.leaf)))) }[b.garden]?.());
    put(790, { crocks: () => times(5, i => at(1052 + i * 13, 748 + (i % 2) * 6, 1.1, path("M-5,-12 Q-7,-4 -5,0 H5 Q7,-4 5,-12 Z", night ? "#5a628c" : "#6f8fa3"), oval(0, -12, 5.6, 2.2, white))),
      clamp: () => at(1078, 754, 1.1, path("M-34,2 Q-28,-20 0,-20 Q28,-20 34,2 Z", winter ? snowC : c.soil), line("M-18,-11 l3,9 M-4,-15 v12 M12,-13 l-3,10", night ? "#8b7f63" : "#d9b765", 2)),
      dried: () => g(line("M960,748 Q985,760 1012,746 M1040,756 Q1062,768 1084,752", wood, 1.6), times(5, i => oval(966 + i * 10, 754 + Math.sin(i / 1.3) * 4, 3, 5, c.leaf)), times(4, i => oval(1048 + i * 10, 763 - i, 3, 5, c.leaf))) }[b.larder]?.());
    // The orchard.
    for (const [i, [x, y]] of [[1108, 792], [1160, 800], [1062, 868], [1118, 860], [1174, 872], [1010, 884]].entries()) put(y, tree(x, y, 1.25, true), i === 0 && null);
    put(886, { hives: () => times(5, i => at(1052 + i * 24, 890 - (i % 2) * 6, 1.1, rect(-7, -14, 14, 14, [white, night ? "#a58d5b" : "#dfb95c", night ? "#5a78a8" : "#7fb6cf"][i % 3]), line("M-7,-7 h14", ink, 1), rect(-9, -17, 18, 3.4, winter ? snowC : wood), rect(-3, -3, 6, 1.8, ink))).concat(winter || night ? [] : times(6, i => alive("bee", 3 + rnd(i) * 3, rnd(i + 3) * 6, dot(1050 + i * 21, 868 + rnd(i + 8) * 12, 1.3, ink)))),
      flowers: () => !winter && times(46, i => dot(1000 + rnd(i) * 196, 838 + rnd(i + 50) * 56, 2.2 + rnd(i + 9) * 1.2, night ? "#8c7fb5" : ["#3f6fc4", "#dfb95c", "#d8432f", "#ffffff"][i % 4])),
      brushes: () => at(1088, 868, 1.4, line("M-9,2 L-2,-38 M9,2 L2,-38 M-7,-8 h14 M-5.4,-18 h10.8 M-4,-28 h8", woodL, 2.6), person(0, -24, .95, 2)) }[b.bees]?.());
    put(612, { bowl: () => at(1142, 612, .95, times(4, i => path(`M${-42 - i * 8},${-i * 9} A${42 + i * 8},${17 + i * 4} 0 0 1 ${42 + i * 8},${-i * 9}`, "none", { stroke: i % 2 ? c.stoneS : c.stone, "stroke-width": 6 })).reverse(), oval(0, 4, 26, 8, c.path)),
      hall: () => times(7, i => g(line(`M${850 + i * 13},${682 + 4 * Math.sin(i)} v3`, ink, 1), dot(850 + i * 13, 688 + 4 * Math.sin(i), 3, [glow, red, night ? "#5a78a8" : "#5f93a6"][i % 3]))), lake: () => null }[b.music]?.());

    // Winter's decisions, mostly about the houses themselves.
    const warm = { wool: () => HOUSES.map(([x, y, s], i) => !(moved && i < 3) && at(x + 19 * s, y - 23.5 * s, s, dot(-3, 0, 2.8, white), dot(3, 0, 2.8, white), dot(0, -2.6, 3, white))), wood: () => [[880, 640], [992, 656], [820, 770], [1060, 716], [985, 858]].map(([x, y]) => at(x, y, 1, times(6, i => dot((i % 3) * 7 + (i > 2 ? 3.5 : 0), i > 2 ? -9 : -3, 3.6, woodL, { stroke: wood, "stroke-width": 1.2 })))),
      shared: () => [[930, 655], [860, 776], [975, 798]].map(([x, y]) => g(times(4, i => person(x + i * 9, y, .95, i)))) }[b.warm]?.();
    put(706, { closed: () => at(778, 706, 1, times(4, i => rect(-14 + i * 12, -4 + (i % 2) * 3, 8, 5, [red, white, night ? "#5a78a8" : "#5f93a6", night ? "#a58d5b" : "#dfb95c"][i]))), windows: () => at(772, 706, 1, [[-3, -26], [11, -26]].map(([x, y]) => poly(`${x},${y} ${x - 7},${y + 3} ${x - 7},${y + 12} ${x},${y + 9}`, mix(c.waterL, "#ffffff", .3))), line("M-16,-20 q-7,-3 -13,0 M-16,-12 q-7,-3 -13,0", white, 2)),
      carry: () => at(850, 724, 1, times(3, i => g(rect(-2 + i * 15, -5, 12, 5, white), dot(1 + i * 15, -6, 2.2, "#c99a78")))) }[b.school]?.());
    put(728, { clinic: () => at(935, 760, 1.2, dot(-10, -12, 24, glow, { opacity: .3 }), rect(-16, -13, 5, 6, glow), rect(-5, -13, 5, 6, glow), line("M-22,-30 v-8 M-26,-34 h8", red, 3)), hall: () => at(888, 716, 1.35, dot(-2, -14, 34, glow, { opacity: .26 }), rect(-16, -21, 5, 6, glow), rect(-5, -21, 5, 6, glow), rect(16.5, -25, 5, 6, glow)),
      share: () => HOUSES.map(([x, y, s], i) => !(moved && i < 3) && dot(x + 19 * s, y - 24 * s, 3, glow)) }[b.lights]?.());
    put(733, { press: () => at(918, 736, 1.1, rect(-9, -3, 18, 3, wood), line("M-7,-3 V-20 H7 V-3 M0,-20 V-9", wood, 2.6), rect(-5, -9, 10, 2.6, ink), rect(12, -7, 8, 7, white), line("M14,-5 h4 M14,-3 h4", ink, .8)), apprentices: () => g(person(916, 738, 1.25, 1), person(928, 739, .95, 2), person(778, 716, 1.2, 4), person(789, 717, .9, 0)),
      archive: () => at(924, 736, 1.15, rect(-10, -4, 20, 3, wood), line("M-8,-1 v5 M8,-1 v5", wood, 2), path("M-7,-5 Q-3,-9 0,-5 Q3,-9 7,-5 Z", white), dot(12, -10, 3, glow), line("M12,-7 v6", wood, 1.5)) }[b.book]?.());

    // The beacon, up beside the pass.
    const flag = { medicine: () => g(rect(4, -52, 18, 12, white), line("M13,-50 v8 M9,-46 h8", red, 2.6)), tools: () => poly("4,-52 24,-46 4,-40", night ? "#a58d5b" : "#dfb95c"), letters: () => g(rect(4, -52, 18, 12, white), line("M4,-52 L13,-45 L22,-52", ink, 1.4)) }[b.beacon]?.();
    const beacon = flag && at(800, 420, 1.15, line("M-12,0 L-5,-36 M12,0 L5,-36 M-10,-10 H10 M-8,-22 H8", wood, 3), rect(-20, -42, 40, 7, wood), times(5, i => g(i % 2 === 0 && dot(-16 + i * 8, -38.5, 8, glow, { opacity: .3 }), dot(-16 + i * 8, -38.5, 2.6, i % 2 === 0 ? glow : ink))), line("M3,-42 V-56", wood, 2), alive("flag", 2.6, 0, flag));

    const bankside = b.river === "levee" || b.river === "channel" ? 540 : 716; // on the bank with room for it
    // The things Spring adds: a hoist, a survey, a kiln, a signal, and a village that governs itself.
    put(775, { crane: () => at(bankside, 772, 1.15, oval(4, 2, 30, 5, ink, { opacity: .13 }), poly("-16,0 16,0 10,-7 -10,-7", c.stoneS), line("M0,-5 V-92", wood, 5), line("M0,-60 L-46,-98 M0,-90 L-46,-98", woodL, 4), line("M0,-90 L16,-4 M-46,-98 V-56", ink, 1.2), alive("sway", 7, 0, [rect(-54, -56, 16, 12, c.stone), line("M-54,-50 h16 M-46,-56 v12", c.stoneS, 1)]), dot(-46, -98, 3.4, ink), person(17, 1, .9, 1)),
      tackle: () => g([[153, 640, 1], [771, 640, .85], [893, 676, .8]].map(([x, y, q]) => at(x, y, q, line("M-4,-22 H18", wood, 4), dot(15, -18, 3.6, woodL, { stroke: ink, "stroke-width": 1 }), line("M13,-16 V8 M17,-16 V8", night ? "#8b82a0" : "#c9ab74", 1.3), dot(15, 10, 3.2, woodL, { stroke: ink, "stroke-width": 1 }), path("M10,14 H20 L21,25 H9 Z", night ? "#7a7391" : "#e2cda0")))),
      capstan: () => at(bankside - 6, 770, 1.15, oval(0, 2, 34, 9, c.soil, { opacity: .5 }), line("M-40,-8 Q-20,-14 -6,-13", night ? "#8b82a0" : "#c9ab74", 2), person(-22, -6, .85, 3), line("M-28,-14 L28,-14 M-20,-19 L20,-8", woodL, 3), path("M-7,0 L-5,-19 H5 L7,0 Z", wood), oval(0, -19, 6, 2.4, woodL), person(24, -4, .95, 1), person(-16, 5, 1, 0), person(18, 7, 1, 2)) }[b.hoist]?.());
    put(738, b.survey === "map" && at(852, 740, 1.15, line("M-17,2 V-30 M17,2 V-30", wood, 3), rect(-21, -36, 42, 25, white, { stroke: wood, "stroke-width": 2 }), path("M-3,-35 Q3,-28 -2,-23 T1,-12", "none", { stroke: c.water, "stroke-width": 2.6 }), path("M5,-24 q5,-7 10,0 M7,-22 q3,-4 6,0 M-17,-20 q4,-6 9,-1", "none", { stroke: c.leafS, "stroke-width": 1.2 }), dot(8, -16, 1.3, red), dot(-12, -15, 1.3, red)));
    const marks = { cairns: () => [[262, 556, 1], [505, 602, 1.15], [470, 668, 1.2], [724, 566, 1], [842, 584, 1.05], [1128, 552, 1.1], [968, 520, .9], [80, 612, 1.2], [560, 566, 1]].map(([x, y, q]) => at(x, y, q, oval(2, 1, 11, 2.6, ink, { opacity: .14 }), oval(0, -2, 9, 4, c.stoneS), oval(-1, -7, 7, 3.6, c.stone), oval(1, -12, 5, 3, c.stoneS), oval(0, -16, 3, 2.4, c.stone))),
      pegs: () => g(line("M604,560 Q520,556 470,586 T330,640 T150,646", mix(c.soil, c.ground, .25), 6), line("M604,560 Q520,556 470,586 T330,640 T150,646", c.water, 3.4), [[590, 556], [530, 558], [482, 576], [436, 606], [380, 630], [310, 638], [236, 642], [160, 642]].map(([x, y], i) => g(line(`M${x},${y} v-13`, wood, 2.4), poly(`${x},${y - 14} ${x + 9},${y - 11} ${x},${y - 7}`, red)))) }[b.survey]?.();
    put(646, b.kiln && at(812, 646, 1, oval(3, 2, 24, 5, ink, { opacity: .13 }), path("M-20,0 L-13,-34 H13 L20,0 Z", mix(c.stone, night ? "#4a3f4d" : "#b0705a", .35)), path("M-20,0 L-13,-34 H-3 L-6,0 Z", mix(c.stoneS, night ? "#3a3048" : "#8f5b49", .4)), oval(0, -34, 13, 4, ink), path("M-6,0 V-7 A6,6 0 0 1 6,-7 V0 Z", hurt.kiln ? ink : glow), !hurt.kiln && alive("smoke", 7, 2, path("M0,-37 q-6,-11 1,-21 q7,-10 0,-22", "none", { stroke: white, "stroke-width": 7, "stroke-linecap": "round", opacity: .6 })), times(5, i => oval(26 + (i % 3) * 8, 1 - Math.floor(i / 3) * 5, 5, 3.4, white))));
    put(669, { mill: () => !b.mill && at(694, 652, 1.1, spin(16, 8, 7)), cistern: () => at(858, 604, 1, oval(4, 3, 30, 7, ink, { opacity: .13 }), path("M-27,0 V-13 A27,8 0 0 1 27,-13 V0 A27,8 0 0 1 -27,0 Z", white), oval(0, -13, 27, 8, c.stone), oval(0, -12, 23, 6, c.water), line("M-10,-13 h12", c.waterL, 2)), wash: () => null }[b.kiln]?.());
    // On the ridge: how messages get across.
    const signal = { lamps: () => at(800, 420, 1.15, line("M-12,0 L-5,-36 M12,0 L5,-36 M-10,-10 H10 M-8,-22 H8", wood, 3), rect(-20, -42, 40, 7, wood), times(5, i => { const on = !hurt.signal && i !== 1; return g(on && dot(-16 + i * 8, -38.5, 8, glow, { opacity: .3 }), dot(-16 + i * 8, -38.5, 2.6, on ? glow : ink)); })),
      arms: () => at(800, 422, 1.15, oval(2, 1, 15, 3, ink, { opacity: .13 }), path("M-10,0 L-7,-34 H7 L10,0 Z", c.stone), path("M-10,0 L-7,-34 H-1 L-3,0 Z", c.stoneS), poly("-9,-34 0,-41 9,-34", winter ? snowC : red), rect(-3, -9, 6, 9, wood), line("M0,-40 V-64", wood, 3), !hurt.signal && alive("sway", 6, 1, line("M0,-60 L-18,-68", ink, 4.4)), line(hurt.signal ? "M0,-60 L4,-42" : "M0,-60 L17,-74", ink, 4.4)),
      drum: () => at(800, 422, 1.2, oval(2, 1, 24, 4, ink, { opacity: .13 }), line("M-15,0 L-9,-10 M13,0 L7,-10", wood, 3), path("M-15,-10 V-26 A15,5 0 0 1 15,-26 V-10 A15,5 0 0 1 -15,-10 Z", red), oval(0, -26, 15, 5, white), line("M-15,-24 L-8,-7 L0,-20 L8,-7 L15,-24", white, 1.2), person(24, 1, 1.15, 2)) }[b.signal]?.();
    put(748, { steward: () => at(884, 746, 1.2, path("M-7,0 V-19 H7 V0 M-9,-9 H9", "none", { stroke: wood, "stroke-width": 3.4, "stroke-linejoin": "round" }), rect(-6, -9, 12, 4, red)),
      council: () => at(880, 750, 1, times(5, i => person(-20 + i * 10, -5, .9, i)), oval(0, -4, 28, 6.5, woodL), oval(0, -2, 28, 6.5, wood), oval(0, -4.6, 26, 5.6, woodL), times(4, i => person(-15 + i * 10, 6, .95, i + 2))),
      meeting: () => at(880, 746, .95, times(13, i => { const a = Math.PI * (i / 12) * 1.0 + Math.PI; return person(Math.cos(a) * 34, 8 + Math.sin(a) * 15, .9, i); }), times(9, i => person(-32 + i * 8, 13 + (i % 2) * 5, 1, i + 3)), person(0, 6, 1.05, 0), [-34, 34].map(x => g(line(`M${x},14 v-22`, wood, 2), dot(x, -10, 9, glow, { opacity: .3 }), dot(x, -10, 3.2, glow)))),
      terms: () => at(880, 742, 1.1, [[-12, red], [12, night ? "#5a78a8" : "#4f7791"]].map(([x, f], i) => g(line(`M${x},0 v-34`, wood, 2.4), alive("flag", 2.6 + i, i, poly(`${x},-34 ${x + 15},-30 ${x},-24`, f))))),
      emergency: () => at(890, 744, 1.1, line("M-12,0 V-29 H12 V0", wood, 3), path("M-6,-15 Q-6,-25 0,-26 Q6,-25 6,-15 Z", night ? "#a98b4a" : "#d9a53a"), line("M0,-15 V-6", ink, 1.4), times(9, i => person(-52 + i * 5, 6 + (i % 3) * 5, .9, i))) }[b.hall]?.());
    const coin = (x, y, n) => times(n, i => oval(x, y - i * 2.3, 4.2, 1.8, night ? "#a98b4a" : "#e0ae44", { stroke: night ? "#6b5a3a" : "#a77722", "stroke-width": .7 }));
    put(750, { flat: () => at(752, 754, 1.25, rect(-15, -10, 30, 3, wood), line("M-12,-7 V0 M12,-7 V0", wood, 2.4), times(3, i => coin(-9 + i * 9, -11, 4))), share: () => at(752, 756, 1.25, rect(-18, -14, 28, 9, woodL), line("M10,-9 L24,-4", wood, 2.6), dot(-9, -3, 5, "none", { stroke: wood, "stroke-width": 2.4 }), dot(3, -3, 5, "none", { stroke: wood, "stroke-width": 2.4 }), times(3, i => path(`M${-17 + i * 9},-14 q-2,-9 2,-10 h3 q4,1 3,10 Z`, night ? "#7a7391" : "#e2cda0"))),
      ask: () => at(866, 740, 1.3, line("M0,0 V-10", wood, 3), rect(-7, -20, 14, 11, red), rect(-3.5, -18, 7, 1.6, ink)), land: () => g([[318, 762], [148, 696], [492, 764], [316, 688], [120, 778]].map(([x, y]) => at(x, y, 1.2, path("M-5,0 V-13 Q0,-18 5,-13 V0 Z", c.stone), line("M-2,-9 h4 M-2,-6 h4", c.stoneS, 1)))),
      steps: () => at(752, 754, 1.25, rect(-15, -10, 30, 3, wood), line("M-12,-7 V0 M12,-7 V0", wood, 2.4), coin(-9, -11, 2), coin(0, -11, 4), coin(9, -11, 6)) }[b.chest]?.());
    // Whatever's broken: boards down, a rope across, and a lantern so nobody falls in.
    for (const k of Object.keys(hurt)) { const m = MESS[k]; if (m) put(m[1] + 60, at(m[0], m[1], m[2], oval(0, 3, 34, 6, c.soil, { opacity: .35 }), line("M-24,2 L-4,-5 M-14,4 L12,-2 M-2,3 L20,-7", woodL, 4), line("M-28,4 L-31,-16 M28,4 L31,-16", wood, 3.4), line("M-31,-13 Q0,-5 31,-13", red, 3), times(5, i => line(`M${-20 + i * 10},${-9 + (i % 4 ? 1 : 0)} v5`, white, 2.4)), dot(31, -20, 9, glow, { opacity: .35 }), dot(31, -20, 3.4, glow))); }

    // People out and about: more of them when the valley's doing well. Some stand and talk, some are going somewhere
    // (how far along their path, in dx and dy). Once there's a bridge, somebody's always crossing it.
    const spots = [[826, 744], [846, 752], [700, 722, 74, 4], [900, 742], [980, 726, 58, 3], [560, 722, -56, -6], [742, 732], [864, 742], [1030, 738, -44, -1], [420, 700, -84, -8], [868, 830], [884, 822], [300, 686, -72, -9], [812, 740], [520, 716], [1080, 736, -30, 1], [958, 712], [880, 780, 4, -32], [200, 700], [770, 746, 46, 0]];
    if (crowd) spots.slice(0, Math.round(world.people * 2)).forEach(([x, y, dx, dy], i) => { const who = person(x, y, .95 + (y - 700) / 600, i); put(y, dx ? alive("walk", 26 + rnd(i) * 16, rnd(i + 2) * 40, who, { x: dx + "px", y: dy + "px" }) : alive("chat", 5 + rnd(i) * 4, rnd(i + 2) * 9, who)); });
    if (crowd && b.bridge) put(727, alive("cross", 34, 9, person(702, 718, .98, 3), { rise: { arch: -22, truss: -1, rope: 9 }[b.bridge] + "px" }));

    items.sort((p, q) => p[0] - q[0]);
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "xMidYMid slice", class: `aim-valley ${season}${night ? " night" : ""}${still ? " still" : ""}`, "aria-hidden": "true", focusable: "false" },
      el("style", {}, MOTION),
      el("defs", {}, el("linearGradient", { id: id + "s", x1: 0, y1: 0, x2: 0, y2: .5 }, el("stop", { offset: 0, "stop-color": c.sky[0] }), el("stop", { offset: 1, "stop-color": c.sky[1] })),
        el("radialGradient", { id: id + "h" }, el("stop", { offset: 0, "stop-color": c.sun, "stop-opacity": night ? .3 : .75 }), el("stop", { offset: 1, "stop-color": c.sun, "stop-opacity": 0 })),
        el("radialGradient", { id: id + "m" }, [[0, .95], [.45, .7], [1, 0]].map(([o, a]) => el("stop", { offset: o, "stop-color": c.paper, "stop-opacity": a }))),
        el("radialGradient", { id: id + "c" }, [[0, .5], [.6, .28], [1, 0]].map(([o, a]) => el("stop", { offset: o, "stop-color": night ? "#7f8fbb" : "#b4c0c8", "stop-opacity": a }))),
        [["p", night ? "night" : "pool", 330], ["g", "grain", 210]].map(([n, kind, size]) => el("pattern", { id: id + n, width: size, height: size, patternUnits: "userSpaceOnUse" }, el("image", { href: tile(kind), width: size, height: size })))),
      back, beacon, signal, forest, steep, lake, floor, road, high, marks, slope, spring, water, lanes, river, flow, banks, fields, cool, items.map(i => i[1]), warm,
      winter && el("g", { class: "aimv-fall" }, times(90, i => dot(rnd(i) * W, -900 + rnd(i + 30) * 1800, 1.6 + rnd(i + 4) * 1.8, "#fff", { opacity: .85 }))),
      rect(0, 0, W, H, `url(#${id}g)`));
    svg.aimBox = [0, 0, W, H];
    svg.aimAt = { survey: { map: [850, 716, 360], pegs: [390, 600, 600] }[b.survey], chest: { land: [285, 740, 560], ask: [866, 712, 330] }[b.chest], hoist: b.hoist === "tackle" && [762, 660, 360], kiln: { wash: [930, 700, 480], cistern: [846, 624, 380] }[b.kiln] }; // where that one is
    if (!still) live(svg);
    return svg;
  }

  // ---------------- the camera ----------------
  // The part of the picture that fills the frame (never past its edges), looking at one place or at all of it.
  function boxFor(svg, slot) {
    const r = (svg.style.transform ? svg.parentNode : svg).getBoundingClientRect(), shape = r.width && r.height ? r.width / r.height : W / H;
    let [x, y, w] = svg.aimAt?.[slot] || PLACES[slot] || [W / 2, H * .56, W];
    let h = w / shape;
    if (!PLACES[slot]) { if (h > H) { h = H; w = h * shape; x = 700; } } // a tall frame: the village and the river
    else { if (h < w * .62) { h = w * .62; w = h * shape; } y -= h * .06; } // a wide frame: far enough back to see it
    if (w > W) { h *= W / w; w = W; }
    if (h > H) { w *= H / h; h = H; }
    return [Math.max(0, Math.min(W - w, x - w / 2)), Math.max(0, Math.min(H - h, y - h / 2)), w, h];
  }
  function look(svg, slot, { slow = false } = {}) {
    const to = boxFor(svg, slot), from = svg.aimBox || to, still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    svg.aimSlot = slot;
    cancelAnimationFrame(svg.aimFrame);
    const frame = b => svg.setAttribute("viewBox", b.map(n => n.toFixed(2)).join(" "));
    const set = b => { svg.aimBox = b; svg.style.transform = svg.style.transformOrigin = svg.style.willChange = ""; frame(b); };
    if (!slow || still) return set(to);
    // Repainting every wash on every frame is slow. So paint one picture wide enough for the whole journey,
    // slide and scale that, and paint it finely again on arrival.
    const size = svg.getBoundingClientRect(), held = svg.style.transform ? svg.parentNode.getBoundingClientRect() : size, shape = held.width / held.height || W / H;
    const x0 = Math.min(from[0], to[0]), y0 = Math.min(from[1], to[1]), x1 = Math.max(from[0] + from[2], to[0] + to[2]), y1 = Math.max(from[1] + from[3], to[1] + to[3]);
    const w = Math.max(x1 - x0, (y1 - y0) * shape), all = [x0 - (w - x1 + x0) / 2, y0 - (w / shape - y1 + y0) / 2, w, w / shape], px = held.width / w;
    frame(all); svg.style.transformOrigin = "0 0"; svg.style.willChange = "transform";
    const show = b => { svg.aimBox = b; const k = w / b[2]; svg.style.transform = `translate(${((all[0] - b[0]) * px * k).toFixed(2)}px, ${((all[1] - b[1]) * px * k).toFixed(2)}px) scale(${k.toFixed(5)})`; };
    show(from);
    let t0 = 0; const ms = 1400;
    const step = t => {
      t0 ||= t;
      const u = Math.min(1, (t - t0) / ms), e = u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
      if (u >= 1) return set(to);
      show(from.map((n, i) => n + (to[i] - n) * e));
      svg.aimFrame = requestAnimationFrame(step);
    };
    svg.aimFrame = requestAnimationFrame(step);
  }
  return { draw, look, PLACES, W, H };
})();
