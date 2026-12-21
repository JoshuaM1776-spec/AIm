// The learning loop (handoff §3, §11): Encounter → Decide → Experience → Explain → Debrief →
// Connect → Reapply. The server decides every next state; this screen renders the view it gets.
import { useEffect, useMemo, useRef, useState } from "react";
import type { AnswerMode, Confidence } from "../../engine/types.ts";
import type { CaseView, CheckpointView, EvaluationView, FeedbackView, ItemView, MappingView, OutcomeView, ReflectionView, SessionView } from "../../server/dto.ts";
import { SceneArt } from "../SceneArt.tsx";
import { Collapsible, ReportIssue, Sources, newKey, useApp, useFocusHeading } from "../ui.tsx";

export function Loop({ sessionId }: { sessionId: string }) {
  const { server, bump, announce } = useApp();
  const [v, setV] = useState<SessionView | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    server.view(sessionId).then(x => live && setV(x), (e: Error) => live && setErr(e.message));
    return () => { live = false; };
  }, [server, sessionId]);

  const screenKey = v ? `${v.phase}:${v.item?.id ?? ""}:${v.item?.attemptNo ?? ""}:${v.mapping?.attemptId ?? ""}:${v.reflection?.tryNo ?? ""}:${v.reflection?.pending ?? ""}` : "";
  const heading = useFocusHeading<HTMLHeadingElement>(screenKey);
  useEffect(() => { if (screenKey) window.scrollTo({ top: 0 }); }, [screenKey]);

  const act = async (label: string, fn: () => Promise<SessionView>) => {
    if (busy) return;
    setBusy(label);
    setErr(null);
    announce(label);
    try {
      const next = await fn();
      setV(next);
      bump();
    } catch (e) {
      setErr((e as Error).message || "Something went wrong. Your work is saved; try again.");
    } finally {
      setBusy(null);
    }
  };

  if (err && !v) return <div className="band"><p className="error" role="alert">{err}</p></div>;
  if (!v) return <div className="band"><p role="status">Loading…</p></div>;

  const p = { v, busy, act, heading };
  return (
    <div className={`loop phase-${v.phase}`}>
      <Steps v={v} />
      {err && <p className="error band-in" role="alert">{err}</p>}
      {v.phase === "scene" && <ScenePanel {...p} />}
      {v.phase === "question" && v.mapping && <MappingPanel {...p} m={v.mapping} />}
      {v.phase === "question" && v.item && <QuestionPanel key={`${v.item.id}:${v.item.attemptNo}`} {...p} item={v.item} />}
      {v.phase === "outcome" && v.outcome && <OutcomePanel {...p} o={v.outcome} />}
      {v.phase === "reflection" && v.reflection && <ReflectionPanel key={`${v.reflection.tryNo}:${v.reflection.pending}`} {...p} r={v.reflection} />}
      {v.phase === "feedback" && v.feedback && <FeedbackPanel {...p} f={v.feedback} />}
      {v.phase === "case" && v.case && <CasePanel {...p} c={v.case} />}
      {v.phase === "checkpoint" && v.checkpoint && <CheckpointPanel {...p} cp={v.checkpoint} />}
      {v.phase === "complete" && <CompletePanel {...p} />}
    </div>
  );
}

type P = {
  v: SessionView;
  busy: string | null;
  act: (label: string, fn: () => Promise<SessionView>) => Promise<void>;
  heading: React.RefObject<HTMLHeadingElement | null>;
};

