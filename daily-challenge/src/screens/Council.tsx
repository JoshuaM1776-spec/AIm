import { Navigate, useNavigate } from "react-router";
import { useState } from "react";
import { GutCallPicker } from "../components/Calls.tsx";
import { CouncilView } from "../components/Council.tsx";
import { Button, ButtonLink, Page, TopBar } from "../components/ui.tsx";
import { useChallenge } from "../lib/challenge.tsx";
import { CARD_COUNT, type CouncilAnswerValue, type CouncilState, type CouncilVerdict } from "../lib/types.ts";

/** A council's answers and (once revealed) verdicts, by claim position. */
export function councilMaps(st: CouncilState | null) {
  const answers: Record<number, CouncilAnswerValue | null> = {};
  let verdicts: Record<number, CouncilVerdict> | null = null;
  for (const x of st?.answers ?? []) {
    answers[x.position] = x.answer;
    if (st?.revealed && x.is_true !== undefined) {
      verdicts ??= {};
      verdicts[x.position] = { is_true: x.is_true, correct: x.correct ?? null, explanation: x.explanation ?? "", source: x.source ?? null };
    }
  }
  return { answers, verdicts };
}

/**
 * Between the story and the investigation: the council's claims, judged from what you already know,
 * then your first instinct. Both happen before any research, which is what makes them honest.
 */
export default function Council() {
  const { challenge: c, work, answerClaim, recordCall, finishBriefing } = useChallenge();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);
  if (work.status === "none") return <Navigate to={`/c/${c.number}`} replace />;
  if (!c.council.length && !c.gut_call) return <Navigate to={`/c/${c.number}/story/${CARD_COUNT}`} replace />;

  const active = work.status === "active";
  const { answers, verdicts } = councilMaps(work.council);
  const councilDone = !c.council.length || Boolean(work.council?.complete);
  const needsCall = Boolean(c.gut_call) && active && !work.gutCall;
  const checking = councilDone && c.council.length > 0 && !verdicts && active;

  const begin = async () => {
    setBusy(true);
    try {
      await finishBriefing();
    } finally {
      setBusy(false);
    }
    navigate(`/c/${c.number}/brief`);
  };

  return (
    <Page>
      <TopBar back={`/c/${c.number}/story/${CARD_COUNT}`} center={<span className="eyebrow">Before you investigate</span>} />
      {c.council.length > 0 && (
        <>
          <header className="text-center">
            <h1 className="text-[2.2rem] leading-tight">The Council</h1>
            <p className="mx-auto mt-1 max-w-sm text-[0.98rem]">
              {active && !councilDone
                ? <>Your council has spoken. Judge each claim from what you already know. No looking things up: it&rsquo;s only worth it if it&rsquo;s honest. Your answers lock.</>
                : <>What your council claimed, and who was right.</>}
            </p>
          </header>
          <div className="mt-5">
            <CouncilView claims={c.council} answers={answers} verdicts={verdicts} locked={!active} onAnswer={active ? answerClaim : undefined} />
          </div>
          {checking && <p className="mt-3 text-center text-sm text-muted" role="status">Hearing the verdicts…</p>}
        </>
      )}

      {c.gut_call && councilDone && (active || work.gutCall) && (
        <div className="mt-6">
          <GutCallPicker gut={c.gut_call} value={work.gutCall} onCall={o => recordCall("gut", o)} locked={!active} />
        </div>
      )}

      <div className="mt-6">
        {work.status === "submitted" ? (
          <ButtonLink to={`/c/${c.number}/evaluation`} size="lg" arrow className="w-full">Back to Your Evaluation</ButtonLink>
        ) : work.status === "expired" ? (
          <ButtonLink to={`/c/${c.number}/write`} variant="secondary" className="w-full">Read your unfinished draft</ButtonLink>
        ) : (
          <>
            <Button size="lg" className="w-full" arrow busy={busy} onClick={begin} disabled={!councilDone || needsCall}>Begin Investigation</Button>
            {(!councilDone || needsCall) && (
              <p className="mt-2 text-center text-xs text-muted">
                {!councilDone ? "Judge every claim, then make your call, to begin." : "Make your call above to begin."}
              </p>
            )}
          </>
        )}
      </div>
    </Page>
  );
}
