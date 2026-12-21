// First run (handoff §7): what this app is and isn't, then three quick choices.
import { useState } from "react";
import type { Profile } from "../../engine/types.ts";
import { RELEASE } from "../../content/release.ts";
import { SceneArt } from "../SceneArt.tsx";
import { useApp } from "../ui.tsx";

const BOUNDARIES = [
  "This is ground study at home. Never use it in the airplane or rely on it in flight.",
  "The content is a draft that a certified flight instructor hasn't reviewed yet. It's not an FAA-approved course, and it can't guarantee a test result or give an endorsement.",
  "Numbers for the Aim Trainer are made up for practice. For a real airplane, use its POH/AFM and your instructor."
];

export function Onboarding({ onDone }: { onDone: () => void }) {
  const { server, go, setStoryId } = useApp();
  const [accepted, setAccepted] = useState(false);
  const [role, setRole] = useState<Profile["role"]>("student");
  const [fam, setFam] = useState<Profile["familiarity"]>("some");
  const [mode, setMode] = useState<Profile["mode"]>("mixed");
  const [busy, setBusy] = useState(false);
  const ramp = RELEASE.scenes[0].art;

  const start = async () => {
    setBusy(true);
    await server.saveProfile({ role, familiarity: fam, mode, aircraft: RELEASE.aircraft.id, boundariesAccepted: new Date().toISOString() });
    const v = await server.startSession({ chapterId: "ch06" });
    setStoryId(v.id);
    onDone();
    go("flight");
  };

  return (
    <div className="onboard">
      <section className="hero-band">
        <SceneArt art={ramp} className="hero" decorative />
        <div className="hero-copy band-in">
          <p className="kicker">Private pilot ground knowledge · Draft</p>
          <h1>Learn it by flying it.</h1>
          <p className="lede">Make the decisions a private pilot makes, see where each one leads, explain why, and come back to what you missed until it sticks.</p>
        </div>
      </section>
      <form className="band stack narrow" onSubmit={e => { e.preventDefault(); if (accepted) void start(); }}>
        <fieldset className="card">
          <legend><h2>Before you start</h2></legend>
          <ul className="bounds">{BOUNDARIES.map((b, i) => <li key={i}>{b}</li>)}</ul>
          <label className="check strong">
            <input type="checkbox" checked={accepted} onChange={e => setAccepted(e.target.checked)} />
            <span>I understand</span>
          </label>
        </fieldset>

        <fieldset className="card">
          <legend><h2>About you</h2></legend>
          <Choice name="role" value={role} set={setRole} options={[["student", "Working toward a private certificate"], ["refresher", "Already a pilot, refreshing"]]} />
          <h3 className="small-h">How much ground school have you done?</h3>
          <Choice name="fam" value={fam} set={setFam} options={[["new", "Just starting"], ["some", "Some lessons or reading"], ["experienced", "Most of it"]]} />
        </fieldset>

        <fieldset className="card">
          <legend><h2>How do you want to answer?</h2></legend>
          <p className="muted small">You can switch on any question before you submit.</p>
          <Choice name="mode" value={mode} set={setMode} options={[
            ["mixed", "Mix: options first, then typing as you improve"],
            ["choice", "Mostly choose from options"],
            ["typed", "Mostly type answers in my own words"]
          ]} />
        </fieldset>

        <div className="row">
          <button type="submit" className="btn primary big" disabled={!accepted || busy}>{busy ? "Opening…" : "Start Chapter 6: Cross-country"}</button>
        </div>
        {!accepted && <p className="muted small">Tick “I understand” to start.</p>}
        <p className="fine">Chapters 1–5 aren't in this release. Chapter 6 assumes you've had a few lessons.</p>
      </form>
    </div>
  );
}

function Choice<T extends string>({ name, value, set, options }: { name: string; value: T; set: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="choices" role="radiogroup">
      {options.map(([v, label]) => (
        <label key={v} className={`option ${value === v ? "on" : ""}`}>
          <input type="radio" name={name} value={v} checked={value === v} onChange={() => set(v)} />
          <span className="opt-text">{label}</span>
        </label>
      ))}
    </div>
  );
}
