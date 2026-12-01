import { useState } from "react";
import { useNavigate, useParams } from "react-router";
import { GutCallPicker } from "../../components/Calls.tsx";
import { CouncilView } from "../../components/Council.tsx";
import { Button, ButtonLink, ErrorNote, Notice, Page, Spinner, TopBar } from "../../components/ui.tsx";
import { api } from "../../lib/api.ts";
import { PreviewProvider } from "../../lib/challenge.tsx";
import { CARD_COUNT, type CouncilAnswerValue, type CouncilVerdict, type Difficulty } from "../../lib/types.ts";
import { useLoad } from "../../lib/useLoad.ts";
import { BriefContent } from "../Brief.tsx";
import { ChallengePreview } from "../Home.tsx";
import { DifficultyPicker } from "../Overview.tsx";
import { StoryFrame } from "../Story.tsx";

/** See a challenge exactly as users will: overview, the six cards and the brief. Nothing is recorded. */
export default function AdminPreview() {
  const { id, card } = useParams();
  const navigate = useNavigate();
  const { data: c, error, loading } = useLoad(() => api.admin.get(id!), [id]);
  const [difficulty, setDifficulty] = useState<Difficulty>("moderate");
  const [instinct, setInstinct] = useState<string | null>(null);
  const [answers, setAnswers] = useState<Record<number, CouncilAnswerValue>>({});
  if (loading) return <Page><Spinner /></Page>;
  if (error || !c) return <Page><TopBar back="/admin" /><ErrorNote className="mt-6" message={error?.message ?? "Not found"} /></Page>;
  const base = `/admin/${c.id}/preview`;

  if (card === "council") {
    const done = Object.keys(answers).length >= c.council.length;
    const verdicts = done ? Object.fromEntries(c.council.map(k => [k.position, {
      is_true: k.is_true, correct: answers[k.position] === undefined ? null : (answers[k.position] > 0) === k.is_true,
      explanation: k.explanation, source: k.source,
    } satisfies CouncilVerdict])) : null;
    return (
      <Page>
        <TopBar back={`${base}/${CARD_COUNT}`} center={<span className="eyebrow">Preview · The council</span>} />
        {c.council.length > 0
          ? <CouncilView claims={c.council} answers={answers} verdicts={verdicts} onAnswer={async (p, a) => setAnswers(x => ({ ...x, [p]: a }))} />
          : <Notice>No council yet. Add claims in the editor.</Notice>}
        {c.gut_call && done && <div className="mt-6"><GutCallPicker gut={c.gut_call} value={instinct} onCall={async o => setInstinct(o)} /></div>}
        <Button size="lg" className="mt-6 w-full" arrow onClick={() => navigate(`${base}/brief`)}>Begin Investigation</Button>
        <Button variant="ghost" className="mt-2 w-full" onClick={() => { setAnswers({}); setInstinct(null); }}>Start the council again</Button>
      </Page>
    );
  }
  if (card === "brief") {
    return (
      <Page>
        <TopBar back={`${base}/council`} center={<span className="eyebrow">Preview · Mission brief</span>} />
        <h1 className="text-center text-[2rem]">{c.title}</h1>
        <div className="mt-4"><BriefContent c={c} difficulty={difficulty} /></div>
        <ButtonLink to={`/admin/${c.id}`} variant="secondary" className="mt-4">Back to editing</ButtonLink>
      </Page>
    );
  }
  const n = Number(card);
  if (n >= 1 && n <= CARD_COUNT) {
    return (
      <PreviewProvider challenge={c} difficulty={difficulty}>
        <StoryFrame c={c} index={n} difficulty={difficulty} base={base} back={base}
          action={<Button size="lg" className="w-full" arrow onClick={() => navigate(`${base}/council`)}>{c.council.length ? "Hear Your Council" : "Make Your Call"}</Button>} />
      </PreviewProvider>
    );
  }
  return (
    <Page>
      <TopBar back={`/admin/${c.id}`} center={<span className="eyebrow">Preview</span>} />
      <Notice className="mb-4 text-center text-xs">Preview of a {c.status} challenge{c.release_date ? `, releasing ${c.release_date} (UTC)` : ""}. Nothing here is saved.</Notice>
      <ChallengePreview c={c} compact />
      <div className="mt-6"><DifficultyPicker value={difficulty} onChange={setDifficulty} expectations={c.expectations} /></div>
      <ButtonLink to={`${base}/1`} size="lg" arrow className="mt-6 w-full">Begin Challenge</ButtonLink>
    </Page>
  );
}
