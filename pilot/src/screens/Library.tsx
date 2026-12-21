// The library (handoff §7): cases you've studied, concepts, the sources behind the content, your
// notes and your reports.
import { useState } from "react";
import type { LibraryView } from "../../server/dto.ts";
import { CaseBody } from "./Flight.tsx";
import { Sources, fmtDate, useApp, useView } from "../ui.tsx";

export function Library() {
  const { server, bump } = useApp();
  const { data: lib, error } = useView<LibraryView>(() => server.library());
  const [note, setNote] = useState("");
  if (error) return <div className="band"><p className="error" role="alert">{error}</p></div>;
  if (!lib) return <div className="band"><p role="status">Loading…</p></div>;

  return (
    <div className="library">
      <section className="band" aria-labelledby="lib-h">
        <h1 id="lib-h">Library</h1>
        <h2 className="section-h">Cases</h2>
        {lib.cases.length === 0 ? (
          <p className="empty">Cases appear here after you meet them in the story. Save one by writing a short reflection on it.</p>
        ) : (
          <ul className="cases">
            {lib.cases.map(c => (
              <li key={c.id} className="card">
                <details>
                  <summary>
                    <b>{c.title}</b> <span className="chip">{c.kind === "composite" ? "Illustrative composite" : c.kind}</span>
                    <span className="chip muted">{c.state === "saved" ? "Saved" : c.state === "bookmarked" ? "Bookmarked" : "Seen"}</span>
                  </summary>
                  <div className="more-body">
                    <CaseBody c={c} revealAll />
                    {c.reflected && <p className="note"><b>Your reflection:</b> {c.reflected}</p>}
                  </div>
                </details>
                <button className="btn small ghost" onClick={async () => { await server.bookmarkCase(c.id, !c.bookmarked); bump(); }}>
                  {c.bookmarked ? "Remove bookmark" : "Bookmark"}
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      {lib.weak.length > 0 && (
        <section className="band alt" aria-labelledby="weak-h">
          <h2 id="weak-h" className="section-h">Concepts to strengthen</h2>
          <ul className="plain">{lib.weak.map(o => <li key={o.id}><b>{o.title}</b> <span className="muted small">· {o.needsReview ? "needs review" : `at ${o.levelName || "no level"}, target ${o.requiredName}`}</span></li>)}</ul>
        </section>
      )}

      <section className="band" aria-labelledby="con-h">
        <h2 id="con-h" className="section-h">Concepts in this release</h2>
        <ul className="concepts">
          {lib.concepts.map(o => (
            <li key={o.id} className="card">
              <b>{o.title}</b>
              <p className="muted small">{o.domain} · ACS {o.acs.join(", ")}{o.cfr.length ? ` · ${o.cfr.join(", ")}` : ""}</p>
              <Sources list={o.sources} title="Read more" />
            </li>
          ))}
        </ul>
      </section>

      <section className="band alt" aria-labelledby="src-h">
        <h2 id="src-h" className="section-h">Sources</h2>
        <p className="muted small">Every question cites these. A citation marked "not yet verified" is waiting for a reviewer to check the exact passage against the current edition.</p>
        <Sources list={lib.sources} title="" />
      </section>

      <section className="band" aria-labelledby="notes-h">
        <h2 id="notes-h" className="section-h">Your notes</h2>
        <form className="row" onSubmit={async e => { e.preventDefault(); if (!note.trim()) return; await server.addNote("general", note); setNote(""); bump(); }}>
          <label htmlFor="note-t" className="sr">New note</label>
          <input id="note-t" type="text" value={note} onChange={e => setNote(e.target.value)} placeholder="Something to remember…" />
          <button className="btn" type="submit" disabled={!note.trim()}>Add note</button>
        </form>
        {lib.notes.length > 0 && <ul className="plain">{lib.notes.map(n => <li key={n.id}>{n.text} <span className="muted small">· {fmtDate(n.at)}</span></li>)}</ul>}
      </section>

      {lib.issues.length > 0 && (
        <section className="band alt" aria-labelledby="iss-h">
          <h2 id="iss-h" className="section-h">Reports</h2>
          <ul className="plain">
            {lib.issues.map(i => (
              <li key={i.id}><span className="chip muted">{i.flaggedBy === "learner" ? "You" : "Grader"}</span> {i.target}: {i.text} <span className="muted small">· {fmtDate(i.at)}</span></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
