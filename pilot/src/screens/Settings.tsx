// Settings: answer preference, where your data lives, export and delete, and the boundaries.
import { useState } from "react";
import type { HomeView } from "../../server/dto.ts";
import type { Profile } from "../../engine/types.ts";
import { RELEASE } from "../../content/release.ts";
import { useApp, useView } from "../ui.tsx";

export function Settings({ onDeleted }: { onDeleted: () => void }) {
  const { server, storeName, where, grading, synced, bump, announce } = useApp();
  const { data: h } = useView<HomeView>(() => server.home());
  const [confirm, setConfirm] = useState(false);
  const [copied, setCopied] = useState(false);
  const [dump, setDump] = useState<string | null>(null);
  if (!h?.profile) return <div className="band"><p role="status">Loading…</p></div>;
  const p = h.profile;

  const setMode = async (mode: Profile["mode"]) => {
    await server.saveProfile({ ...p, mode });
    bump();
    announce("Saved.");
  };
  const exportData = async () => {
    const json = await server.exportData();
    try {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([json], { type: "application/json" }));
      a.download = `aim-pilot-${new Date().toLocaleDateString("en-CA")}.json`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    } catch { /* downloads blocked here: copying still works */ }
  };
  const copyData = async () => {
    try { await navigator.clipboard.writeText(await server.exportData()); setCopied(true); } catch { setCopied(false); announce("Copying isn't allowed here. Use Download instead."); }
  };

  return (
    <div className="settings">
      <section className="band narrow stack" aria-labelledby="set-h">
        <h1 id="set-h">Settings</h1>

        <div className="card">
          <h2>Answering</h2>
          <div className="choices" role="radiogroup" aria-label="Preferred answer mode">
            {([["mixed", "Mix: options first, typing as you improve"], ["choice", "Mostly choose from options"], ["typed", "Mostly type answers"]] as [Profile["mode"], string][]).map(([m, label]) => (
              <label key={m} className={`option ${p.mode === m ? "on" : ""}`}>
                <input type="radio" name="pref-mode" checked={p.mode === m} onChange={() => setMode(m)} />
                <span className="opt-text">{label}</span>
              </label>
            ))}
          </div>
          <p className="muted small">
            Grading of typed answers and explanations: {grading === "ready" ? "Claude, against each question's reviewed answer key and rubric. You'll be asked once to allow it." : grading === "waiting" ? "connecting…" : "not available here. Typed answers are matched to reviewed answer patterns or to the option you pick as closest; explanations wait until they can be graded."}
          </p>
        </div>

        <div className="card">
          <h2>Your data</h2>
          <p>Saved {storeName === "your Claude account" ? "privately to your Claude account for this app, with a copy on this device" : "on this device only"}.{where === "artifact" && synced === false ? " The last change hasn't reached your account yet; it's safe on this device and will sync." : ""}</p>
          <div className="row">
            {where === "standalone" && <button className="btn" onClick={exportData}>Download my data</button>}
            <button className={`btn ${where === "standalone" ? "ghost" : ""}`} onClick={copyData}>{copied ? "Copied" : "Copy my data as JSON"}</button>
            <button className="btn ghost" onClick={async () => setDump(dump ? null : await server.exportData())}>{dump ? "Hide" : "Show as text"}</button>
          </div>
          {dump && <><label htmlFor="dump" className="sr">Your data as JSON</label><textarea id="dump" readOnly rows={8} value={dump} onFocus={e => e.currentTarget.select()} /></>}
          {!confirm ? (
            <button className="btn danger-ghost" onClick={() => setConfirm(true)}>Delete all my data…</button>
          ) : (
            <div className="confirm" role="alertdialog" aria-labelledby="del-h">
              <p id="del-h"><b>Delete everything?</b> Your answers, explanations, progress, notes and saved cases go, here and in your account. This can't be undone.</p>
              <div className="row">
                <button className="btn danger" onClick={async () => { await server.deleteData(); onDeleted(); }}>Delete everything</button>
                <button className="btn ghost" onClick={() => setConfirm(false)}>Keep my data</button>
              </div>
            </div>
          )}
        </div>

        <div className="card">
          <h2>About this release</h2>
          <ul className="bounds">
            <li>{RELEASE.notice}</li>
            <li>Ground study only. Never use this app in the airplane or rely on it in flight.</li>
            <li>No pass guarantee and no endorsement. Only an authorized instructor can endorse you for the knowledge test.</li>
            <li>The {RELEASE.aircraft.name} is fictional. {RELEASE.aircraft.notice}</li>
            <li>Places, airports and weather stations in the story are fictional. Cases marked "illustrative composite" are teaching stories, not real events.</li>
            <li>AI never decides your mastery. It grades typed answers and explanations against reviewed keys and rubrics, and fixed rules turn grades into evidence.</li>
          </ul>
          <p className="muted small">Content release {RELEASE.id}.</p>
        </div>
      </section>
    </div>
  );
}
