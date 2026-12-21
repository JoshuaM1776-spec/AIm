// Shared pieces: the app context, data loading, references, the three progress indicators and
// "Report an issue", which sits on every question and case.
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { PilotServer } from "../server/api.ts";
import type { Indicators } from "../engine/progress.ts";
import type { SourceView } from "../server/dto.ts";

export type Route = "home" | "flight" | "practice" | "review" | "library" | "preferences";

export interface AppCtx {
  server: PilotServer;
  where: "artifact" | "standalone";
  storeName: string;
  grading: "ready" | "waiting" | "off";
  synced: boolean | null;
  go: (r: Route) => void;
  storyId: string | null;
  setStoryId: (id: string | null) => void;
  practiceId: string | null;
  setPracticeId: (id: string | null) => void;
  bump: () => void;
  version: number;
  announce: (msg: string) => void;
}

export const Ctx = createContext<AppCtx | null>(null);
export const useApp = () => useContext(Ctx)!;

export const newKey = () => (globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}`);

/** Loads a view and reloads it when the app's data version changes. */
export function useView<T>(load: () => Promise<T>, deps: unknown[] = []) {
  const { version } = useApp();
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const reload = useCallback(() => {
    load().then(d => { setData(d); setError(null); }, (e: Error) => setError(e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  useEffect(() => { reload(); }, [reload, version]);
  return { data, error, reload, setData };
}

/** Moves focus to a screen's heading when it changes, so keyboard and screen-reader users land on
 * the new content. */
export function useFocusHeading<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T>(null);
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false; return; }
    ref.current?.focus({ preventScroll: false });
  }, [key]);
  return ref;
}

export function Bar({ value, total, label, tone = "teal" }: { value: number; total: number; label: string; tone?: "teal" | "amber" }) {
  const pct = total ? Math.round((value / total) * 100) : 0;
  return (
    <div className="bar" role="meter" aria-valuemin={0} aria-valuemax={total} aria-valuenow={value} aria-label={label}>
      <span className={`fill ${tone}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/** Journey, coverage and mastery are separate measures and are never blended (handoff §9). */
export function ProgressTrio({ ind, compact }: { ind: Indicators; compact?: boolean }) {
  const m = ind.mastery;
  return (
    <div className={`trio ${compact ? "compact" : ""}`}>
      <div className="measure">
        <div className="m-head"><span>Journey</span><b>{ind.journey.done} of {ind.journey.total}</b></div>
        <Bar value={ind.journey.done} total={ind.journey.total} label="Journey: story checkpoints completed" />
        <p className="m-note">Story checkpoints in this release</p>
      </div>
      <div className="measure">
        <div className="m-head"><span>Coverage</span><b>{ind.coverage.assessed} of {ind.coverage.total}</b></div>
        <Bar value={ind.coverage.assessed} total={ind.coverage.total} label="Coverage: objectives assessed" />
        <p className="m-note">Objectives you've been assessed on. {ind.coverage.outOfScope} topics are out of scope in this release.</p>
      </div>
      <div className="measure">
        <div className="m-head"><span>Mastery</span><b>{m.meeting} of {m.total}</b></div>
        <Bar value={m.meeting} total={m.total} label="Mastery: objectives meeting their evidence target" tone="amber" />
        <p className="m-note">
          Objectives with the evidence they need.{m.needsReview ? ` ${m.needsReview} need review.` : ""}{m.due ? ` ${m.due} due${m.overdue ? `, ${m.overdue} overdue` : ""}.` : ""}
        </p>
      </div>
    </div>
  );
}

export function Sources({ list, title = "References" }: { list: SourceView[]; title?: string }) {
  if (!list.length) return null;
  return (
    <div className="sources">
      {title && <h3>{title}</h3>}
      <ul>
        {list.map((s, i) => (
          <li key={`${s.id}-${i}`}>
            <a href={s.url} target="_blank" rel="noopener noreferrer">{s.title}</a>
            <span className="src-meta"> · {s.issuer}{s.locator ? ` · ${s.locator}` : ""}</span>
            {!s.verified && <span className="tag warn">Citation not yet verified</span>}
          </li>
        ))}
      </ul>
    </div>
  );
}

export function ReportIssue({ kind, target, label = "Report an issue" }: { kind: "item" | "case" | "scene"; target: string; label?: string }) {
  const { server, announce } = useApp();
  const ref = useRef<HTMLDialogElement>(null);
  const [text, setText] = useState("");
  const [sent, setSent] = useState(false);
  const id = useId();
  const open = () => { setSent(false); setText(""); ref.current?.showModal?.(); };
  const send = async () => {
    if (!text.trim()) return;
    await server.reportIssue({ kind, target, text });
    setSent(true);
    announce("Thanks. Your report is saved with this question's version.");
  };
  return (
    <>
      <button type="button" className="link-btn" onClick={open}>{label}</button>
      <dialog ref={ref} className="dialog" aria-labelledby={`${id}-t`}>
        <form method="dialog" onSubmit={e => { if (!sent) { e.preventDefault(); void send(); } }}>
          <h3 id={`${id}-t`}>Report an issue</h3>
          {sent ? (
            <p>Thanks. Your report is saved with this {kind === "item" ? "question" : kind}'s version, so a reviewer can see exactly what you saw.</p>
          ) : (
            <>
              <p className="muted">Wrong answer key, unclear wording, a source that doesn't say this, or anything that looks unsafe.</p>
              <label htmlFor={`${id}-x`}>What looks wrong?</label>
              <textarea id={`${id}-x`} rows={4} value={text} onChange={e => setText(e.target.value)} />
            </>
          )}
          <div className="row end">
            <button type="button" className="btn ghost" onClick={() => ref.current?.close()}>{sent ? "Close" : "Cancel"}</button>
            {!sent && <button type="submit" className="btn primary" disabled={!text.trim()}>Send report</button>}
          </div>
        </form>
      </dialog>
    </>
  );
}

export function Collapsible({ title, children, defaultOpen }: { title: string; children: ReactNode; defaultOpen?: boolean }) {
  return (
    <details className="more" open={defaultOpen}>
      <summary>{title}</summary>
      <div className="more-body">{children}</div>
    </details>
  );
}

export function DraftChip() {
  return <span className="chip draft" title="Draft content for a pilot test. Not yet reviewed by a certified flight instructor.">Draft · not CFI-reviewed</span>;
}

export const fmtDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { month: "short", day: "numeric" });
