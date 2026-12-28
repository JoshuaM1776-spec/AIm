// Aim Daily's website: the pictures (drawn by the same code as the app) and the filter example.
{
  const E = AimEngine, V = AimValley, $ = id => document.getElementById(id), dark = matchMedia("(prefers-color-scheme: dark)");
  let mine = null;
  try { mine = E.tidy(JSON.parse(localStorage.getItem("aimDaily"))); } catch {}
  const built = pick => Object.fromEntries(E.days().map(pick).filter(Boolean));
  const world = (b, extra) => ({ water: 6, food: 6, power: 6, people: 6, ...extra, built: b });
  const figure = (svg, title, text) => { const f = document.createElement("figure"), c = document.createElement("figcaption"), b = document.createElement("b"), t = document.createElement("span"); b.textContent = title; t.textContent = text; c.append(b, t); f.append(svg, c); return f; };

  const pictures = [];
  function draw() {
    const night = dark.matches, d = mine && E.nextDay(mine);
    pictures.length = 0;
    // The visitor's own valley if they have one; otherwise the first morning of spring.
    const hero = V.draw(mine?.log.length ? mine.world : E.fresh("site").world, { season: (d || (mine ? E.days().at(-1) : E.days()[0])).season, night });
    $("hero").replaceChildren(hero);
    pictures.push([hero, null]);

    const day = E.dayById("bridge"), flood = E.dayById("flood"), says = { truss: "Up in three weeks. In the flood a tree trunk cracks a brace, and the other triangles hold.", arch: "Two months of hauling stone, and a thinner planting. In the flood it doesn't move.", rope: "Up by tomorrow night, on foot only. The flood takes it, and Tomas strings another." };
    $("bridges").replaceChildren(...day.decide.options.map(o => { const s = V.draw(world({ bridge: o.id, river: flood.decide.options[0].id }), { season: "spring", night, still: true }); pictures.push([s, "bridge"]); return figure(s, o.label, says[o.id]); }));

    const upTo = season => built(x => E.SEASONS.indexOf(x.season) <= E.SEASONS.indexOf(season) && x.id !== "pass" && [x.slot, x.decide.options[E.number(x.id) % 3].id]);
    const seasons = { spring: "Meltwater, a sick well, and what to plant.", summer: "Fire weather, forty stubborn apple trees, and midsummer night.", autumn: "Counting the harvest, nine days of rain, and lights beyond the pass.", winter: "Thin ice, a fever at school, and the longest night." };
    $("seasons").replaceChildren(...E.SEASONS.map(k => { const s = V.draw(world(upTo(k)), { season: k, night, still: true }); pictures.push([s, null]); return figure(s, k[0].toUpperCase() + k.slice(1), seasons[k]); }));
    fit();
  }
  const fit = () => pictures.forEach(([s, slot]) => V.look(s, slot));
  draw();
  addEventListener("resize", fit);
  dark.addEventListener("change", draw);

  if (mine?.log.length || mine?.now) $("play").textContent = "Carry on in your valley";
  if (self.AIM_SITE?.linked) $("carry").textContent = "Already playing here? The extension picks up your valley the next time you open this page.";

  // The example: the extension's own word match, on made-up titles.
  const rows = [["Why triangles are the strongest shape", "#2b8fbd"], ["Ranking every sandwich in the city", "#d9692b"], ["Truss bridges, explained with craft sticks", "#23704a"], ["I spent 24 hours in a tiny car", "#7c4f7f"], ["What makes a structure rigid?", "#3f7079"]];
  const list = () => {
    const day = E.dayById("bridge"), on = $("filter").checked, keep = rows.filter(([t]) => !on || E.onTopic(t, day)), gone = rows.length - keep.length;
    $("results").replaceChildren(...keep.map(([t, c]) => { const li = document.createElement("li"), i = document.createElement("i"), b = document.createElement("span"); i.style.background = c; b.textContent = t; li.append(i, b); return li; }));
    if (gone) { const li = document.createElement("li"); li.className = "hidden"; li.textContent = `${gone} results that aren't about today's topics are hidden.`; $("results").append(li); }
  };
  $("filter").addEventListener("change", list);
  list();
}