function Steps({ v }: { v: SessionView }) {
  return (
    <nav className="steps band-in" aria-label={v.kind === "review" ? "Review progress" : `Chapter ${v.chapter.number} scenes`}>
      <h1 className="steps-label">{v.kind === "review" ? `Review · question ${v.review?.index ?? 1} of ${v.review?.total ?? 1}` : `Chapter ${v.chapter.number} · ${v.chapter.title}`}</h1>
      <ol>
        {v.steps.map(s => (
          <li key={s.id} className={s.state} aria-current={s.state === "current" ? "step" : undefined}>
            <span className="sr">{s.title}: {s.state === "done" ? "done" : s.state === "current" ? "current" : "ahead"}</span>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Continue({ busy, onClick, label = "Continue", tone = "primary" }: { busy: string | null; onClick: () => void; label?: string; tone?: string }) {
  return <button type="button" className={`btn ${tone}`} disabled={!!busy} onClick={onClick}>{busy ?? label}</button>;
}

// ---------------------------------------------------------------------------------------------
// Encounter
// ---------------------------------------------------------------------------------------------

function ScenePanel({ v, busy, act, heading }: P) {
  const { server } = useApp();
  const s = v.scene;
  return (
    <section className="panel scene" aria-labelledby="scene-h">
      <SceneArt art={s.art} className={s.art.view === "sky" ? "figure" : "hero"} />
      <div className="band-in stack">
        <p className="kicker">{s.kind === "transfer" ? "A different situation" : `Scene ${s.order} of ${v.steps.length}`}</p>
        <h2 id="scene-h" ref={heading} tabIndex={-1}>{s.title}</h2>
        <div className="prose">{s.narrative.map((t, i) => <p key={i}>{t}</p>)}</div>
        {s.facts.length > 0 && <Facts facts={s.facts} title="On your kneeboard" />}
        <div className="row">
          <Continue busy={busy} label="Continue" onClick={() => act("Opening the question…", () => server.advance(v.id, "scene"))} />
          <ReportIssue kind="scene" target={s.id} />
        </div>
      </div>
    </section>
  );
}

function Facts({ facts, title }: { facts: { label: string; value: string }[]; title?: string }) {
  return (
    <div className="facts">
      {title && <h3 className="facts-h">{title}</h3>}
      <dl>
        {facts.map((f, i) => (
          <div key={i} className="fact">
            <dt>{f.label}</dt>
            <dd className={/^[A-Z]{4} \d{6}Z/.test(f.value) ? "mono" : undefined}>{f.value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

// ---------------------------------------------------------------------------------------------
// Decide
// ---------------------------------------------------------------------------------------------

const MODE_LABEL: Record<AnswerMode, string> = { choice: "Choose an option", typed: "Type your answer", numeric: "Enter a number" };

function QuestionPanel({ v, busy, act, heading, item }: P & { item: ItemView }) {
  const { server } = useApp();
  const [mode, setMode] = useState<AnswerMode>(item.defaultMode);
  const [choice, setChoice] = useState("");
  const [text, setText] = useState(item.draft?.text ?? "");
  const [conf, setConf] = useState<Confidence | "">("");
  const key = useMemo(() => newKey(), []);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const draft = (t: string, m: AnswerMode) => {
    setText(t);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => { void server.saveDraft(v.id, item.id, m, t); }, 500);
  };

  const answer = mode === "choice" ? choice : text.trim();
  const submit = () => {
    if (!answer || busy) return;
    const label = mode === "typed" ? "Grading your answer…" : "Checking your answer…";
    void act(label, () => server.submitAttempt({ sessionId: v.id, itemId: item.id, revision: item.revision, mode, answer, ...(conf ? { confidence: conf } : {}), idempotencyKey: key }));
  };

  const art = item.figure ?? v.scene.art;
  const switchable = item.modes.length > 1;
  return (
    <section className="panel question" aria-labelledby="q-h">
      <div className="q-art"><SceneArt art={art} className={art.view === "sky" ? "figure" : "strip"} /></div>
      <div className="band-in stack">
        {item.why === "rewind" && (
          <div className="banner rewind" role="note">
            <b>Rewound to the decision point.</b> Nothing you saw happened. Your earlier answer: {item.previous}. This try counts as practice.
          </div>
        )}
        {item.why === "transfer" && <div className="banner transfer" role="note"><b>Same idea, different conditions.</b> This doesn't change your place in the story.</div>}
        <p className="kicker">{item.why === "review" ? "Review" : item.role === "decision" ? "Your decision" : item.role === "transfer" ? "Apply it" : "Check your knowledge"}{item.safetyCritical ? " · Safety" : ""}</p>
        {item.stem.length > 0 && <div className="prose">{item.stem.map((t, i) => <p key={i}>{t}</p>)}</div>}
        {item.facts.length > 0 && <Facts facts={item.facts} />}
        {v.scene.facts.length > 0 && item.why !== "review" && <Collapsible title="Kneeboard: scene facts"><Facts facts={v.scene.facts} /></Collapsible>}

        <form className="answer" onSubmit={e => { e.preventDefault(); submit(); }}>
          <fieldset>
            <legend><h2 id="q-h" ref={heading} tabIndex={-1}>{item.prompt}</h2></legend>
            {item.multipleAcceptable && mode === "choice" && <p className="muted small">More than one option may be acceptable. Pick the one you would act on.</p>}

            {switchable && (
              <div className="seg" role="radiogroup" aria-label="Answer mode">
                {item.modes.map(m => (
                  <label key={m} className={mode === m ? "on" : ""}>
                    <input type="radio" name={`mode-${item.id}`} value={m} checked={mode === m} onChange={() => setMode(m)} />
                    {MODE_LABEL[m]}
                  </label>
                ))}
              </div>
            )}

            {mode === "choice" && (
              <div className="options">
                {item.options.map(o => (
                  <label key={o.id} className={`option ${choice === o.id ? "on" : ""}`}>
                    <input type="radio" name={`opt-${item.id}`} value={o.id} checked={choice === o.id} onChange={() => setChoice(o.id)} />
                    <span className="opt-id" aria-hidden="true">{o.id}</span>
                    <span className="opt-text">{o.text}</span>
                  </label>
                ))}
              </div>
            )}
            {mode === "typed" && (
              <div className="typed">
                <label htmlFor={`t-${item.id}`} className="sr">Your answer</label>
                <textarea id={`t-${item.id}`} rows={4} value={text} maxLength={2000} placeholder="In your own words…" onChange={e => draft(e.target.value, "typed")} />
                <p className="muted small">Graded for meaning, not wording. Your draft is saved as you type.</p>
              </div>
            )}
            {mode === "numeric" && (
              <div className="numeric">
                <label htmlFor={`n-${item.id}`} className="sr">Your answer in {item.unit}</label>
                <input id={`n-${item.id}`} type="text" inputMode="decimal" autoComplete="off" value={text} onChange={e => draft(e.target.value, "numeric")} />
                <span className="unit">{item.unit}</span>
              </div>
            )}
          </fieldset>

          <fieldset className="confidence">
            <legend className="small">How sure are you? <span className="muted">(optional)</span></legend>
            <div className="seg small" role="radiogroup">
              {(["sure", "unsure", "guess"] as Confidence[]).map(c => (
                <label key={c} className={conf === c ? "on" : ""}>
                  <input type="radio" name={`conf-${item.id}`} value={c} checked={conf === c} onChange={() => setConf(c)} onClick={() => conf === c && setConf("")} />
                  {c === "sure" ? "Sure" : c === "unsure" ? "Not sure" : "Guessing"}
                </label>
              ))}
            </div>
          </fieldset>

          {item.hints.length > 0 && (
            <ol className="hints" aria-label="Hints">
              {item.hints.map((h, i) => <li key={i}>{h}</li>)}
            </ol>
          )}

          <div className="row">
            <button type="submit" className="btn primary" disabled={!answer || !!busy}>{busy ?? "Submit answer"}</button>
            {item.hints.length < item.hintsTotal && (
              <button type="button" className="btn ghost" disabled={!!busy} onClick={() => act("Showing a hint…", () => server.revealHint(v.id))}>
                {item.hints.length ? "Another hint" : "Show a hint"} <span className="muted">({item.hintsTotal - item.hints.length} left)</span>
              </button>
            )}
          </div>
          {item.hintsTotal > 0 && <p className="muted small">Hints are there to use. An answer given with hints counts as practice, not mastery.</p>}
        </form>
        <div className="row spread">
          <Collapsible title="References">
            <Sources list={item.references} title="" />
          </Collapsible>
          <ReportIssue kind="item" target={`${item.id}@${item.revision}`} />
        </div>
      </div>
    </section>
  );
}

function MappingPanel({ v, busy, act, heading, m }: P & { m: MappingView }) {
  const { server } = useApp();
  const [pick, setPick] = useState("");
  return (
    <section className="panel" aria-labelledby="map-h">
      <div className="band-in stack">
        <p className="kicker">Your typed answer</p>
        <blockquote className="quote">{m.answer}</blockquote>
        <h2 id="map-h" ref={heading} tabIndex={-1}>Which option is closest to what you wrote?</h2>
        <p className="muted">{m.reason}</p>
        <form onSubmit={e => { e.preventDefault(); if (pick) void act("Continuing…", () => server.mapAttempt({ sessionId: v.id, attemptId: m.attemptId, optionId: pick })); }}>
          <fieldset>
            <legend className="sr">Closest option</legend>
            <div className="options">
              {m.options.map(o => (
                <label key={o.id} className={`option ${pick === o.id ? "on" : ""}`}>
                  <input type="radio" name="map" value={o.id} checked={pick === o.id} onChange={() => setPick(o.id)} />
                  <span className="opt-id" aria-hidden="true">{o.id}</span>
                  <span className="opt-text">{o.text}</span>
                </label>
              ))}
            </div>
          </fieldset>
          <div className="row"><button type="submit" className="btn primary" disabled={!pick || !!busy}>{busy ?? "Follow this option"}</button></div>
        </form>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// Experience
// ---------------------------------------------------------------------------------------------

const TREND = { down: "↓", up: "↑", same: "→" } as const;
const TREND_WORD = { down: "falling", up: "rising", same: "steady" } as const;

function OutcomePanel({ v, busy, act, heading, o }: P & { o: OutcomeView }) {
  const { server } = useApp();
  const critical = o.severity === "critical";
  return (
    <section className={`panel outcome ${o.safe ? "safe" : "unsafe"} ${o.severity}`} aria-labelledby="out-h">
      {critical && (
        <div className="freeze" role="alert">
          <span className="freeze-icon" aria-hidden="true">■</span>
          <div><b>Simulation stopped.</b> The flight is frozen at a safety boundary. None of it happened; next you'll rewind to the decision.</div>
        </div>
      )}
      <div className={`pair ${o.after ? "two" : ""}`}>
        <SceneArt art={o.before} label="Before" decorative={!!o.after} />
        {o.after && <SceneArt art={o.after} label={critical ? "Frozen" : "After"} frozen={critical} />}
      </div>
      <div className="band-in stack">
        <p className="kicker">{o.safe ? "What happens next" : critical ? "Where this leads" : "The margin shrinks"} · You chose: {o.yourAnswer}</p>
        <h2 id="out-h" ref={heading} tabIndex={-1}>{o.title}</h2>
        <div className="prose">{o.consequence.map((t, i) => <p key={i}>{t}</p>)}</div>
        {o.illustration && <p className="illustration"><span className="tag">Illustration</span> {o.illustration}</p>}
        {o.indicators.length > 0 && (
          <ul className="indicators" aria-label="What changed">
            {o.indicators.map((x, i) => (
              <li key={i} className={x.trend ?? ""}>
                <span className="ind-label">{x.label}</span>
                <span className="ind-val">
                  {x.before && <><s>{x.before}</s> <span aria-hidden="true">→</span> </>}
                  <b>{x.after}</b>
                  {x.trend && <span className="trend"><span aria-hidden="true"> {TREND[x.trend]}</span><span className="sr"> ({TREND_WORD[x.trend]})</span></span>}
                </span>
              </li>
            ))}
          </ul>
        )}
        {o.grading === "pending" && <p className="note">{o.graderNote}</p>}
        {o.grading === "graded" && o.graderNote && <p className="muted small">{o.graderNote}</p>}
        {o.evaluatorFeedback && <p className="note"><b>On your wording:</b> {o.evaluatorFeedback}</p>}
        <div className="row"><Continue busy={busy} onClick={() => act("Continuing…", () => server.advance(v.id, "outcome"))} /></div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// Explain
// ---------------------------------------------------------------------------------------------

function Criteria({ e }: { e: EvaluationView }) {
  return (
    <ul className="criteria">
      {e.criteria.map(c => (
        <li key={c.id} className={c.status}>
          <span className="mark" aria-hidden="true">{c.status === "met" ? "✓" : c.status === "contradicted" ? "✕" : "○"}</span>
          <span><span className="sr">{c.status}: </span>{c.text}{c.quote && <q className="muted"> {c.quote}</q>}</span>
        </li>
      ))}
    </ul>
  );
}

function ReflectionPanel({ v, busy, act, heading, r }: P & { r: ReflectionView }) {
  const { server, grading } = useApp();
  const [text, setText] = useState(r.draft ?? "");
  const [checked, setChecked] = useState<string[]>([]);
  const key = useMemo(() => newKey(), []);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);

  if (r.pending) {
    return (
      <section className="panel" aria-labelledby="ref-h">
        <div className="band-in stack">
          <p className="kicker">Explain your thinking</p>
          <h2 id="ref-h" ref={heading} tabIndex={-1}>Your explanation is saved</h2>
          <p>{r.gradingError} It will be graded when grading is back, and only then can it count toward mastery. Meanwhile, check it yourself against what a complete explanation covers.</p>
          <fieldset className="selfcheck">
            <legend>Which of these did your explanation cover?</legend>
            {r.selfCheck!.map(c => (
              <label key={c.id} className="check">
                <input type="checkbox" checked={checked.includes(c.id)} onChange={e => setChecked(e.target.checked ? [...checked, c.id] : checked.filter(x => x !== c.id))} />
                <span>{c.text}</span>
              </label>
            ))}
          </fieldset>
          <div className="row">
            <button type="button" className="btn primary" disabled={!!busy} onClick={() => act("Saving your self-check…", () => server.selfCheck({ sessionId: v.id, criteria: checked }))}>{busy ?? "Done checking"}</button>
            {r.canRetry && grading === "ready" && <button type="button" className="btn ghost" disabled={!!busy} onClick={() => act("Grading your explanation…", () => server.retryReflection(v.id))}>Try grading again</button>}
          </div>
        </div>
      </section>
    );
  }

  const submit = () => {
    if (!text.trim() || busy) return;
    void act(grading === "ready" ? "Grading your explanation…" : "Saving your explanation…", () => server.submitReflection({ sessionId: v.id, text, idempotencyKey: key }));
  };
  return (
    <section className="panel" aria-labelledby="ref-h">
      <div className="band-in stack">
        <p className="kicker">Explain your thinking · try {r.tryNo} of {r.maxTries}</p>
        <h2 id="ref-h" ref={heading} tabIndex={-1}>{r.prompt}</h2>
        {r.last && (
          <div className="eval" role="status">
            <p><b>{r.last.verdict === "partial" ? "Part of the way there." : r.last.verdict === "incorrect" ? "Not yet." : "Noted."}</b> {r.last.feedback}</p>
            {r.last.unsafe.length > 0 && <p className="warn-text">That includes something unsafe: {r.last.unsafe.join("; ")}.</p>}
            <Criteria e={r.last} />
          </div>
        )}
        {r.hints.length > 0 && <ol className="hints" aria-label="Prompts to think about">{r.hints.map((h, i) => <li key={i}>{h}</li>)}</ol>}
        <form className="answer" onSubmit={e => { e.preventDefault(); submit(); }}>
          <label htmlFor="ref-t" className="sr">Your explanation</label>
          <textarea id="ref-t" rows={5} value={text} maxLength={2000} placeholder="Why does it matter? What would change, and when?"
            onChange={e => {
              const t = e.target.value; setText(t);
              if (timer.current) clearTimeout(timer.current);
              timer.current = setTimeout(() => { void server.saveDraft(v.id, v.itemId, "typed", t, "reflection"); }, 500);
            }} />
          {grading !== "ready" && <p className="muted small">Grading isn't available here right now. Your explanation will be saved and graded later.</p>}
          <div className="row">
            <button type="submit" className="btn primary" disabled={!text.trim() || !!busy}>{busy ?? "Submit explanation"}</button>
            {r.hints.length < r.hintsTotal && <button type="button" className="btn ghost" disabled={!!busy} onClick={() => act("Showing a prompt…", () => server.reflectionHint(v.id))}>Give me a prompt</button>}
            <button type="button" className="btn link-btn" disabled={!!busy} onClick={() => act("Opening the lesson…", () => server.skipReflection(v.id))}>Show me the lesson</button>
          </div>
        </form>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// Debrief
// ---------------------------------------------------------------------------------------------

const VERDICT: Record<FeedbackView["verdict"], string> = { correct: "Correct", incorrect: "Not quite", partial: "Partly right", pending: "Waiting for a grade" };

function FeedbackPanel({ v, busy, act, heading, f }: P & { f: FeedbackView }) {
  const { server } = useApp();
  return (
    <section className="panel feedback" aria-labelledby="fb-h">
      <div className="band-in stack">
        <p className="kicker">Debrief</p>
        <h2 id="fb-h" ref={heading} tabIndex={-1}>{f.headline} <span className={`verdict ${f.verdict}`}>{VERDICT[f.verdict]}</span></h2>
        <dl className="answers">
          <div><dt>You answered</dt><dd>{f.yourAnswer}</dd></div>
          <div><dt>{f.answer.includes("·") ? "Accepted answers" : "The answer"}</dt><dd className="pre">{f.answer}</dd></div>
        </dl>
        {f.solution && <p className="solution"><b>Working:</b> {f.solution}</p>}
        <div className="prose">{f.explanation.map((t, i) => <p key={i}>{t}</p>)}</div>
        {f.misconception && <p className="note"><b>Common mistake:</b> {f.misconception}</p>}
        {f.evaluation && (
          <div className="eval">
            <h3>On your explanation</h3>
            <p>{f.evaluation.feedback}</p>
            {f.evaluation.unsafe.length > 0 && <p className="warn-text">Unsafe idea to unlearn: {f.evaluation.unsafe.join("; ")}.</p>}
          </div>
        )}
        {f.rubric && (
          <Collapsible title="What a complete explanation covers" defaultOpen={!!f.evaluation}>
            <ul className="criteria">
              {f.rubric.map((c, i) => (
                <li key={i} className={c.status ?? ""}>
                  <span className="mark" aria-hidden="true">{c.status === "met" ? "✓" : c.status === "contradicted" ? "✕" : c.status === "missing" ? "○" : "•"}</span>
                  <span>{c.status && <span className="sr">{c.status}: </span>}{c.text}{c.required && <span className="muted small"> (key point)</span>}</span>
                </li>
              ))}
            </ul>
          </Collapsible>
        )}
        {f.evidence.length > 0 && (
          <div className="evidence">
            <h3>What this counted for</h3>
            <ul>{f.evidence.map((e, i) => <li key={i}>{e}</li>)}</ul>
          </div>
        )}
        <Sources list={f.sources} />
        <div className="row spread">
          <Continue busy={busy} label={f.next.label} onClick={() => act("Continuing…", () => server.advance(v.id, "feedback"))} />
          <ReportIssue kind="item" target={`${v.itemId}@${v.itemRevision}`} />
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// Connect
// ---------------------------------------------------------------------------------------------

export function CaseBody({ c, revealAll }: { c: CaseView; revealAll?: boolean }) {
  const [shown, setShown] = useState(revealAll ? c.stages.length : 1);
  const all = shown >= c.stages.length;
  return (
    <div className="case-body stack">
      <div className={`banner ${c.kind === "composite" ? "composite" : "source"}`} role="note">
        <b>{c.kind === "composite" ? "Illustrative composite. Not a real event." : c.kind === "report" ? "NTSB report" : "Pilot self-report (ASRS)"}</b> {c.sourceStatus}
        {c.reportId && c.reportUrl?.startsWith("https://") && <> · <a href={c.reportUrl} target="_blank" rel="noopener noreferrer">{c.reportId}</a></>}
        {(c.date || c.location) && <> · {[c.date, c.location].filter(Boolean).join(", ")}</>}
      </div>
      {c.stages.slice(0, shown).map((s, i) => (
        <div key={i} className="stage" aria-live={i === shown - 1 && i > 0 ? "polite" : undefined}>
          <h3>{s.heading}</h3>
          {s.body.map((t, j) => <p key={j}>{t}</p>)}
        </div>
      ))}
      {!all && <button type="button" className="btn ghost" onClick={() => setShown(shown + 1)}>Next: {c.stages[shown].heading}</button>}
      {all && (
        <>
          <div className="factors">
            <h3>Factors</h3>
            <ul className="chips">{c.factors.map((x, i) => <li key={i} className="chip">{x}</li>)}</ul>
          </div>
          <div>
            <h3>Findings</h3>
            {c.findings.length ? <ul>{c.findings.map((x, i) => <li key={i}>{x}</li>)}</ul>
              : <p className="muted">{c.kind === "composite" ? "None. A composite has no investigation, so it has no findings." : "No findings recorded."}</p>}
          </div>
          <div className="prose">{c.interpretation.map((t, i) => <p key={i}>{t}</p>)}</div>
          <p className="muted small">Find real accounts: {c.searchLinks.map((l, i) => <span key={i}>{i > 0 && " · "}<a href={l.url} target="_blank" rel="noopener noreferrer">{l.label}</a></span>)}</p>
        </>
      )}
    </div>
  );
}

function CasePanel({ v, busy, act, heading, c }: P & { c: CaseView }) {
  const { server } = useApp();
  const [text, setText] = useState("");
  const [save, setSave] = useState(true);
  return (
    <section className="panel case" aria-labelledby="case-h">
      <div className="band-in stack">
        <p className="kicker">A related case · {c.outcome === "good-decision" ? "a good decision" : c.outcome.replace("-", " ")}</p>
        <h2 id="case-h" ref={heading} tabIndex={-1}>{c.title}</h2>
        <p className="muted">{c.why}</p>
        <CaseBody c={c} />
        <form className="answer" onSubmit={e => { e.preventDefault(); void act("Continuing…", () => server.finishCase({ sessionId: v.id, reflection: text, save })); }}>
          <label htmlFor="case-t"><b>{c.reflection}</b></label>
          <textarea id="case-t" rows={3} value={text} maxLength={2000} onChange={e => setText(e.target.value)} />
          <label className="check">
            <input type="checkbox" checked={save} onChange={e => setSave(e.target.checked)} disabled={!text.trim()} />
            <span>Save this case and my reflection to my library{!text.trim() && <span className="muted"> (write a reflection first)</span>}</span>
          </label>
          <div className="row spread">
            <button type="submit" className="btn primary" disabled={!!busy}>{busy ?? (text.trim() ? "Save and continue" : "Continue")}</button>
            <ReportIssue kind="case" target={c.id} />
          </div>
        </form>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------------------------
// Checkpoint and the end
// ---------------------------------------------------------------------------------------------

function CheckpointPanel({ v, busy, act, heading, cp }: P & { cp: CheckpointView }) {
  const { server } = useApp();
  return (
    <section className="panel checkpoint" aria-labelledby="cp-h">
      <SceneArt art={v.scene.art} className="strip" decorative />
      <div className="band-in stack">
        <p className="kicker">Checkpoint reached</p>
        <h2 id="cp-h" ref={heading} tabIndex={-1}>{cp.chapterDone ? `Chapter ${v.chapter.number} complete` : cp.scene}</h2>
        {cp.chapterDone
          ? <p>You've flown every scene in {v.chapter.title}. Your progress is saved.</p>
          : <p>Saved. Up next: <b>{cp.next!.title}</b>.</p>}
        {cp.owed.length > 0 && (
          <div className="note">
            <b>Still to practise:</b> {cp.owed.map(o => o.title).join("; ")}. These are in your review queue.
          </div>
        )}
        <div className="row"><Continue busy={busy} label={cp.next ? `Continue to ${cp.next.title}` : "Finish the chapter"} onClick={() => act("Continuing…", () => server.advance(v.id, "checkpoint"))} /></div>
      </div>
    </section>
  );
}

function CompletePanel({ v, heading }: P) {
  const { go, setPracticeId } = useApp();
  return (
    <section className="panel" aria-labelledby="done-h">
      <div className="band-in stack">
        <p className="kicker">{v.kind === "review" ? "Review" : `Chapter ${v.chapter.number}`}</p>
        <h2 id="done-h" ref={heading} tabIndex={-1}>{v.kind === "review" ? "Review complete" : "Chapter complete"}</h2>
        <p>{v.kind === "review" ? "Each concept you answered on your own is now scheduled for its next review." : "Concepts you missed or practised with help are waiting in Review."}</p>
        <div className="row">
          <button type="button" className="btn primary" onClick={() => { setPracticeId(null); go("review"); }}>See your progress</button>
          <button type="button" className="btn ghost" onClick={() => go("home")}>Home</button>
        </div>
      </div>
    </section>
  );
}
