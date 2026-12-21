// Home and the journey (handoff §7): where you are, what's next, and the three separate progress
// measures. Chapters not in this release are shown as planned, never as playable.
import { useState } from "react";
import type { ChapterCard, HomeView } from "../../server/dto.ts";
import { SceneArt } from "../SceneArt.tsx";
import { ProgressTrio, useApp, useView } from "../ui.tsx";

const PHASE_WORD: Record<string, string> = {
  scene: "at the scene briefing", question: "at a question", outcome: "seeing an outcome", reflection: "explaining your thinking",
  feedback: "in a debrief", case: "reading a case", checkpoint: "at a checkpoint", complete: "done"
};

export function Home() {
  const { server, go, setStoryId, grading, announce, bump } = useApp();
  const { data: h, error } = useView<HomeView>(() => server.home());
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  if (error) return <div className="band"><p className="error" role="alert">{error}</p></div>;
  if (!h) return <div className="band"><p role="status">Loading…</p></div>;

  const ch = h.chapters.find(c => c.state === "current") ?? h.chapters.find(c => c.state === "open") ?? h.chapters.find(c => c.state === "complete")!;
  const start = async (sceneId?: string) => {
    setBusy("Opening…"); setErr(null);
    try {
      const v = await server.startSession({ chapterId: ch.id, ...(sceneId ? { sceneId } : {}) });
      setStoryId(v.id);
      go("flight");
    } catch (e) { setErr((e as Error).message); } finally { setBusy(null); }
  };
  const grade = async () => {
    setBusy("Grading…");
    try {
      const r = await server.processPending();
      announce(r.graded ? `Graded ${r.graded}. ${r.left ? `${r.left} still waiting.` : "Nothing left waiting."}` : "Couldn't grade right now. Your answers stay saved.");
      bump();
    } finally { setBusy(null); }
  };
  const resumeHere = h.resume && h.resume.chapter === ch.title;
  const upNext = ch.scenes.find(s => s.state === "open");
  const art = ch.art;

  return (
    <div className="home">
      <section className="hero-band" aria-labelledby="home-h">
        <SceneArt art={art} className="hero" decorative />
        <div className="hero-copy band-in">
          <p className="kicker">Chapter {ch.number} · {ch.themes}</p>
          <h1 id="home-h">{ch.title}</h1>
          <p className="lede">{ch.blurb}</p>
          {err && <p className="error" role="alert">{err}</p>}
          <div className="row">
            {resumeHere ? (
              <button className="btn primary" disabled={!!busy} onClick={() => { setStoryId(h.resume!.sessionId); go("flight"); }}>
                Continue: {h.resume!.scene}
              </button>
            ) : ch.state === "complete" ? (
              <button className="btn primary" disabled={!!busy} onClick={() => start(ch.scenes[0].id)}>Fly it again</button>
            ) : (
              <button className="btn primary" disabled={!!busy} onClick={() => start()}>{ch.progress.done ? `Continue: ${upNext?.title ?? ""}` : `Start chapter ${ch.number}`}</button>
            )}
            <button className="btn ghost" onClick={() => go("review")}>Review{h.reviewDue ? ` · ${h.reviewDue} due` : ""}</button>
          </div>
          {resumeHere && <p className="muted small">You were {PHASE_WORD[h.resume!.phase]} in “{h.resume!.scene}”. Everything is saved.</p>}
        </div>
      </section>

      {h.pendingGrades > 0 && (
        <div className="band slim">
          <div className="note row spread">
            <span>{h.pendingGrades} {h.pendingGrades === 1 ? "answer is" : "answers are"} waiting for a grade. They count toward mastery only once graded.</span>
            {grading === "ready" && <button className="btn small" disabled={!!busy} onClick={grade}>{busy ?? "Grade now"}</button>}
          </div>
        </div>
      )}

      <section className="band" aria-labelledby="prog-h">
        <h2 id="prog-h" className="section-h">Your progress</h2>
        <ProgressTrio ind={h.indicators} />
      </section>

      <section className="band alt" aria-labelledby="journey-h">
        <h2 id="journey-h" className="section-h">The journey</h2>
        <p className="muted">Ten chapters from first lesson to checkride. This release has one playable chapter; the rest are planned.</p>
        <ol className="journey">
          {h.chapters.map(c => <ChapterRow key={c.id} c={c} open={c.id === ch.id} busy={!!busy} onScene={id => start(id)} />)}
        </ol>
      </section>

      <section className="band slim" aria-label="About this release">
        <p className="fine">{h.notice} The {h.aircraft.name} is a stand-in: {h.aircraft.notice}</p>
      </section>
    </div>
  );
}

function ChapterRow({ c, open, busy, onScene }: { c: ChapterCard; open: boolean; busy: boolean; onScene: (id: string) => void }) {
  const label = c.state === "planned" ? "Planned" : c.state === "complete" ? "Complete" : c.state === "current" ? "In progress" : c.state === "locked" ? "Locked" : "Open";
  return (
    <li className={`ch ${c.state}`}>
      <div className="ch-head">
        <span className="ch-num" aria-hidden="true">{c.number}</span>
        <div className="ch-title">
          <b>{c.title}</b>
          <span className="muted small">{c.themes}</span>
        </div>
        <span className={`chip ${c.state}`}>{label}{c.state !== "planned" ? ` · ${c.progress.done}/${c.progress.total}` : ""}</span>
      </div>
      {open && c.state !== "planned" && (
        <>
          {c.prerequisites.length > 0 && (
            <p className="muted small">Builds on {c.prerequisites.map(p => p.title).join(", ")}, which isn't in this release yet. It assumes you've had a few lessons.</p>
          )}
          <ol className="scenes">
            {c.scenes.map((s, i) => (
              <li key={s.id} className={s.state}>
                <button type="button" className="scene-btn" disabled={s.state === "locked" || busy} onClick={() => onScene(s.id)}
                  aria-label={`Scene ${i + 1}: ${s.title}. ${s.state === "done" ? "Done. Fly again." : s.state === "open" ? "Open." : s.lockedBy ?? "Locked."}`}>
                  <span className="dot" aria-hidden="true">{s.state === "done" ? "✓" : i + 1}</span>
                  <span>{s.title}</span>
                  {s.state === "locked" && <span className="muted small">Locked</span>}
                </button>
              </li>
            ))}
          </ol>
        </>
      )}
      {c.state === "planned" && <p className="muted small">{c.blurb} Not in this release.</p>}
    </li>
  );
}
