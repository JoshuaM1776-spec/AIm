// Progress and review (handoff §9): what's due and why, every objective's evidence level against
// its target, and what this release leaves out. Reviewing never moves your place in the story.
import { useState } from "react";
import type { ReviewView } from "../../server/dto.ts";
import { ProgressTrio, fmtDate, useApp, useView } from "../ui.tsx";

export function Review() {
  const { server, go, setPracticeId } = useApp();
  const { data: r, error } = useView<ReviewView>(() => server.review());
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  if (error) return <div className="band"><p className="error" role="alert">{error}</p></div>;
  if (!r) return <div className="band"><p role="status">Loading…</p></div>;

  const start = async (objective?: string) => {
    setBusy(true); setErr(null);
    try {
      const v = await server.startReview(objective ? { objective } : {});
      setPracticeId(v.id);
      go("practice");
    } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };

  return (
    <div className="review">
      <section className="band" aria-labelledby="rev-h">
        <h1 id="rev-h">Review</h1>
        <p className="lede">Short sessions on what's due. Spacing grows as you answer on your own: 1, 3, 7, 14, then 30 days.</p>
        {err && <p className="error" role="alert">{err}</p>}
        <div className="row">
          {r.open ? (
            <button className="btn primary" onClick={() => { setPracticeId(r.open!.sessionId); go("practice"); }}>Resume review · question {r.open.index} of {r.open.total}</button>
          ) : (
            <button className="btn primary" disabled={busy || !r.due.length} onClick={() => start()}>{r.due.length ? `Start review · ${Math.min(r.due.length, 5)} questions` : "Nothing due right now"}</button>
          )}
        </div>
        {r.due.length > 0 && (
          <ul className="due">
            {r.due.map(d => (
              <li key={d.objective}>
                <b>{d.title}</b>
                <span className="chip">{d.reason}</span>
                <span className="muted small">{d.mode === "typed" ? "Type the answer" : d.mode === "numeric" ? "Work the number" : "Choose an option"}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="band alt" aria-labelledby="ind-h">
        <h2 id="ind-h" className="section-h">Three separate measures</h2>
        <ProgressTrio ind={r.indicators} />
      </section>

      <section className="band" aria-labelledby="obj-h">
        <h2 id="obj-h" className="section-h">Objectives in this release</h2>
        <p className="muted small">Levels: 1 Recognition (chose it), 2 Recall (produced it), 3 Understanding (explained why), 4 Application (used it somewhere new). Hints, retries and guesses don't count.</p>
        <div className="scroll">
          <table className="stacked objectives">
            <thead><tr><th>Objective</th><th>Evidence</th><th>Target</th><th>Status</th><th><span className="sr">Practice</span></th></tr></thead>
            <tbody>
              {r.objectives.map(o => (
                <tr key={o.id}>
                  <td data-l="Objective"><b>{o.title}</b><br /><span className="muted small">ACS {o.acs.join(", ")}{o.cfr.length ? ` · ${o.cfr.join(", ")}` : ""}</span></td>
                  <td data-l="Evidence">
                    <span className="lv" role="img" aria-label={`Level ${o.level} of 4`}>{[1, 2, 3, 4].map(n => <i key={n} className={n <= o.level ? "on" : n <= o.required ? "need" : ""} />)}</span>
                    {o.level ? ` ${o.levelName}` : " None yet"}
                  </td>
                  <td data-l="Target">{o.requiredName}</td>
                  <td data-l="Status">
                    {o.needsReview ? <span className="chip warn">Needs review</span>
                      : o.meets ? <span className="chip ok">Meets target</span>
                      : o.assessed ? <span className="chip">Building</span>
                      : <span className="chip muted">Not assessed</span>}
                    {o.dueAt && !o.needsReview && <span className="muted small"> {o.due ? (o.overdue ? "Overdue" : "Due now") : `Next ${fmtDate(o.dueAt)}`}</span>}
                    {o.lastMisconception && <span className="muted small"><br />Last slip: {o.lastMisconception}</span>}
                  </td>
                  <td data-l=""><button className="btn small ghost" disabled={busy} onClick={() => start(o.id)}>Practise</button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="band alt" aria-labelledby="oos-h">
        <h2 id="oos-h" className="section-h">Not covered in this release</h2>
        <ul className="plain">{r.outOfScope.map((o, i) => <li key={i}><b>{o.title}.</b> <span className="muted">{o.reason}</span></li>)}</ul>
      </section>

      {r.recent.length > 0 && (
        <section className="band" aria-labelledby="rec-h">
          <h2 id="rec-h" className="section-h">Recent answers</h2>
          <ul className="recent">
            {r.recent.map((a, i) => (
              <li key={i}>
                <span className={`verdict ${a.verdict}`}>{a.verdict === "pending" ? "Waiting" : a.verdict === "correct" ? "Correct" : a.verdict === "partial" ? "Partly" : a.verdict === "uncertain" ? "Flagged" : "Missed"}</span>
                <span className="recent-q">{a.item}</span>
                <span className="muted small">{a.context} · {a.mode} · {fmtDate(a.at)}</span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
