// Aim Daily: one place that reads and writes the valley. The same code runs over chrome.storage (in the
// extension's background, its only writer) and over localStorage (on the website, when the extension
// isn't there). Requests are handled one at a time, so two tabs can't undo each other.
self.makeAimStore = ({ read, write, clock = () => Date.now() }) => {
  const E = self.AimEngine;
  let line = Promise.resolve();
  const at = () => { const now = clock(); return { now, today: E.dateOf(now) }; };
  const load = async () => E.tidy(await read()) || E.fresh(Math.random().toString(36).slice(2, 10));
  const handle = async m => {
    const s = await load();
    if (m.do === "get") return { state: s };
    if (m.do === "youtube") return { view: E.youtube(s, at()) };
    if (m.do === "offer") { // the website's own valley, the first time it meets the extension's
      const theirs = E.tidy(m.state), keep = E.further(s, theirs);
      if (keep === s) return { state: s };
      await write(keep);
      return { state: keep, took: true };
    }
    const r = E.act(s, m, at());
    if (r.state !== s) await write(r.state);
    return r;
  };
  return m => { const r = line.then(() => handle(m)); line = r.catch(() => {}); return r; };
};
