// Aim Daily: the valley, drawn from its state. AimValley.draw(world, { season, night }) returns an SVG
// element; every decision you've made is in it somewhere. No images, no HTML strings (YouTube doesn't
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
  const poly = (points, fill, more) => el("polygon", { points, fill, ...more });
  const path = (d, fill, more) => el("path", { d, fill: fill || "none", ...more });
  const line = (d, stroke, width = 2, more) => path(d, "none", { stroke, "stroke-width": width, "stroke-linecap": "round", "stroke-linejoin": "round", ...more });
  const rect = (x, y, w, h, fill, more) => el("rect", { x, y, width: w, height: h, fill, ...more });
  const dot = (x, y, r, fill, more) => el("circle", { cx: x, cy: y, r, fill, ...more });
  const oval = (x, y, rx, ry, fill, more) => el("ellipse", { cx: x, cy: y, rx, ry, fill, ...more });
  const times = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  // A little irregularity that's the same every time.
  const rnd = i => { const x = Math.sin(i * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };

  // Each season's colors, by day and by night. Light comes from the right.
  const C = {
    spring: { sky: ["#8ccbe0", "#e9f2dc"], far: "#8fb0bf", farS: "#7698ab", mid: "#6f9f86", ridge: "#4f8a68", hill: "#7db36a", hillS: "#64a05f", ground: "#8dc06a", groundS: "#79b05f", conifer: "#2f6a50", coniferS: "#245643", leaf: "#a5cf6b", leafS: "#83b755", blossom: "#fbe3ea", water: "#4d9fc0", waterL: "#8fd0de", path: "#d9c795", stone: "#c9c6b8", stoneS: "#a3a196", soil: "#8a6547", crop: "#a9cf5f", grain: "#b7d06a", sun: "#fff6d2" },
    summer: { sky: ["#4fb0dd", "#fdeeb8"], far: "#7f9fc0", farS: "#6886ab", mid: "#5b9478", ridge: "#3f8060", hill: "#77a94e", hillS: "#5f9446", ground: "#93b94a", groundS: "#7da542", conifer: "#23604a", coniferS: "#1a4c3c", leaf: "#4f9a4b", leafS: "#3b8141", blossom: "#e0533d", water: "#2b8fbd", waterL: "#7fcbdc", path: "#e3cd90", stone: "#d6d0bd", stoneS: "#aeaa9b", soil: "#97704a", crop: "#6fae3f", grain: "#f0c64a", sun: "#fff0a8" },
    autumn: { sky: ["#7fb0c4", "#fbdca6"], far: "#8d93b0", farS: "#757b9c", mid: "#7a8a6a", ridge: "#5b7450", hill: "#b39a47", hillS: "#998141", ground: "#c4a64c", groundS: "#ac8f43", conifer: "#33604a", coniferS: "#284d3d", leaf: "#d9692b", leafS: "#b84d24", blossom: "#c33a2c", water: "#3f86a6", waterL: "#8fc0c8", path: "#dcc18a", stone: "#cfc6b4", stoneS: "#a59d90", soil: "#7f5a3e", crop: "#b58a3a", grain: "#d9a441", sun: "#ffe3a0" },
    winter: { sky: ["#7fa9d6", "#fbe6e4"], far: "#a9bfdc", farS: "#8ba5c8", mid: "#a4bdd2", ridge: "#c3d5e4", hill: "#e6eff5", hillS: "#cfdde9", ground: "#f3f7fa", groundS: "#dce7ef", conifer: "#3c6a68", coniferS: "#2e5558", leaf: "#8d7b71", leafS: "#75645d", blossom: "#8d7b71", water: "#7db3d3", waterL: "#d8ecf6", path: "#d6dde4", stone: "#c6ccd4", stoneS: "#9ba4b1", soil: "#b9c6d2", crop: "#dfe9f0", grain: "#dfe9f0", sun: "#fff4e2" }
  };
  // Night is the same valley under a deep blue: every color pulled toward it.
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const mix = (a, b, t) => "#" + hex(a).map((v, i) => Math.round(v + (hex(b)[i] - v) * t).toString(16).padStart(2, "0")).join("");
  const dusk = p => Object.fromEntries(Object.entries(p).map(([k, v]) => [k, k === "sky" ? ["#0f1c3d", "#4a5c8c"] : k === "sun" ? "#f4efda" : mix(v, "#101d47", 0.58)]));

  // Where each decision lives: x, y, and how wide the camera looks at it.
  const PLACES = {
    bridge: [628, 716, 420], water: [1040, 520, 420], well: [872, 800, 380], fields: [285, 765, 600], garden: [770, 838, 380], clock: [838, 700, 380], river: [610, 780, 560],
    mill: [712, 632, 380], bees: [1070, 800, 440], forest: [215, 440, 560], cool: [1010, 612, 380], shade: [470, 655, 400], meadow: [360, 585, 520], music: [1100, 600, 420],
    stores: [120, 640, 400], granary: [232, 652, 380], larder: [1000, 742, 380], timber: [90, 545, 440], strip: [285, 862, 420], slope: [930, 560, 440], beacon: [790, 372, 460],
    warm: [900, 690, 460], school: [790, 690, 380], ice: [430, 508, 560], snow: [1080, 400, 520], lights: [880, 690, 560], book: [905, 690, 380], road: [625, 390, 620]
  };

  const HOUSES = [ // x, y, scale; back rows first
    [905, 622, 0.95], [962, 630, 0.95], [1018, 640, 0.95], [952, 686, 1.05], [1014, 698, 1.1], [1076, 704, 1.1], [832, 756, 1.15], [935, 760, 1.2], [1012, 770, 1.25], [790, 806, 1.2], [950, 836, 1.35]
  ];

  function draw(world, { season = "spring", night = false, crowd = true, still = false } = {}) {
    const c = night ? dusk(C[season]) : C[season], b = world.built || {}, winter = season === "winter";
    const ink = night ? "#0a1330" : "#2b3a3a", wood = night ? "#4a3f4d" : "#8d5f3c", woodL = night ? "#6b5a5f" : "#b98351", white = night ? "#8f9cc0" : "#fdfbf4", red = night ? "#7d3550" : "#c8452f", glow = "#ffd36b", snowC = night ? "#7f8fbb" : "#ffffff";
    const id = "v" + Math.random().toString(36).slice(2, 8), items = [];
    const put = (y, ...n) => items.push([y, n]);

    // ---------------- things ----------------
    const conifer = (x, y, s, tone = c.conifer) => at(x, y, s, rect(-2, -4, 4, 8, wood),
      times(3, i => g(poly(`0,${-46 + i * 11} ${-9 - i * 3.5},${-22 + i * 10} ${9 + i * 3.5},${-22 + i * 10}`, tone), poly(`0,${-46 + i * 11} ${-9 - i * 3.5},${-22 + i * 10} 0,${-22 + i * 10}`, c.coniferS))),
      winter && poly("0,-46 -5,-34 -1,-36 2,-33 5,-35", snowC));
    const tree = (x, y, s, fruit) => at(x, y, s, oval(3, 1, 15, 3.5, "#000", { opacity: .13 }), path("M-2,0 L-1.6,-16 L-7,-24 M1.6,0 L1.4,-15 L7,-23", "none", { stroke: wood, "stroke-width": 3 }), rect(-2, -18, 4, 19, wood),
      winter ? line("M0,-16 L0,-34 M0,-22 L-9,-32 M0,-20 L9,-31 M-5,-27 L-6,-36 M5,-26 L6,-35", wood, 1.8) : g(dot(0, -28, 14, c.leaf), dot(-9, -22, 9, c.leafS), dot(9, -21, 9, c.leaf), path("M-14,-28 A14,14 0 0 0 2,-14 A18,18 0 0 1 -9,-40 A14,14 0 0 0 -14,-28", c.leafS)),
      !winter && fruit && times(7, i => dot(-10 + rnd(i) * 20, -36 + rnd(i + 9) * 18, season === "spring" ? 2.6 : 1.9, c.blossom)));
    const person = (x, y, s = 1, coat = 0) => at(x, y, s, oval(1, .5, 4, 1.2, "#000", { opacity: .15 }), path("M-3,0 L-2.6,-8 Q0,-11 2.6,-8 L3,0 Z", night ? "#5a628c" : ["#c8452f", "#2f6f9f", "#e0a53a", "#4b5f7a", "#7c4f7f", "#3d7a5c"][coat % 6]), dot(0, -11.5, 2.3, night ? "#b49a98" : ["#e8b996", "#9c6644", "#f0cba8", "#6f4630"][coat % 4]));
    const sheep = (x, y, s = 1) => at(x, y, s, oval(0, -5, 6, 4, white), dot(6, -6.5, 2.2, ink), line("M-3,-2 V0 M3,-2 V0", ink, 1.2));
    const smoke = (x, y) => (season === "autumn" || winter) && el("g", { class: "aimv-smoke" }, path(`M${x},${y} q-5,-9 1,-17 q6,-8 0,-18`, "none", { stroke: white, "stroke-width": 5, "stroke-linecap": "round", opacity: .55 }));
    // How many homes have light: the valley's power, with last night's lamps still remembered.
    const lit = i => i < Math.round(HOUSES.length * Math.min(1, world.power / 9));
    const windowAt = (x, y, on, w = 5, h = 6) => g(on && night && dot(x + w / 2, y + h / 2, 11, glow, { opacity: .22 }), rect(x, y, w, h, on ? glow : night ? "#1a2447" : "#4d6470"));
    const house = (x, y, s, i, { tall = 0, wall, roof, bell } = {}) => {
      const f = wall || [white, night ? "#7f86ad" : "#f0dcb8", night ? "#8c7f9f" : "#eec9a8"][i % 3], r = roof || (night ? "#38355c" : ["#b5523a", "#8e4a3c", "#5d6b78"][i % 3]), h = 20 + tall;
      const rt = winter ? snowC : r;
      return at(x, y, s, poly(`-22,1 34,1 44,5 -14,5`, "#000", { opacity: .12 }), poly(`-22,0 -22,${-h} 8,${-h} 8,0`, mix(f, "#22345a", .22)), poly(`8,0 8,${-h} 19,${-h - 13} 30,${-h} 30,0`, f),
        poly(`-25,${-h + 1} -14,${-h - 14} 19.5,${-h - 14} 8,${-h + 1}`, rt), poly(`19,${-h - 15} 33,${-h + 2} 30,${-h + 3} 19,${-h - 10} 8,${-h + 3} 6,${-h + 1}`, mix(rt, "#22345a", .18)),
        rect(-14, -h - 20, 6, 11, c.stoneS), smoke(-11, -h - 22), rect(16, -11, 6, 11, wood), windowAt(-16, -h + 7, lit(i)), windowAt(-5, -h + 7, lit(i)), tall && windowAt(16.5, -h + 3, lit(i)), bell && at(-3, -h - 14, 1, rect(-6, -14, 12, 14, white), rect(-3.5, -11, 7, 8, ink), poly("-8,-14 0,-24 8,-14", rt), dot(0, -6, 3, night ? "#a98b4a" : "#e0a53a")));
    };

    // ---------------- far away: sky, mountains, the pass ----------------
    const peak = (x, y, w, base = 430) => g(poly(`${x},${y} ${x - w},${base} ${x + w * 1.05},${base}`, c.far), poly(`${x},${y} ${x - w},${base} ${x - w * .1},${base} ${x + w * .08},${y + (base - y) * .55} ${x - w * .06},${y + (base - y) * .3}`, c.farS),
      poly(`${x},${y} ${x - w * .27},${y + (base - y) * .27} ${x - w * .15},${y + (base - y) * .23} ${x - w * .04},${y + (base - y) * .34} ${x + w * .08},${y + (base - y) * .22} ${x + w * .19},${y + (base - y) * .3} ${x + w * .28},${y + (base - y) * .27}`, night ? "#8c9ccc" : "#ffffff", { opacity: .92 }));
    const cloud = (x, y, s, o) => at(x, y, s, path("M-60,10 Q-58,-8 -36,-8 Q-28,-28 -4,-22 Q12,-38 32,-20 Q58,-20 60,10 Z", night ? "#42538a" : "#ffffff", { opacity: o }));
    const back = g(
      rect(0, 0, W, H, `url(#${id}s)`),
      night && times(46, i => dot(rnd(i) * W, rnd(i + 60) * 260, .8 + rnd(i + 7) * 1.1, "#fff", { opacity: .4 + rnd(i + 3) * .6 })),
      dot(900, 128, 190, `url(#${id}h)`), night ? path("M900,84 A44,44 0 1 1 862,150 A38,38 0 1 0 900,84 Z", c.sun) : dot(900, 128, 46, c.sun),
      el("g", { class: "aimv-cloud" }, cloud(230, 130, 1.1, .8), cloud(660, 90, .8, .65), cloud(1090, 210, .9, .55)),
      peak(80, 250, 170), peak(1150, 215, 190), peak(500, 235, 130), peak(300, 168, 210), peak(960, 200, 190), peak(770, 160, 185),
      path("M0,395 Q120,352 260,380 T520,428 L625,398 L740,424 Q900,372 1040,392 T1200,360 V560 H0 Z", c.mid)
    );

    // The road over the pass, once it's open.
    const roadW = { wide: 15, gate: 10, path: 4 }[b.road];
    const road = roadW ? g(line("M622,399 Q650,412 626,424 T640,446 T690,470 Q760,500 800,560 T880,660", mix(c.path, "#554433", .25), roadW + 3), line("M622,399 Q650,412 626,424 T640,446 T690,470 Q760,500 800,560 T880,660", c.path, roadW, { "stroke-dasharray": b.road === "path" ? "7 7" : null }),
      b.road === "gate" && at(700, 478, 1, line("M-14,4 V-16 M16,8 V-12", wood, 4), line("M-14,-10 L16,-5", red, 4)), b.road === "wide" && at(772, 520, .9, rect(-13, -15, 17, 13, red), rect(4, -11, 9, 9, white), dot(-7, -1, 3.4, ink), dot(8, -1, 3.4, ink))) : null;

    // The forested ridge on the left, and what was done about fire and timber.
    const ridge = path("M0,430 Q110,372 230,398 Q330,418 420,478 L420,560 H0 Z", c.ridge);
    const woods = times(58, i => { const t = rnd(i), x = 8 + t * 372, y = 420 + rnd(i + 80) * 88 + Math.max(0, x - 235) * .3 - (x < 235 ? 8 : 0); return [x, y, .62 + (y - 400) / 330]; }).sort((p, q) => p[1] - q[1])
      .filter(([x, y]) => !(b.forest === "break" && Math.abs(x - 205 - (y - 440) * .45) < 25)).map(([x, y, s]) => conifer(x, y, s, b.forest === "burn" && y < 470 ? mix(c.conifer, c.leaf, .45) : c.conifer));
    const forest = g(ridge, b.forest === "break" && poly("176,396 214,398 262,520 208,524", winter ? c.groundS : c.path), woods,
      b.forest === "burn" && times(9, i => dot(40 + i * 34, 455 + rnd(i) * 40, 4, c.leaf)));

    // The steep white slope on the right, and what holds the snow.
    const steep = g(path("M590,560 Q760,436 930,415 Q1040,330 1200,300 V620 H700 Z", c.hillS), path("M930,415 Q1040,330 1200,300 V480 Q1050,470 930,415 Z", winter ? snowC : c.hill, { opacity: winter ? .9 : .6 }),
      b.snow === "fences" && times(4, i => line(`M${1012 + i * 34},${392 - i * 14} l34,-13 M${1018 + i * 34},${396 - i * 14} v-13 M${1030 + i * 34},${391 - i * 14} v-13 M${1042 + i * 34},${386 - i * 14} v-13`, wood, 3)),
      b.snow === "shed" && g(poly("1000,470 1120,452 1126,464 1006,484", woodL), poly("1006,484 1126,464 1126,474 1006,494", wood), times(5, i => line(`M${1012 + i * 27},${492 - i * 4.4} v10`, wood, 3))),
      b.snow === "closed" && g(path("M1010,455 Q1060,420 1110,440 Q1150,455 1160,480 Q1080,500 1010,455 Z", snowC, { opacity: .95 }), line("M996,474 V458 M1022,482 V466", wood, 3), line("M996,462 Q1009,470 1022,470", red, 2.5)));

    // The lake, with ice on it in winter.
    const lake = g(oval(430, 512, 196, 33, mix(c.water, "#22345a", .18)), oval(430, 509, 194, 31, winter ? c.waterL : c.water), el("g", { class: "aimv-shimmer", opacity: .7 }, line("M320,502 h60 M400,494 h44 M470,512 h76 M360,520 h40", winter ? snowC : c.waterL, 3)),
      b.ice === "flags" && times(8, i => { const x = 300 + i * 34, y = 520 - i * 3.2 + (i > 4 ? 8 : 0); return g(line(`M${x},${y} v-15`, wood, 2), poly(`${x},${y - 15} ${x + 9},${y - 12} ${x},${y - 8}`, red)); }),
      b.ice === "shore" && g(line("M250,498 Q330,470 440,472 T616,500", c.path, 4, { "stroke-dasharray": "6 6" }), times(4, i => g(line(`M${288 + i * 88},${484 - (i % 3) * 5} v-13`, wood, 2.5), dot(288 + i * 88, 469 - (i % 3) * 5, 3.5, glow), night && dot(288 + i * 88, 469 - (i % 3) * 5, 11, glow, { opacity: .25 })))),
      b.ice === "sled" && at(500, 510, 1, poly("-16,0 18,0 22,-5 -16,-5", wood), oval(0, -8, 12, 4, red), line("M22,-5 Q60,-2 92,-8", ink, 1.5)),
      b.music === "lake" && at(372, 508, 1, rect(-20, -4, 40, 6, woodL), person(-8, -4, .95, 1), person(6, -4, .95, 3), line("M16,-4 v-16", wood, 2), dot(16, -22, 4, glow), dot(16, -22, 13, glow, { opacity: .3 })));

    // ---------------- the valley floor ----------------
    const floor = g(path("M0,540 Q180,506 430,536 T760,520 Q960,470 1200,470 V900 H0 Z", c.ground), path("M640,700 Q770,566 930,560 T1200,520 V900 H640 Z", c.hill), path("M0,650 Q240,606 430,660 T610,690 Q600,770 566,830 L540,900 H0 Z", c.groundS, { opacity: .55 }));
    const wide = b.river === "channel" ? 9 : 0;
    const river = path(`M600,520 Q668,560 ${632 - wide},610 Q${590 - wide},660 ${598 - wide},716 Q${606 - wide},770 ${566 - wide},830 L${540 - wide},900 L${690 + wide},900 Q${694 + wide},840 ${676 + wide},780 Q${654 + wide},720 ${672 + wide},660 Q${700 + wide},590 622,520 Z`, c.water);
    const flow = el("g", { class: "aimv-shimmer" }, line("M640,560 q14,14 6,30 M640,640 q-14,24 -10,44 M630,740 q6,26 -8,50 M650,790 q4,30 -2,60 M600,840 q-10,20 -16,46", c.waterL, 4, { opacity: .8 }));
    // Paths join the houses, the square, the bridge and the fields.
    const lanes = g(line("M690,718 Q760,722 838,726 T1060,732 M905,640 Q890,690 880,726 T868,860 M568,718 Q500,712 440,690 T140,664", c.path, 9));

    // The spring, on the slope.
    const spring = g(line("M1062,508 Q1046,526 1030,540 T990,600", c.water, 4), at(1064, 506, 1, oval(0, 0, 10, 5, c.stoneS), oval(0, -1, 6, 3, c.waterL)));
    const water = { tank: () => at(1032, 536, 1.05, oval(4, 2, 30, 6, "#000", { opacity: .14 }), path("M-26,0 V-20 A26,8 0 0 1 26,-20 V0 A26,8 0 0 1 -26,0 Z", c.stone), path("M-26,0 V-20 A26,8 0 0 1 -6,-28 V7 A26,8 0 0 1 -26,0 Z", c.stoneS), path("M-29,-20 Q0,-42 29,-20 A29,9 0 0 1 -29,-20 Z", winter ? snowC : red)),
      pond: () => at(1026, 538, 1, oval(0, 0, 44, 13, c.soil), oval(0, -1.5, 40, 10.5, winter ? c.waterL : c.water), line("M-18,-2 h16 M6,2 h14", c.waterL, 2), oval(-8, -5, 5, 2.6, white), dot(-3, -8, 2, white), oval(14, -3, 4, 2.2, white), dot(18, -6, 1.8, white)),
      taps: () => g(line("M1052,516 Q1010,560 990,600 T880,716", c.stoneS, 4), [[990, 604], [958, 662], [886, 716]].map(([x, y]) => at(x, y, 1, line("M0,0 V-14 H8 V-9", ink, 3), oval(8, 1, 5, 2, c.waterL)))) }[b.water]?.();

    const slope = { drains: () => times(3, i => line(`M${880 + i * 14},${566 + i * 15} q46,-14 104,${-4 + i}`, c.stone, 5, { "stroke-dasharray": "2 7" })),
      terraces: () => times(3, i => g(path(`M${872 + i * 6},${560 + i * 17} q60,-22 132,-6 v8 q-70,-14 -132,6 Z`, c.stoneS), times(5, k => tree(888 + i * 6 + k * 25, 556 + i * 17 - 5 * Math.sin(k), .42)))),
      moved: () => g(path("M880,588 Q900,552 950,558 Q1000,566 1022,594 Q950,612 880,588 Z", c.soil, { opacity: .8 }), times(6, i => dot(900 + i * 20, 584 + rnd(i) * 10, 4 + rnd(i + 2) * 3, c.stoneS))) }[b.slope]?.();

    const cool = { cellar: () => at(1062, 628, 1.1, path("M-26,2 Q-22,-28 2,-28 Q26,-28 28,2 Z", c.hillS), path("M-11,2 V-10 A11,11 0 0 1 11,-10 V2 Z", c.stone), path("M-7,2 V-9 A7,7 0 0 1 7,-9 V2 Z", wood)),
      pots: () => [[892, 632], [1046, 646], [924, 700], [1000, 780]].map(([x, y]) => at(x, y, 1.15, path("M-6,-9 Q-9,0 -4,3 H4 Q9,0 6,-9 Z", night ? "#7a4a52" : "#c9703f"), oval(0, -9, 6.5, 2.6, white))),
      cheese: () => at(1064, 640, 1.1, rect(-22, -30, 44, 3, wood), rect(-22, -18, 44, 3, wood), rect(-22, -6, 44, 3, wood), rect(-22, -30, 3, 32, wood), rect(19, -30, 3, 32, wood), times(9, i => rect(-17 + (i % 3) * 12, -24 + Math.floor(i / 3) * 12, 10, 6, night ? "#a58d5b" : "#f2c84b", { rx: 2 }))) }[b.cool]?.();

    // ---------------- the left bank: fields, meadow, barn ----------------
    const crops = { rotation: ["grain", "leaf", "crop", "blossomy"], wheat: ["grain", "grain", "grain", "grain"], fallow: ["grain", "rest", "rest", "grain"] }[b.fields] || ["bare", "bare", "bare", "bare"];
    const plots = [["150,700 312,692 306,758 118,770", 700, 762], ["326,692 470,694 484,756 320,758", 694, 756], ["112,784 304,772 296,846 62,862", 784, 852], ["318,772 488,770 506,842 312,846", 772, 844]];
    const color = k => winter ? c.crop : k === "grain" ? c.grain : k === "leaf" ? c.leafS : k === "crop" ? c.crop : k === "rest" ? mix(c.groundS, c.hillS, .4) : k === "blossomy" ? mix(c.leaf, night ? "#5a4a80" : "#c77fb0", .4) : c.soil;
    const fields = g(plots.map(([p, , ], i) => { const [a, b2, d, e] = p.split(" ").map(q => q.split(",").map(Number)), k = crops[i], t = color(k);
      return g(poly(p, t), k !== "rest" && times(7, j => { const u = (j + .7) / 7.4; return line(`M${a[0] + (b2[0] - a[0]) * u},${a[1] + (b2[1] - a[1]) * u} L${e[0] + (d[0] - e[0]) * u},${e[1] + (d[1] - e[1]) * u}`, mix(t, k === "bare" ? "#3b2a20" : "#22345a", winter ? .1 : .2), 3); })); }));
    if (b.fields === "fallow") for (let i = 0; i < 5; i++) put(735 + i, sheep(350 + i * 24, 720 + rnd(i) * 26, 1));
    put(841, { rules: () => null }[b.meadow]?.());

    const worn = b.meadow === "open";
    const high = g(path("M196,592 Q206,548 330,544 T494,570 Q520,604 430,624 T250,622 Q190,614 196,592 Z", worn ? mix(c.ground, c.soil, .28) : c.hill), worn && !winter && oval(340, 590, 74, 17, mix(c.soil, c.ground, .3)),
      b.meadow === "fences" && line("M300,552 L286,630 M392,548 L396,630 M206,590 L470,588", wood, 3, { "stroke-dasharray": "1 0" }), b.meadow === "fences" && times(13, i => line(`M${210 + i * 21},${594 - rnd(i)} v-10`, wood, 2.5)),
      times(worn ? 15 : b.meadow === "rules" ? 9 : 7, i => sheep(222 + rnd(i + 20) * 226, 566 + rnd(i + 40) * 46, .85)),
      b.meadow === "rules" && at(470, 612, 1, line("M-9,0 V-24 M9,0 V-24", wood, 3), rect(-14, -30, 28, 15, white), line("M-9,-25 h17 M-9,-20 h12", ink, 1.8)));

    // The barn, and what's kept there.
    put(668, at(112, 668, 1.5, oval(6, 2, 44, 6, "#000", { opacity: .12 }), rect(-38, -26, 52, 26, mix(red, "#22345a", .25)), poly("14,0 14,-26 27,-40 40,-26 40,0", red), poly("-42,-25 -29,-41 27.5,-41 14,-25", winter ? snowC : night ? "#38355c" : "#6d5147"), rect(20, -16, 14, 16, wood), line("M20,-16 L34,0 M34,-16 L20,0", white, 1.5), rect(24, -30, 6, 6, night ? glow : ink)));
    put(690, { ration: () => at(60, 686, 1.3, line("M-9,0 V-24 M9,0 V-24", wood, 3), rect(-13, -30, 26, 18, ink), line("M-8,-26 v9 M-4,-26 v9 M0,-26 v9 M4,-26 v9 M-10,-18 L6,-26", white, 1.6)),
      flock: () => times(3, i => sheep(40 + i * 20, 688 + (i % 2) * 6, 1.1)),
      pool: () => times(7, i => at(36 + (i % 4) * 17 + Math.floor(i / 4) * 8, 692 - Math.floor(i / 4) * 12, 1, path("M-7,0 Q-9,-10 -4,-13 H4 Q9,-10 7,0 Z", night ? "#7a7391" : "#e2cda0"), line("M-4,-13 h8", wood, 2))) }[b.stores]?.());
    put(672, { staddle: () => at(232, 672, 1.35, [-20, 0, 20].map(x => g(poly(`${x - 3},0 ${x + 3},0 ${x + 2},-8 ${x - 2},-8`, c.stoneS), oval(x, -9, 6.5, 2.6, c.stone))), rect(-26, -34, 52, 23, woodL), times(6, i => line(`M${-22 + i * 9},-33 v21`, wood, 1.4)), poly("-31,-33 -20,-50 20,-50 31,-33", winter ? snowC : night ? "#38355c" : "#a8873f"), rect(-5, -28, 10, 14, wood)),
      jars: () => times(8, i => at(196 + (i % 5) * 18 + Math.floor(i / 5) * 9, 666 + Math.floor(i / 5) * 12, 1.15, path("M-5,-17 Q-10,-8 -5,0 H5 Q10,-8 5,-17 Z", night ? "#7a4a52" : "#c9703f"), oval(0, -17, 5.5, 2.2, night ? "#a58d5b" : "#f3dd9b"))),
      cats: () => [[196, 674, "#e0913a"], [226, 668, "#4b4b55"], [252, 677, "#f3efe4"]].map(([x, y, f]) => at(x, y, 1.25, path("M-5,0 Q-7,-9 0,-10 L1,-15 L3.5,-12.5 H6 L8,-15 L8.5,-9 Q8,-5 5,-5 L5,0 Z", night ? mix(f, "#14224a", .5) : f), line("M-5,-1 Q-12,-3 -10,-10", night ? mix(f, "#14224a", .5) : f, 2.4))) }[b.granary]?.());
    put(680, { rest: () => g(tree(470, 676, 1.3), at(486, 678, 1, rect(-22, -4, 14, 4, red, { rx: 2 }), dot(-24, -3, 2.4, "#c99a78"), rect(4, -4, 14, 4, night ? "#5a628c" : "#2f6f9f", { rx: 2 }), dot(2, -3, 2.4, "#8a5a3e"))),
      shade: () => at(478, 676, 1.2, line("M-20,0 V-24 M20,0 V-24", wood, 3), path("M-27,-22 Q0,-36 27,-22 Q20,-19 13.5,-22 T0,-22 T-13.5,-22 T-27,-22 Z", white), path("M-7,0 V-9 H7 V0 Z", wood), oval(0, -9, 7, 2.4, c.waterL)),
      push: () => [[452, 670], [482, 676], [510, 668]].map(([x, y]) => at(x, y, 1.1, path("M-13,0 Q-14,-20 0,-25 Q14,-20 13,0 Z", winter ? snowC : night ? "#8b7f63" : "#e4bd55"), line("M-7,-2 Q-6,-14 0,-22 M6,-2 Q5,-14 0,-22", night ? "#5f5852" : "#b98f34", 1.5))) }[b.shade]?.());
    put(872, { orchard: () => times(6, i => tree(110 + i * 62, 884 - i * 3.5, .95, true)), wall: () => g(path("M40,884 L500,858 V868 L40,896 Z", c.stone), times(24, i => line(`M${48 + i * 19},${884 - i * 1.05} v9`, c.stoneS, 1.6))),
      council: () => g(poly("50,876 500,854 508,874 40,896", c.soil), times(16, i => dot(64 + i * 27, 884 - i * 1.4, 5.5, winter ? snowC : c.leafS)), at(270, 868, 1, line("M0,0 V-22", wood, 3), rect(-14, -29, 28, 11, white))) }[b.strip]?.());
    put(562, { old: () => [[70, 562, 1.5]].map(([x, y, s]) => at(x, y, s, poly("-12,0 -9,-11 10,-11 13,0", wood), oval(.5, -11, 9.6, 3.6, woodL), oval(.5, -11, 6, 2.2, "none", { stroke: wood, "stroke-width": 1 }), oval(.5, -11, 2.6, 1, "none", { stroke: wood, "stroke-width": 1 }))),
      thin: () => g(conifer(40, 566, 1.25), conifer(94, 570, 1.35), conifer(150, 562, 1.2), at(118, 574, 1.1, times(6, i => dot((i % 3) * 9 + (i > 2 ? 4.5 : 0), i > 2 ? -9 : -2, 4.6, woodL, { stroke: wood, "stroke-width": 1.4 })))),
      coppice: () => times(6, i => at(36 + i * 27, 566 + (i % 2) * 9, 1.15, poly("-6,0 -5,-6 5,-6 6,0", wood), line("M-3,-6 L-8,-26 M0,-6 V-30 M3,-6 L8,-25", winter ? wood : c.leafS, 2.4), !winter && [[-8, -27], [0, -31], [8, -26]].map(([x, y]) => dot(x, y, 4, c.leaf)))) }[b.timber]?.());

    // ---------------- the river: what was done about the flood, the mill, the bridge ----------------
    const banks = { levee: g(path("M700,640 Q678,700 692,770 Q704,830 704,900 L728,900 Q728,830 714,768 Q700,704 720,642 Z", c.soil), line("M711,646 Q690,704 704,768 Q716,830 716,898", winter ? snowC : c.hillS, 6)),
      meadow: g(path("M556,760 Q510,752 500,800 Q500,850 520,880 L556,884 Q580,830 590,790 Z", c.waterL, { opacity: winter ? 1 : .85 }), !winter && times(9, i => line(`M${514 + rnd(i) * 56},${790 + rnd(i + 5) * 80} q-2,-9 -5,-13 m5,13 q1,-9 4,-14`, c.leafS, 2.4))),
      channel: g(line("M594,650 Q574,716 584,770 Q584,820 556,876", c.soil, 7), line("M690,660 Q676,720 692,776 Q706,830 704,890", c.soil, 7)) }[b.river];
    const spin = (r, n, paddle) => el("g", { class: "aimv-wheel" }, dot(0, 0, r, "none", { stroke: wood, "stroke-width": 3.4 }), dot(0, 0, r * .7, "none", { stroke: wood, "stroke-width": 2 }), times(n, i => el("g", { transform: `rotate(${i * 360 / n})` }, line(`M0,0 V${-r}`, wood, 2), rect(-paddle / 2, -r - 4, paddle, 6, woodL))));
    put(668, at(735, 662, 1.2, oval(6, 2, 34, 5, "#000", { opacity: .12 }), rect(-20, -32, 28, 32, mix(c.stone, "#22345a", .15)), poly("8,0 8,-32 19,-45 30,-32 30,0", c.stone), poly("-24,-31 -12,-46 19.5,-46 8,-31", winter ? snowC : night ? "#38355c" : "#5d6b78"), rect(15, -13, 8, 13, wood), windowAt(-13, -24, !!b.mill, 6, 7), windowAt(-2, -24, !!b.mill, 6, 7)),
      { overshot: () => g(line("M716,598 L700,602", c.waterL, 4), rect(684, 600, 40, 5, wood), at(690, 636, 1.15, spin(24, 12, 9)), line("M686,606 Q668,620 668,660", c.waterL, 3)), undershot: () => at(694, 652, 1, spin(16, 8, 7)),
        turbine: () => g(line("M716,590 Q700,610 702,646", c.stoneS, 8), at(702, 656, 1, rect(-11, -9, 22, 13, ink, { rx: 3 }), dot(0, -3, 4.5, red)), line("M698,664 q-8,6 -18,6", c.waterL, 5)) }[b.mill]?.());
    put(728, { truss: () => at(633, 718, 1, rect(-62, -2, 124, 8, wood), line("M-60,-2 L-40,-30 H40 L60,-2 M-40,-30 L-20,-2 L0,-30 L20,-2 L40,-30", woodL, 5), line("M-62,-2 H62", mix(woodL, "#ffffff", .15), 3), rect(-66, -2, 9, 16, c.stoneS), rect(57, -2, 9, 16, c.stoneS), winter && line("M-39,-33 H39", snowC, 3)),
      arch: () => at(633, 718, 1, path("M-72,4 Q0,-46 72,4 L72,16 H58 Q44,-16 0,-16 Q-44,-16 -58,16 H-72 Z", c.stone), path("M-58,16 Q-44,-16 0,-16 Q44,-16 58,16", "none", { stroke: c.stoneS, "stroke-width": 5, "stroke-dasharray": "9 3" }), line("M-72,1 Q0,-49 72,1", winter ? snowC : mix(c.stone, "#ffffff", .5), 4)),
      rope: () => at(633, 716, 1, line("M-58,8 V-18 M58,8 V-18", wood, 5), line("M-58,-16 Q0,6 58,-16 M-58,0 Q0,20 58,0", night ? "#8b82a0" : "#d9bf8c", 2.6), times(11, i => { const x = -50 + i * 10, y = 10 - (x * x) / 336; return line(`M${x},${y + 1} v-15`, night ? "#8b82a0" : "#d9bf8c", 1.2); }), times(12, i => { const x = -55 + i * 10, y = 10 - (x * x) / 336; return rect(x - 3, y, 6, 3, woodL); })) }[b.bridge]?.() || g(line("M566,724 V706 M578,728 V712 M690,722 V704 M680,728 V714", wood, 5)));

    // ---------------- the village ----------------
    const moved = b.slope === "moved";
    HOUSES.forEach(([x, y, s], i) => { if (moved && i < 3) [x, y, s] = [[1078, 762, 1.15], [1092, 830, 1.2], [1030, 838, 1.25]][i]; put(y, house(x, y, s, i)); });
    put(702, house(795, 700, 1.25, 0, { tall: 4, wall: night ? "#8c7f9f" : "#f7d9a0", roof: night ? "#38355c" : "#3f7079", bell: b.clock === "bell" })); // the school
    put(724, house(888, 716, 1.35, 1, { tall: 8, wall: white, roof: night ? "#46345c" : "#a8432f" })); // the hall
    put(727, { sundial: () => at(840, 734, 1.3, oval(0, 0, 13, 5, c.stoneS), oval(0, -2.5, 13, 5, c.stone), poly("0,-2 0,-14 9,-2", ink)), noon: () => at(838, 738, 1.2, line("M-16,6 L14,-4", red, 3), line("M14,-4 V-24", wood, 3.4)), bell: () => null }[b.clock]?.());
    put(792, at(872, 800, 1.15, oval(0, 0, 12, 5, c.stoneS), path("M-12,0 V-8 A12,5 0 0 1 12,-8 V0 A12,5 0 0 1 -12,0 Z", c.stone), oval(0, -8, 9, 3.6, ink), b.well !== "newwell" && line("M-11,-8 V-26 M11,-8 V-26", wood, 2.6), b.well !== "newwell" && poly("-16,-24 0,-36 16,-24", winter ? snowC : wood),
      b.well === "closed" && g(rect(-10, -11, 20, 4, woodL), line("M-8,-20 L8,-9 M8,-20 L-8,-9", red, 3)), b.well === "chlorine" && at(18, 0, 1, rect(-5, -13, 10, 13, white, { rx: 2 }), rect(-5, -9, 10, 4, night ? "#5a78a8" : "#2f8fb8"))));
    if (b.well === "newwell") put(676, at(1110, 668, 1.15, path("M-12,0 V-8 A12,5 0 0 1 12,-8 V0 A12,5 0 0 1 -12,0 Z", c.stone), oval(0, -8, 9, 3.6, c.waterL), line("M-11,-8 V-28 M11,-8 V-28 M-11,-19 H11", wood, 2.6), poly("-16,-26 0,-38 16,-26", winter ? snowC : red)));
    put(852, { frames: () => times(6, i => at(738 + (i % 3) * 34, 846 + Math.floor(i / 3) * 24, 1.1, poly("-13,0 -10,-11 16,-11 13,0", wood), poly("-10,-3 -8,-11 14,-11 11,-3", mix(c.waterL, "#ffffff", .3)), times(3, k => dot(-4 + k * 6, -6, 2.6, c.leafS)))),
      beds: () => times(4, i => g(line(`M724,${838 + i * 14} h92`, c.soil, 9), !winter && times(9, k => dot(730 + k * 10, 836 + i * 14, 3.4, c.leaf)))),
      homes: () => [[760, 834], [806, 826], [846, 772], [926, 782], [1000, 794], [938, 856]].map(([x, y]) => at(x, y, 1, rect(-9, -4, 18, 5, wood), !winter && times(3, k => dot(-5 + k * 5, -7, 3.6, c.leaf)))) }[b.garden]?.());
    put(790, { crocks: () => times(5, i => at(1052 + i * 13, 748 + (i % 2) * 6, 1.1, path("M-5,-12 Q-7,-4 -5,0 H5 Q7,-4 5,-12 Z", night ? "#5a628c" : "#6f8fa3"), oval(0, -12, 5.6, 2.2, white))),
      clamp: () => at(1078, 754, 1.1, path("M-34,2 Q-28,-20 0,-20 Q28,-20 34,2 Z", winter ? snowC : c.soil), line("M-18,-11 l3,9 M-4,-15 v12 M12,-13 l-3,10", night ? "#8b7f63" : "#e4bd55", 2)),
      dried: () => g(line("M960,748 Q985,760 1012,746 M1040,756 Q1062,768 1084,752", wood, 1.6), times(5, i => oval(966 + i * 10, 754 + Math.sin(i / 1.3) * 4, 3, 5, c.leaf)), times(4, i => oval(1048 + i * 10, 763 - i, 3, 5, c.leaf))) }[b.larder]?.());
    // The orchard.
    for (const [i, [x, y]] of [[1108, 792], [1160, 800], [1062, 868], [1118, 860], [1174, 872], [1010, 884]].entries()) put(y, tree(x, y, 1.25, true), i === 0 && null);
    put(886, { hives: () => times(5, i => at(1052 + i * 24, 890 - (i % 2) * 6, 1.1, rect(-7, -14, 14, 14, [white, night ? "#a58d5b" : "#f2c84b", night ? "#5a78a8" : "#7fb6cf"][i % 3]), line("M-7,-7 h14", ink, 1), rect(-9, -17, 18, 3.4, winter ? snowC : wood), rect(-3, -3, 6, 1.8, ink))),
      flowers: () => !winter && times(46, i => dot(1000 + rnd(i) * 196, 838 + rnd(i + 50) * 56, 2.2 + rnd(i + 9) * 1.2, night ? "#8c7fb5" : ["#3f6fc4", "#f2c84b", "#d8432f", "#ffffff"][i % 4])),
      brushes: () => at(1088, 868, 1.4, line("M-9,2 L-2,-38 M9,2 L2,-38 M-7,-8 h14 M-5.4,-18 h10.8 M-4,-28 h8", woodL, 2.6), person(0, -24, .95, 2)) }[b.bees]?.());
    put(612, { bowl: () => at(1142, 612, .95, times(4, i => path(`M${-42 - i * 8},${-i * 9} A${42 + i * 8},${17 + i * 4} 0 0 1 ${42 + i * 8},${-i * 9}`, "none", { stroke: i % 2 ? c.stoneS : c.stone, "stroke-width": 6 })).reverse(), oval(0, 4, 26, 8, c.path)),
      hall: () => times(7, i => g(line(`M${850 + i * 13},${682 + 4 * Math.sin(i)} v3`, ink, 1), dot(850 + i * 13, 688 + 4 * Math.sin(i), 3, [glow, red, night ? "#5a78a8" : "#2f8fb8"][i % 3]))), lake: () => null }[b.music]?.());

    // Winter's decisions, mostly about the houses themselves.
    const warm = { wool: () => HOUSES.map(([x, y, s], i) => !(moved && i < 3) && at(x + 19 * s, y - 23.5 * s, s, dot(-3, 0, 2.8, white), dot(3, 0, 2.8, white), dot(0, -2.6, 3, white))), wood: () => [[880, 640], [992, 656], [820, 770], [1060, 716], [985, 858]].map(([x, y]) => at(x, y, 1, times(6, i => dot((i % 3) * 7 + (i > 2 ? 3.5 : 0), i > 2 ? -9 : -3, 3.6, woodL, { stroke: wood, "stroke-width": 1.2 })))),
      shared: () => [[930, 655], [860, 776], [975, 798]].map(([x, y]) => g(times(4, i => person(x + i * 9, y, .95, i)))) }[b.warm]?.();
    put(706, { closed: () => at(778, 706, 1, times(4, i => rect(-14 + i * 12, -4 + (i % 2) * 3, 8, 5, [red, white, night ? "#5a78a8" : "#2f8fb8", night ? "#a58d5b" : "#f2c84b"][i]))), windows: () => at(772, 706, 1, [[-3, -26], [11, -26]].map(([x, y]) => poly(`${x},${y} ${x - 7},${y + 3} ${x - 7},${y + 12} ${x},${y + 9}`, mix(c.waterL, "#ffffff", .3))), line("M-16,-20 q-7,-3 -13,0 M-16,-12 q-7,-3 -13,0", white, 2)),
      carry: () => at(850, 724, 1, times(3, i => g(rect(-2 + i * 15, -5, 12, 5, white), dot(1 + i * 15, -6, 2.2, "#c99a78")))) }[b.school]?.());
    put(728, { clinic: () => at(935, 760, 1.2, dot(-10, -12, 24, glow, { opacity: .3 }), rect(-16, -13, 5, 6, glow), rect(-5, -13, 5, 6, glow), line("M-22,-30 v-8 M-26,-34 h8", red, 3)), hall: () => at(888, 716, 1.35, dot(-2, -14, 34, glow, { opacity: .26 }), rect(-16, -21, 5, 6, glow), rect(-5, -21, 5, 6, glow), rect(16.5, -25, 5, 6, glow)),
      share: () => HOUSES.map(([x, y, s], i) => !(moved && i < 3) && dot(x + 19 * s, y - 24 * s, 3, glow)) }[b.lights]?.());
    put(733, { press: () => at(918, 736, 1.1, rect(-9, -3, 18, 3, wood), line("M-7,-3 V-20 H7 V-3 M0,-20 V-9", wood, 2.6), rect(-5, -9, 10, 2.6, ink), rect(12, -7, 8, 7, white), line("M14,-5 h4 M14,-3 h4", ink, .8)), apprentices: () => g(person(916, 738, 1.25, 1), person(928, 739, .95, 2), person(778, 716, 1.2, 4), person(789, 717, .9, 0)),
      archive: () => at(924, 736, 1.15, rect(-10, -4, 20, 3, wood), line("M-8,-1 v5 M8,-1 v5", wood, 2), path("M-7,-5 Q-3,-9 0,-5 Q3,-9 7,-5 Z", white), dot(12, -10, 3, glow), line("M12,-7 v6", wood, 1.5)) }[b.book]?.());

    // The beacon, up beside the pass.
    const flag = { medicine: () => g(rect(4, -52, 18, 12, white), line("M13,-50 v8 M9,-46 h8", red, 2.6)), tools: () => poly("4,-52 24,-46 4,-40", night ? "#a58d5b" : "#f2c84b"), letters: () => g(rect(4, -52, 18, 12, white), line("M4,-52 L13,-45 L22,-52", ink, 1.4)) }[b.beacon]?.();
    const beacon = flag && at(800, 420, 1.15, line("M-12,0 L-5,-36 M12,0 L5,-36 M-10,-10 H10 M-8,-22 H8", wood, 3), rect(-20, -42, 40, 7, wood), times(5, i => g(i % 2 === 0 && dot(-16 + i * 8, -38.5, 8, glow, { opacity: .3 }), dot(-16 + i * 8, -38.5, 2.6, i % 2 === 0 ? glow : ink))), line("M3,-42 V-56", wood, 2), flag);

    // People out and about: more of them when the valley's doing well.
    const spots = [[826, 744], [846, 752], [864, 742], [700, 722], [742, 732], [900, 742], [980, 726], [1030, 738], [560, 722], [520, 716], [868, 830], [884, 822], [420, 700], [300, 686], [812, 740], [1080, 736], [958, 712], [880, 780], [200, 700], [770, 746]];
    if (crowd) spots.slice(0, Math.round(world.people * 2)).forEach(([x, y], i) => put(y, person(x, y, .95 + (y - 700) / 600, i)));

    items.sort((p, q) => p[0] - q[0]);
    const svg = el("svg", { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: "xMidYMid slice", class: `aim-valley ${season}${night ? " night" : ""}${still ? " still" : ""}`, "aria-hidden": "true", focusable: "false" },
      el("style", {}, `.aimv-wheel{animation:aimv-t 14s linear infinite;transform-box:fill-box;transform-origin:center}@keyframes aimv-t{to{transform:rotate(-360deg)}}.aimv-cloud{animation:aimv-c 90s ease-in-out infinite alternate}@keyframes aimv-c{to{transform:translateX(60px)}}.aimv-shimmer{animation:aimv-s 4s ease-in-out infinite alternate}@keyframes aimv-s{to{transform:translate(5px,3px)}}.aimv-fall{animation:aimv-f 16s linear infinite}@keyframes aimv-f{to{transform:translateY(900px)}}.still *{animation:none!important}@media(prefers-reduced-motion:reduce){.aimv-wheel,.aimv-cloud,.aimv-shimmer,.aimv-fall{animation:none}}`),
      el("defs", {}, el("linearGradient", { id: id + "s", x1: 0, y1: 0, x2: 0, y2: .5 }, el("stop", { offset: 0, "stop-color": c.sky[0] }), el("stop", { offset: 1, "stop-color": c.sky[1] })),
        el("radialGradient", { id: id + "h" }, el("stop", { offset: 0, "stop-color": c.sun, "stop-opacity": night ? .3 : .75 }), el("stop", { offset: 1, "stop-color": c.sun, "stop-opacity": 0 }))),
      back, beacon, forest, steep, lake, floor, road, high, slope, spring, water, lanes, river, flow, banks, fields, cool, items.map(i => i[1]), warm,
      winter && el("g", { class: "aimv-fall" }, times(90, i => dot(rnd(i) * W, -900 + rnd(i + 30) * 1800, 1.6 + rnd(i + 4) * 1.8, "#fff", { opacity: .85 }))));
    svg.aimBox = [0, 0, W, H];
    return svg;
  }

  // ---------------- the camera ----------------
  // The part of the picture that fills the frame (never past its edges), looking at one place or at all of it.
  function boxFor(svg, slot) {
    const r = svg.getBoundingClientRect(), shape = r.width && r.height ? r.width / r.height : W / H;
    let [x, y, w] = PLACES[slot] || [W / 2, H * .56, W];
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
    const set = b => { svg.aimBox = b; svg.setAttribute("viewBox", b.map(n => n.toFixed(2)).join(" ")); };
    if (!slow || still) return set(to);
    const t0 = performance.now(), ms = 1400;
    const step = t => {
      const u = Math.min(1, (t - t0) / ms), e = u < .5 ? 4 * u ** 3 : 1 - (-2 * u + 2) ** 3 / 2;
      set(from.map((n, i) => n + (to[i] - n) * e));
      if (u < 1) svg.aimFrame = requestAnimationFrame(step);
    };
    svg.aimFrame = requestAnimationFrame(step);
  }
  return { draw, look, PLACES, W, H };
})();
