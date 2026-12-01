// The council: people in the scenario make claims, and you judge each from what you already know.
// Answers lock; the verdicts (and why) appear once every claim is answered. This is where real
// knowledge, and preparing for a challenge, pays off.
import { Check, ExternalLink, Minus, X } from "lucide-react";
import { useId, useState } from "react";
import { ApiError } from "../lib/api.ts";
import type { CouncilAnswerValue, CouncilClaim, CouncilVerdict } from "../lib/types.ts";
import { cx, ErrorNote } from "./ui.tsx";

export const ANSWER_LABEL: Record<CouncilAnswerValue, string> = {
  2: "Sure it's true", 1: "I think it's true", [-1]: "I think it's false", [-2]: "Sure it's false",
};
// True on the left, false on the right; "sure" above "I think".
const GRID: CouncilAnswerValue[] = [2, -2, 1, -1];

export function claimTag(k: CouncilClaim) {
  return k.basis === "case_file" ? "From the case file" : k.subject;
}

function Verdict({ answer, v }: { answer: CouncilAnswerValue | null; v: CouncilVerdict }) {
  const right = v.correct === true;
  const wrong = v.correct === false;
  return (
    <div className="mt-3 border-t border-line pt-3">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <span className={cx("inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-sm font-semibold",
          v.is_true ? "bg-ok/15 text-ok" : "bg-danger-wash text-danger")}>
          {v.is_true ? "True" : "False"}
        </span>
        <span className={cx("inline-flex items-center gap-1 text-sm font-semibold", right ? "text-ok" : wrong ? "text-danger" : "text-muted")}>
          {right ? <Check size={15} strokeWidth={2.5} aria-hidden /> : wrong ? <X size={15} strokeWidth={2.5} aria-hidden /> : <Minus size={15} aria-hidden />}
          {right ? "You judged it rightly" : wrong ? "Not this time" : "Not answered"}
        </span>
      </div>
      {answer !== null && <p className="mt-1 text-xs text-muted">You said: {ANSWER_LABEL[answer]}</p>}
      {/* (the badge already says true or false) */}
      {v.explanation && <p className="mt-1.5 text-[0.95rem] leading-relaxed">{v.explanation.replace(/^(True|False)\.\s+/, "")}</p>}
      {v.source?.title && (
        <p className="mt-1 text-xs text-muted">
          {v.source.url && /^https:\/\//.test(v.source.url)
            ? <a href={v.source.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-bronze underline-offset-2 hover:underline">{v.source.title} <ExternalLink size={11} aria-hidden /></a>
            : <>Source: {v.source.title}</>}
        </p>
      )}
    </div>
  );
}

function ClaimCard({ k, answer, verdict, onAnswer, locked }: {
  k: CouncilClaim; answer: CouncilAnswerValue | null; verdict: CouncilVerdict | null;
  onAnswer?: (a: CouncilAnswerValue) => Promise<void>; locked: boolean;
}) {
  const id = useId();
  const [busy, setBusy] = useState<CouncilAnswerValue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = answer ?? busy;
  const pick = async (a: CouncilAnswerValue) => {
    if (answer !== null || busy !== null || locked || !onAnswer) return;
    setBusy(a);
    setError(null);
    try {
      await onAnswer(a);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't record that. Please try again.");
    } finally {
      setBusy(null);
    }
  };
  return (
    <article className="rounded-2xl border border-line bg-card/80 px-4 py-3.5" aria-labelledby={id}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="font-semibold text-ink">{k.speaker}</p>
        {claimTag(k) && <span className="shrink-0 text-[0.7rem] font-semibold uppercase tracking-wider text-muted">{claimTag(k)}</span>}
      </div>
      <p id={id} className="mt-1 font-serif text-[1.15rem] leading-snug text-ink">&ldquo;{k.claim}&rdquo;</p>
      {!verdict && (
        <div role="radiogroup" aria-labelledby={id} className="mt-3 grid grid-cols-2 gap-2">
          {GRID.map(a => {
            const on = shown === a;
            const disabled = (answer !== null && !on) || locked || busy !== null;
            return (
              <button key={a} type="button" role="radio" aria-checked={on} disabled={disabled && !on} onClick={() => pick(a)}
                className={cx("min-h-11 rounded-xl border px-2 py-1.5 text-[0.9rem] leading-tight transition",
                  on ? "border-button bg-button font-semibold text-[#f8f1e6]" : "border-line bg-paper/60 text-ink hover:border-bronze-soft",
                  Math.abs(a) === 2 && !on && "font-semibold", disabled && !on && "opacity-45")}>
                {ANSWER_LABEL[a]}
              </button>
            );
          })}
        </div>
      )}
      {verdict && <Verdict answer={answer} v={verdict} />}
      {error && <ErrorNote className="mt-3" message={error} />}
    </article>
  );
}

/** "✓ ✓ ✗ ✓": spoiler-free, for the summary and the invite line. */
export function councilRow(correct: (boolean | null)[]) {
  return correct.map(c => (c === true ? "✓" : c === false ? "✗" : "–")).join(" ");
}

export function CouncilView({ claims, answers, verdicts, onAnswer, locked = false }: {
  claims: CouncilClaim[];
  answers: Record<number, CouncilAnswerValue | null>;
  verdicts: Record<number, CouncilVerdict> | null;
  onAnswer?: (position: number, a: CouncilAnswerValue) => Promise<void>;
  locked?: boolean;
}) {
  const right = verdicts ? claims.filter(k => verdicts[k.position]?.correct).length : 0;
  return (
    <div>
      {verdicts && (
        <div className="mb-4 rounded-2xl border border-bronze-soft/60 bg-bronze-wash/50 px-4 py-3 text-center" role="status">
          <p className="font-serif text-[1.5rem] leading-tight text-ink">You judged {right} of {claims.length} rightly</p>
          <p className="mt-0.5 font-semibold tracking-[0.2em] text-ink-soft" aria-hidden>{councilRow(claims.map(k => verdicts[k.position]?.correct ?? null))}</p>
        </div>
      )}
      <div className="space-y-3">
        {claims.map(k => (
          <ClaimCard key={k.position} k={k} answer={answers[k.position] ?? null} verdict={verdicts?.[k.position] ?? null} locked={locked}
            onAnswer={onAnswer ? a => onAnswer(k.position, a) : undefined} />
        ))}
      </div>
    </div>
  );
}
