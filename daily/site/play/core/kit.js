// Aim Daily: how lessons are written down.
//
// A unit (a technology, a council question or a season's last chapter) has parts; each part is one challenge:
//   { title, who, scene[], m, h, c, choose? }   m, h, c: middle school, high school, college
//   Each level is [idea, question] when the part teaches something, or just a question.
//   idea(name, the question it answers, a short answer, a YouTube search, [article title, Wikipedia path])
// Questions:
//   N(values, given, question, answer(p), unit, working(p, answer, F), { tol, whole }) a number, with a fresh set of
//     values each time it comes back. given, question and working can use the values; F writes a number neatly.
//   P(question, right, [[wrong, why not], …], working, given?)   pick one
//   O(question, steps in order, working)                         put in order
//   D(values, given, question, answer(p), { min, max, start, tol, drawing }, working)   set an angle by hand
self.AimKit = (() => {
  const F = x => (x = +x.toPrecision(10), (Math.abs(x) >= 1000 ? Math.round(x).toLocaleString("en-US") : String(+x.toPrecision(4))).replace("-", "−"));
  const idea = (name, q, text, search, read) => ({ name, q, text, search, read });
  const N = (v, given, q, f, unit, why, more = {}) => ({ kind: "number", v, given, q, f, unit, why, ...more });
  const P = (q, ok, no, why, given) => ({ kind: "pick", q, options: [{ t: ok, ok: true }, ...no.map(([t, note]) => ({ t, note }))], why, given });
  const O = (q, items, why, given) => ({ kind: "order", q, items, why, given });
  const D = (v, given, q, f, dial, why) => ({ kind: "dial", v, given, q, f, dial, why, unit: "°" });
  const rad = Math.PI / 180, sin = a => Math.sin(a * rad), cos = a => Math.cos(a * rad), tan = a => Math.tan(a * rad);
  return { F, idea, N, P, O, D, sin, cos, tan };
})();
