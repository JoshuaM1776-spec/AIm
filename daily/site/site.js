// Aim Daily's website: the pictures (drawn by the same code as the app) and the filter example.
{
  const E = AimEngine, V = AimValley, $ = id => document.getElementById(id), dark = matchMedia("(prefers-color-scheme: dark)");
  let mine = null;
  try { mine = E.tidy(JSON.parse(localStorage.getItem("aimCampaign"))); } catch {}
  const world = (b, extra) => ({ water: 6, food: 6, power: 6, people: 6, ...extra, built: b });
  const figure = (svg, title, text) => { const f = document.createElement("figure"), c = document.createElement("figcaption"), b = document.createElement("b"), t = document.createElement("span"); b.textContent = title; t.textContent = text; c.append(b, t); f.append(svg, c); return f; };

  const pictures = [];
  function draw() {
    const night = dark.matches, season = "spring";
    pictures.length = 0;
    // The visitor's own valley if they have one; otherwise the first morning of spring.
    const hero = V.draw(mine?.log.length ? mine.world : E.fresh("site").world, { season, night });
    $("hero").replaceChildren(hero);
    pictures.push([hero, null]);

    const says = { truss: "Up in three weeks. Some of it's cracked by morning, but triangles share a load.", arch: "Two months of hauling stone. The trunk hardly leaves a mark.", rope: "Up by tomorrow night, on foot only. It wraps itself around the tree like string around a parcel." };
    $("bridges").replaceChildren(...E.unit("bridge").parts.at(-1).choose.options.map(o => { const s = V.draw(world({ bridge: o.id }), { season, night, still: true }); pictures.push([s, "bridge"]); return figure(s, o.label, says[o.id]); }));

    const steps = [["The first morning", "The river took the bridge, and the road's been gone since autumn.", {}, 4],
      ["A few weeks in", "People can cross, there's water at seven in the morning, and the soil gets a rest.", { bridge: "truss", water: "tank", fields: "rotation" }, 5],
      ["Getting somewhere", "A clock, a crane, a map, and a council that can say no.", { clock: "bell", hoist: "crane", survey: "cairns", well: "newwell", garden: "frames", hall: "council" }, 7],
      ["The end of spring", "The flood went by, and the road crew came over the pass.", { hoist: "tackle", kiln: "mill", signal: "arms", river: "levee", granary: "staddle", chest: "share", road: "high" }, 9]];
    let so = {};
    $("spring").replaceChildren(...steps.map(([title, text, add, people]) => { so = { ...so, ...add }; const s = V.draw(world(so, { people }), { season, night, still: true }); pictures.push([s, null]); return figure(s, title, text); }));
    fit();
  }
  const fit = () => pictures.forEach(([s, slot]) => V.look(s, slot));
  draw();
  addEventListener("resize", fit);
  dark.addEventListener("change", draw);

  $("levels").replaceChildren(...E.LEVELS.map(l => { const d = document.createElement("div"), t = document.createElement("dt"), x = document.createElement("dd"), q = E.ask(E.questionAt("bridge.0", l)); t.textContent = AimYear.levels[E.LEVEL_KEYS[l]].name; x.textContent = `${q.given} ${q.q}`; d.append(t, x); return d; }));

  if (mine?.begun) $("play").textContent = "Carry on in your valley";
  if (self.AIM_SITE?.linked) $("carry").textContent = "Already playing here? The extension picks up your valley the next time you open this page.";

  // The example: the extension's own word match, on made-up titles.
  const rows = [["Why triangles are the strongest shape", "#5f8ea3"], ["Ranking every sandwich in the city", "#b9794d"], ["Truss bridges, explained with craft sticks", "#58755c"], ["I spent 24 hours in a tiny car", "#806a80"], ["What makes a structure rigid?", "#8a7a66"]];
  const list = () => {
    const on = $("filter").checked, keep = rows.filter(([t]) => !on || E.onTopic(t, [E.ideaAt("bridge.0", "m")])), gone = rows.length - keep.length;
    $("results").replaceChildren(...keep.map(([t, c]) => { const li = document.createElement("li"), i = document.createElement("i"), b = document.createElement("span"); i.style.background = c; b.textContent = t; li.append(i, b); return li; }));
    if (gone) { const li = document.createElement("li"); li.className = "hidden"; li.textContent = `${gone} results that aren't about triangles are hidden.`; $("results").append(li); }
  };
  $("filter").addEventListener("change", list);
  list();
}
