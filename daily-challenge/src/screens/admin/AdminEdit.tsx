import { CircleCheck, CircleX, Eye, Plus, Sparkles, Trash2 } from "lucide-react";
import { type ReactNode, useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { EVIDENCE_LABEL } from "../../components/CaseFile.tsx";
import { CONSTRAINT_ICONS } from "../../components/icons.tsx";
import { Button, ButtonLink, Card, cx, ErrorNote, Field, inputClass, Notice, Page, Spinner, TopBar } from "../../components/ui.tsx";
import { ILLUSTRATIONS, Illustration } from "../../illustrations/index.tsx";
import { api, ApiError } from "../../lib/api.ts";
import { DIFFICULTY_LABEL, EDITORIAL_LABEL, formatDate, paragraphs, SCENARIO_LABEL, TASK_HEADING, TYPE_LABEL, WORTH_IT } from "../../lib/text.ts";
import {
  type AdminResponse, type CallOption, type CardKind, type ChallengeAdmin, type ChallengeType, type Difficulty, type EditorialStatus,
  type Evidence, type EvidenceKind, type ImageRef, QUALITY_CRITERIA, type Quality, type QualityCriterion, type Reference, type Reply,
  type Reveal, type ScenarioKind,
} from "../../lib/types.ts";

const KINDS: CardKind[] = ["role", "situation", "evidence", "constraints", "investigation", "decision"];
const CARD_LABEL: Record<CardKind, string> = {
  role: "1 · Your Role", situation: "2 · The Situation", evidence: "3 · The Case File", constraints: "4 · The Constraints",
  investigation: "5 · Your Investigation", decision: "6 · The Task",
};
const LEVELS: Difficulty[] = ["easy", "moderate", "hard"];

const CRITERION_LABEL: Record<QualityCriterion, [string, string]> = {
  intrigue: ["Intrigue", "Does it create genuine curiosity?"],
  responsibility: ["Responsibility", "Does the user's role matter?"],
  research_depth: ["Research depth", "Is independent investigation necessary?"],
  integration: ["Interdisciplinary integration", "Do multiple fields meaningfully interact?"],
  reasoning: ["Reasoning quality", "Does it require genuine analysis and judgement?"],
  researchability: ["Researchability", "Can users realistically find useful evidence?"],
  clarity: ["Clarity", "Is the problem understandable and well defined?"],
  articulation: ["Articulation potential", "Can users develop a meaningful written response?"],
};

type Question = { text: string; priority: "essential" | "exploratory" };
/** A council claim as edited. */
type ClaimDraft = {
  speaker: string; claim: string; is_true: boolean | null; basis: "knowledge" | "case_file"; subject: string; explanation: string;
  sourceTitle: string; sourceUrl: string;
};
const blankClaim = (): ClaimDraft => ({ speaker: "", claim: "", is_true: null, basis: "knowledge", subject: "", explanation: "", sourceTitle: "", sourceUrl: "" });
/** A case-file document as edited: a table is typed as lines of cells separated by "|", the first line the headings. */
type EvidenceDraft = Omit<Evidence, "table"> & { tableText: string };
type Doc = {
  id?: string; number: number; slug: string; title: string; summary: string; subjects: string[];
  challenge_type: ChallengeType; research_minutes: number | null; scenario_kind: ScenarioKind; scenario_note: string;
  role: { title: string; body: string }; situation: string; final_task: string; expectations: Record<Difficulty, string>;
  cards: { kind: CardKind; image: ImageRef | null; direction: string }[];
  constraints: { label: string; detail: string; icon: string }[];
  investigation: { title: string; questions: Question[] }[];
  evidence: EvidenceDraft[];
  council: ClaimDraft[];
  gut_call: { question: string; options: CallOption[] } | null;
  reply: Reply;
  reveal: Reveal;
  reference: Reference;
  quality: Quality;
};

const tableToText = (t: Evidence["table"]) => (t ? [t.columns, ...t.rows].map(r => r.join(" | ")).join("\n") : "");
const textToTable = (text: string): Evidence["table"] => {
  const lines = text.split("\n").map(l => l.trim()).filter(Boolean).map(l => l.split("|").map(c => c.trim()));
  return lines.length ? { columns: lines[0], rows: lines.slice(1) } : null;
};
const toDraft = (e: Evidence): EvidenceDraft => ({ ...e, tableText: tableToText(e.table) });
const fromDraft = ({ tableText, ...e }: EvidenceDraft): Evidence => ({ ...e, table: e.kind === "table" ? textToTable(tableText) : null });
const blankEvidence = (): EvidenceDraft => ({ kind: "letter", title: "", source: "", body: "", tableText: "", image: null, is_fictional: true });
const optionId = (label: string, taken: string[]) => {
  const base = (label.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 26) || "option")
    .replace(/^(unsure|other)$/, "$1-call");
  let id = base;
  for (let n = 2; taken.includes(id); n++) id = `${base}-${n}`;
  return id;
};

const blankReference = (): Reference => ({
  background: "", core_knowledge: "", uncertainties: "", investigation_map: "", approaches: [{ title: "", summary: "" }],
  critical_reasoning: "", misconceptions: [], evidence_expectations: "", difficulty_guide: {}, fairness_notes: "", evaluator_notes: "", sources: [],
});

const blank = (): Doc => ({
  number: 0, slug: "", title: "", summary: "", subjects: [], challenge_type: "decide", research_minutes: 45,
  scenario_kind: "fictional", scenario_note: "", role: { title: "", body: "" }, situation: "", final_task: "",
  expectations: {
    easy: "Identify a plausible approach, explain the basic reasoning, and recognise at least one limitation.",
    moderate: "Compare meaningful alternatives, support your recommendation with evidence, and consider the important trade-offs.",
    hard: "Integrate knowledge across fields, examine assumptions and uncertainty, consider second-order consequences, and answer credible objections.",
  },
  cards: KINDS.map(kind => ({ kind, image: null, direction: "" })),
  constraints: [{ label: "", detail: "", icon: "coins" }, { label: "", detail: "", icon: "hourglass" }, { label: "", detail: "", icon: "scale" }],
  investigation: [0, 1, 2].map(() => ({ title: "", questions: [{ text: "", priority: "essential" as const }] })),
  evidence: [blankEvidence()],
  council: [blankClaim(), blankClaim(), blankClaim()],
  gut_call: { question: "", options: [{ id: "", label: "" }, { id: "", label: "" }, { id: "", label: "" }] },
  reply: { title: "", to: "", prompt: "" },
  reveal: { title: "", body: "", further_reading: [] },
  reference: blankReference(),
  quality: { scores: {}, weaknesses: "", assessed_by: "editor" },
});

const fromAdmin = (c: ChallengeAdmin): Doc => ({
  id: c.id, number: c.number, slug: c.slug, title: c.title, summary: c.summary, subjects: c.subjects,
  challenge_type: c.challenge_type, research_minutes: c.research_minutes, scenario_kind: c.scenario_kind, scenario_note: c.scenario_note,
  role: c.role, situation: c.situation, final_task: c.final_task, expectations: c.expectations,
  cards: KINDS.map(kind => ({ kind, image: c.cards.find(k => k.kind === kind)?.image ?? null, direction: c.card_directions?.[kind] ?? "" })),
  constraints: c.constraints,
  investigation: c.investigation.map((a, i) => ({ title: a.title, questions: a.questions.map((text, j) => ({ text, priority: c.question_priorities?.[i]?.[j] ?? "essential" })) })),
  evidence: c.evidence?.length ? c.evidence.map(toDraft) : [blankEvidence()], // (an empty one is dropped on save)
  council: c.council?.length
    ? c.council.map(k => ({ speaker: k.speaker, claim: k.claim, is_true: k.is_true, basis: k.basis, subject: k.subject, explanation: k.explanation,
        sourceTitle: k.source?.title ?? "", sourceUrl: k.source?.url ?? "" }))
    : [blankClaim(), blankClaim(), blankClaim()],
  gut_call: c.gut_call,
  reply: c.reply ?? { title: "", to: "", prompt: "" },
  reveal: c.reveal ?? { title: "", body: "", further_reading: [] },
  reference: { ...blankReference(), ...(c.reference ?? {}) },
  quality: c.quality ?? { scores: {}, weaknesses: "", assessed_by: "editor" },
});

const slugify = (t: string) => t.toLowerCase().replace(/['’]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const qualityTotal = (q: Quality) => QUALITY_CRITERIA.reduce((n, k) => n + (q.scores[k] ?? 0), 0);

function Section({ title, children, hint, id }: { title: string; children: ReactNode; hint?: string; id?: string }) {
  return (
    <Card as="section" className="space-y-4 px-4 py-4">
      <div id={id}>
        <h2 className="text-[1.35rem]">{title}</h2>
        {hint && <p className="text-xs text-muted">{hint}</p>}
      </div>
      {children}
    </Card>
  );
}

function Text({ label, value, onChange, rows, hint, max }: { label: string; value: string; onChange: (v: string) => void; rows?: number; hint?: string; max?: number }) {
  return (
    <Field label={label} hint={hint}>
      {id => rows
        ? <textarea id={id} rows={rows} maxLength={max} className={inputClass} value={value} onChange={e => onChange(e.target.value)} />
        : <input id={id} maxLength={max} className={inputClass} value={value} onChange={e => onChange(e.target.value)} />}
    </Field>
  );
}

function Remove({ onClick, label }: { onClick: () => void; label: string }) {
  return <button type="button" onClick={onClick} aria-label={label} className="grid h-10 w-10 shrink-0 place-items-center rounded-full text-muted hover:bg-paper-deep hover:text-danger"><Trash2 size={16} /></button>;
}

function StatusChip({ status }: { status: EditorialStatus }) {
  const style = { approved: "border-ok/40 text-ok", needs_revision: "border-bronze-soft text-bronze", rejected: "border-danger/40 text-danger", pending_verification: "border-bronze-soft text-bronze" }[status];
  return <span className={cx("inline-flex rounded-full border px-2.5 py-0.5 text-xs font-semibold", style)}>{EDITORIAL_LABEL[status]}</span>;
}

function ImagePicker({ value, onChange, kind, direction, onDirection }: {
  value: ImageRef | null; onChange: (v: ImageRef | null) => void; kind: CardKind; direction: string; onDirection: (v: string) => void;
}) {
  const mode = value?.src !== undefined ? "url" : value?.key ? "key" : "none";
  return (
    <div className="space-y-2 rounded-xl border border-line-soft p-3">
      <p className="text-sm font-semibold text-ink">{CARD_LABEL[kind]}</p>
      <textarea aria-label={`Image direction for ${CARD_LABEL[kind]}`} rows={2} maxLength={600} className={`${inputClass} text-sm`}
        placeholder="Image direction: what the picture should show" value={direction} onChange={e => onDirection(e.target.value)} />
      <select aria-label={`Picture for ${CARD_LABEL[kind]}`} className={inputClass}
        value={mode === "key" ? value!.key : mode === "url" ? "__url" : ""}
        onChange={e => {
          const v = e.target.value;
          if (!v) onChange(null);
          else if (v === "__url") onChange({ src: "", alt: value?.alt ?? "" });
          else onChange({ key: v, alt: value?.alt ?? "" });
        }}>
        <option value="">No picture</option>
        {Object.entries(ILLUSTRATIONS).map(([k, i]) => <option key={k} value={k}>{i.name}</option>)}
        <option value="__url">Image from a URL…</option>
      </select>
      {mode === "url" && <input aria-label="Image URL (https)" placeholder="https://…" className={inputClass} value={value!.src ?? ""} onChange={e => onChange({ ...value!, src: e.target.value })} />}
      {mode !== "none" && (
        <>
          <input aria-label="Description of the picture (alt text)" placeholder="Describe the picture for screen readers" className={inputClass} value={value!.alt} onChange={e => onChange({ ...value!, alt: e.target.value })} />
          {mode === "url" && <input aria-label="Credit" placeholder="Credit / licence" className={inputClass} value={value!.credit ?? ""} onChange={e => onChange({ ...value!, credit: e.target.value })} />}
          <Illustration image={value} className="aspect-[400/260] w-40 overflow-hidden rounded-lg border border-line" />
        </>
      )}
    </div>
  );
}

function FeedbackSummary({ c }: { c: ChallengeAdmin }) {
  const total = c.feedback?.count ?? 0;
  return (
    <Section title="Was this challenge worth their time?" hint="Answers from people who completed it. Private to editors.">
      {total === 0 ? <p className="text-sm text-muted">No answers yet.</p> : (
        <ul className="space-y-1.5">
          {WORTH_IT.map(o => {
            const n = c.feedback.ratings[String(o.rating) as "1" | "2" | "3" | "4"] ?? 0;
            return (
              <li key={o.rating} className="grid grid-cols-[9rem_1fr_2.5rem] items-center gap-2 text-sm">
                <span className="text-ink">{o.label}</span>
                <span className="h-2 overflow-hidden rounded-full bg-bronze-wash"><span className="block h-full rounded-full bg-bronze" style={{ width: `${(n / total) * 100}%` }} /></span>
                <span className="text-right tabular-nums text-muted">{n}</span>
              </li>
            );
          })}
        </ul>
      )}
      {c.feedback_comments.length > 0 && (
        <ul className="space-y-2 text-sm">
          {c.feedback_comments.slice(0, 20).map((f, i) => (
            <li key={i} className="rounded-lg bg-paper-deep/60 px-3 py-2">“{f.comment}” <span className="text-xs text-muted">· {WORTH_IT.find(o => o.rating === f.rating)?.label}</span></li>
          ))}
        </ul>
      )}
    </Section>
  );
}

function Responses({ id }: { id: string }) {
  const [items, setItems] = useState<AdminResponse[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const load = async () => {
    try {
      setItems(await api.admin.responses(id));
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't load responses.");
    }
  };
  useEffect(() => { void load(); }, [id]); // eslint-disable-line react-hooks/exhaustive-deps
  const update = async (r: AdminResponse, patch: Parameters<typeof api.admin.updateResponse>[1]) => {
    try {
      await api.admin.updateResponse(r.id, patch);
      await load();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't update.");
    }
  };
  return (
    <Section title="Community responses" hint="Curate Selected Approaches for intellectual diversity, not scores. Hide abusive responses.">
      {error && <ErrorNote message={error} />}
      {!items && !error && <Spinner />}
      {items?.length === 0 && <p className="text-sm text-muted">No responses yet.</p>}
      <ul className="space-y-3">
        {items?.map(r => (
          <li key={r.id} className={cx("rounded-xl border p-3 text-sm", r.hidden ? "border-danger/30 bg-danger-wash/40" : "border-line-soft")}>
            <p className="font-semibold text-ink">{r.title || "Untitled"} <span className="font-normal text-muted">· {r.is_sample ? "Sample" : r.display_name} · {formatDate(r.created_at)}</span></p>
            <details className="mt-1">
              <summary className="cursor-pointer text-bronze">Read</summary>
              <div className="mt-1 space-y-2">{paragraphs(r.body).map((p, i) => <p key={i} className="prose-response">{p}</p>)}</div>
            </details>
            {r.reports.length > 0 && (
              <ul className="mt-1 text-xs text-danger">{r.reports.map((rp, i) => <li key={i}>Reported: {rp.reason.replace("_", " ")} ({rp.status}){rp.details ? `: ${rp.details}` : ""}</li>)}</ul>
            )}
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <input aria-label="Selected approach label" placeholder="Selected label, e.g. The Conservation Plan" defaultValue={r.selected_label ?? ""} className={`${inputClass} max-w-64 py-1.5 text-sm`}
                onBlur={e => { const v = e.target.value.trim(); if (v !== (r.selected_label ?? "")) void update(r, v ? { selected_label: v, selected_position: r.selected_position ?? 9 } : { clear_selection: true }); }} />
              <Button variant="ghost" onClick={() => update(r, { hidden: !r.hidden })}>{r.hidden ? "Restore" : "Hide"}</Button>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Check({ ok, children }: { ok: boolean; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-sm">
      {ok ? <CircleCheck size={17} className="mt-0.5 shrink-0 text-ok" aria-label="Done" /> : <CircleX size={17} className="mt-0.5 shrink-0 text-danger" aria-label="Not yet" />}
      <span>{children}</span>
    </li>
  );
}

export default function AdminEdit() {
  const { id } = useParams();
  const isNew = !id || id === "new";
  const navigate = useNavigate();
  const [doc, setDoc] = useState<Doc | null>(isNew ? blank() : null);
  const [saved, setSaved] = useState<ChallengeAdmin | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [date, setDate] = useState("");
  const [dirty, setDirty] = useState(false);

  useEffect(() => {
    if (isNew) { setDoc(blank()); setSaved(null); return; }
    api.admin.get(id!).then(c => { setSaved(c); setDoc(fromAdmin(c)); setDate(c.release_date ?? ""); })
      .catch(e => setLoadError(e instanceof ApiError ? e.message : "Couldn't load the challenge."));
  }, [id, isNew]);

  if (loadError) return <Page><TopBar back="/admin" /><ErrorNote className="mt-6" message={loadError} /></Page>;
  if (!doc) return <Page><Spinner /></Page>;

  const set = <K extends keyof Doc>(k: K, v: Doc[K]) => { setDoc({ ...doc, [k]: v }); setMessage(null); setDirty(true); };
  const setRef = <K extends keyof Reference>(k: K, v: Reference[K]) => set("reference", { ...doc.reference, [k]: v });
  const setScore = (k: QualityCriterion, v: number) => set("quality", { ...doc.quality, scores: { ...doc.quality.scores, [k]: v }, assessed_by: "editor" });
  const setArea = (i: number, patch: Partial<Doc["investigation"][number]>) => set("investigation", doc.investigation.map((a, j) => (j === i ? { ...a, ...patch } : a)));

  const run = async (fn: () => Promise<ChallengeAdmin>, done: string) => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const c = await fn();
      setSaved(c);
      setDoc(fromAdmin(c));
      setDate(c.release_date ?? "");
      setDirty(false);
      setMessage(done);
      if (isNew) navigate(`/admin/${c.id}`, { replace: true });
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "That didn't work.");
    } finally {
      setBusy(false);
    }
  };
  const setClaim = (i: number, patch: Partial<ClaimDraft>) => set("council", doc.council.map((k, j) => (j === i ? { ...k, ...patch } : k)));
  const setEvidence = (i: number, patch: Partial<EvidenceDraft>) => set("evidence", doc.evidence.map((e, j) => (j === i ? { ...e, ...patch } : e)));
  const gutOptions = () => {
    const options = (doc.gut_call?.options ?? []).filter(o => o.label.trim());
    const ids: string[] = [];
    return options.map(o => {
      const id = o.id || optionId(o.label, [...ids, ...options.map(x => x.id).filter(Boolean)]);
      ids.push(id);
      return { id, label: o.label.trim() };
    });
  };
  const save = () => run(() => api.admin.save({ ...doc, slug: doc.slug || slugify(doc.title), number: doc.number || null,
    subjects: doc.subjects.map(s => s.trim()).filter(Boolean),
    evidence: doc.evidence.filter(e => e.title.trim()).map(fromDraft),
    council: doc.council.filter(k => k.claim.trim()).map(({ sourceTitle, sourceUrl, ...k }) => ({ ...k,
      source: sourceTitle.trim() ? { title: sourceTitle.trim(), url: sourceUrl.trim() } : null })),
    // (until two options have labels there is nothing to ask)
    gut_call: doc.gut_call && gutOptions().length >= 2 ? { question: doc.gut_call.question, options: gutOptions() } : null,
    reply: doc.reply.title.trim() ? doc.reply : null,
    reveal: { ...doc.reveal, further_reading: doc.reveal.further_reading.filter(f => f.title.trim()) },
    reference: { ...doc.reference, misconceptions: doc.reference.misconceptions.map(m => m.trim()).filter(Boolean) },
    quality: { ...doc.quality, assessed_at: new Date().toISOString() } }), "Saved.");

  const total = qualityTotal(doc.quality);
  const scored = QUALITY_CRITERIA.every(k => doc.quality.scores[k]);
  const unverified = doc.reference.sources.filter(s => s.critical && !s.verified).length;

  return (
    <Page wide>
      <TopBar back="/admin" center={<span className="eyebrow">{isNew ? "New challenge" : `Day ${saved?.number} · ${saved?.status}`}</span>}
        right={saved && <ButtonLink to={`/admin/${saved.id}/preview`} variant="ghost"><Eye size={16} /> Preview</ButtonLink>} />
      <h1 className="text-center text-[2rem]">{doc.title || "Untitled challenge"}</h1>
      {saved && <div className="mt-1 flex justify-center gap-2"><StatusChip status={saved.editorial_status} />{saved.origin === "ai" && <span className="inline-flex items-center gap-1 rounded-full border border-line px-2.5 py-0.5 text-xs font-semibold text-muted"><Sparkles size={12} /> AI draft</span>}</div>}
      {saved?.origin === "ai" && saved.editorial_status !== "approved" && (
        <Notice className="mt-4">
          Drafted by AI following the Challenge Standard. Read it critically: check every factual claim against the sources (and find better ones where needed),
          mark sources verified only once you have checked them, review the quality scores honestly, then approve, revise or reject.
        </Notice>
      )}

      <div className="mt-5 space-y-4">
        <Section title="Basics">
          <div className="grid gap-3 sm:grid-cols-[6rem_1fr]">
            <Field label="Day number" hint="Blank: next number">
              {fid => <input id={fid} type="number" min={1} className={inputClass} value={doc.number || ""} onChange={e => set("number", Number(e.target.value))} />}
            </Field>
            <Text label="Title" value={doc.title} onChange={v => { setDoc({ ...doc, title: v, slug: isNew ? slugify(v) : doc.slug }); setDirty(true); }} max={80} hint="Short, memorable, intriguing." />
          </div>
          <Text label="Short preview" value={doc.summary} onChange={v => set("summary", v)} rows={2} max={400} hint="One or two sentences that create curiosity without revealing the solution. Shown on the home screen." />
          <Field label="Primary disciplines" hint="Two or three fields that genuinely interact, separated by commas.">
            {fid => <input id={fid} className={inputClass} value={doc.subjects.join(", ")} onChange={e => set("subjects", e.target.value.split(",").map(s => s.trimStart()))} />}
          </Field>
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Challenge type">
              {fid => (
                <select id={fid} className={inputClass} value={doc.challenge_type} onChange={e => set("challenge_type", e.target.value as ChallengeType)}>
                  {Object.entries(TYPE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              )}
            </Field>
            <Field label="Research time (minutes)" hint="An estimate, not a limit.">
              {fid => <input id={fid} type="number" min={10} max={600} className={inputClass} value={doc.research_minutes ?? ""} onChange={e => set("research_minutes", e.target.value ? Number(e.target.value) : null)} />}
            </Field>
            <Field label="Scenario classification">
              {fid => (
                <select id={fid} className={inputClass} value={doc.scenario_kind} onChange={e => set("scenario_kind", e.target.value as ScenarioKind)}>
                  {Object.entries(SCENARIO_LABEL).map(([k, v]) => <option key={k} value={k}>{v.replace(/ (scenario|case)$/, "")}</option>)}
                </select>
              )}
            </Field>
          </div>
          <Text label="Scenario note" value={doc.scenario_note} onChange={v => set("scenario_note", v)} max={300} hint="Distinguish documented facts from invented details." />
        </Section>

        <Section title="The story" hint="Second person, concise enough to read comfortably on a phone. No spoilers.">
          <Text label="Role title" value={doc.role.title} onChange={v => set("role", { ...doc.role, title: v })} max={60} />
          <Text label="Role" value={doc.role.body} onChange={v => set("role", { ...doc.role, body: v })} rows={3} max={600} hint="Who am I, and what responsibility do I have?" />
          <Text label="The situation" value={doc.situation} onChange={v => set("situation", v)} rows={5} max={1200} hint="What is happening, and why does it matter?" />
          <Text label={`The task (card 6: ${TASK_HEADING[doc.challenge_type]})`} value={doc.final_task} onChange={v => set("final_task", v)} rows={3} max={800}
            hint="Specific enough to know what to produce, open enough to need independent reasoning." />
        </Section>

        <Section title="The case file" hint="One to three documents to examine: a letter with an agenda, a table of figures, a log, someone's account. The clues are in the documents, not in the narration. At least one is required for approval.">
          {doc.evidence.map((e, i) => (
            <div key={i} className="space-y-2 rounded-xl border border-line-soft p-3">
              <div className="flex flex-wrap gap-2">
                <select aria-label={`Document ${i + 1} kind`} className={`${inputClass} w-36`} value={e.kind} onChange={x => setEvidence(i, { kind: x.target.value as EvidenceKind })}>
                  {Object.entries(EVIDENCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
                <input aria-label={`Document ${i + 1} title`} placeholder="A letter from the city's richest man" className={`${inputClass} min-w-48 flex-1`} value={e.title} maxLength={120}
                  onChange={x => setEvidence(i, { title: x.target.value })} />
                <Remove label={`Remove document ${i + 1}`} onClick={() => set("evidence", doc.evidence.filter((_, j) => j !== i))} />
              </div>
              <input aria-label={`Document ${i + 1} source`} placeholder="Who it is from, or where it came from" className={inputClass} value={e.source} maxLength={160}
                onChange={x => setEvidence(i, { source: x.target.value })} />
              <textarea aria-label={`Document ${i + 1} text`} rows={e.kind === "table" ? 2 : 5} maxLength={2500} className={inputClass}
                placeholder={e.kind === "table" ? "A note under the table (optional)" : "The document itself, in its author's voice. Blank lines separate paragraphs."}
                value={e.body} onChange={x => setEvidence(i, { body: x.target.value })} />
              {e.kind === "table" && (
                <Field label="Table" hint={'One row per line, cells separated by "|". The first line is the headings. Up to 8 columns and 20 rows.'}>
                  {fid => <textarea id={fid} rows={6} className={`${inputClass} font-mono text-sm`} value={e.tableText} placeholder={"Street | Cases | Deaths\nMill Lane | 52 | 19"}
                    onChange={x => setEvidence(i, { tableText: x.target.value })} />}
                </Field>
              )}
              {e.kind === "map" && (
                <select aria-label={`Document ${i + 1} picture`} className={inputClass} value={e.image?.key ?? ""}
                  onChange={x => setEvidence(i, { image: x.target.value ? { key: x.target.value, alt: e.image?.alt ?? e.title } : null })}>
                  <option value="">No picture</option>
                  {Object.entries(ILLUSTRATIONS).map(([k, v]) => <option key={k} value={k}>{v.name}</option>)}
                </select>
              )}
              <label className="flex min-h-10 items-center gap-2 text-sm">
                <input type="checkbox" className="h-4 w-4 accent-[#3b281b]" checked={!e.is_fictional} onChange={x => setEvidence(i, { is_fictional: !x.target.checked })} />
                A real historical document (quoted or closely paraphrased), not part of the invented scenario
              </label>
            </div>
          ))}
          {doc.evidence.length < 3 && <Button variant="ghost" icon={Plus} onClick={() => set("evidence", [...doc.evidence, blankEvidence()])}>Add document</Button>}
        </Section>

        <Section title="The council" hint="Three to five claims from people in the scenario, judged from what people already know before investigating. At least one true and one false; each settled by well-established facts or by the case file; none may give the challenge away. Required for approval.">
          {doc.council.map((k, i) => (
            <div key={i} className="space-y-2 rounded-xl border border-line-soft p-3">
              <div className="flex gap-2">
                <input aria-label={`Claim ${i + 1} speaker`} placeholder="Who says it, e.g. Demetrius, your physician" className={inputClass} value={k.speaker} maxLength={80}
                  onChange={x => setClaim(i, { speaker: x.target.value })} />
                <Remove label={`Remove claim ${i + 1}`} onClick={() => set("council", doc.council.filter((_, j) => j !== i))} />
              </div>
              <textarea aria-label={`Claim ${i + 1}`} rows={2} maxLength={300} className={inputClass} placeholder="The claim, in their words"
                value={k.claim} onChange={x => setClaim(i, { claim: x.target.value })} />
              <div className="flex flex-wrap gap-2">
                <select aria-label={`Claim ${i + 1} is`} className={`${inputClass} w-32`} value={k.is_true === null ? "" : String(k.is_true)}
                  onChange={x => setClaim(i, { is_true: x.target.value === "" ? null : x.target.value === "true" })}>
                  <option value="">True or false?</option><option value="true">True</option><option value="false">False</option>
                </select>
                <select aria-label={`Claim ${i + 1} checked from`} className={`${inputClass} w-44`} value={k.basis}
                  onChange={x => setClaim(i, { basis: x.target.value as ClaimDraft["basis"] })}>
                  <option value="knowledge">Knowledge</option><option value="case_file">The case file</option>
                </select>
                {k.basis === "knowledge" && (
                  <select aria-label={`Claim ${i + 1} field`} className={`${inputClass} w-48`} value={k.subject} onChange={x => setClaim(i, { subject: x.target.value })}>
                    <option value="">Field…</option>
                    {doc.subjects.map(t => t.trim()).filter(Boolean).map(t => <option key={t} value={t}>{t}</option>)}
                  </select>
                )}
              </div>
              <textarea aria-label={`Claim ${i + 1} explanation`} rows={2} maxLength={700} className={inputClass}
                placeholder="Why it's true or false, in one to three sentences. Shown after answering." value={k.explanation} onChange={x => setClaim(i, { explanation: x.target.value })} />
              <div className="flex flex-wrap gap-2">
                <input aria-label={`Claim ${i + 1} source`} placeholder="Source (for a knowledge claim)" className={`${inputClass} min-w-48 flex-1`} value={k.sourceTitle}
                  onChange={x => setClaim(i, { sourceTitle: x.target.value })} />
                <input aria-label={`Claim ${i + 1} source URL`} placeholder="https://…" className={`${inputClass} min-w-48 flex-1`} value={k.sourceUrl}
                  onChange={x => setClaim(i, { sourceUrl: x.target.value })} />
              </div>
            </div>
          ))}
          {doc.council.length < 5 && <Button variant="ghost" icon={Plus} onClick={() => set("council", [...doc.council, blankClaim()])}>Add claim</Button>}
          {saved?.status === "published" && <p className="text-xs text-muted">This challenge is published: people&rsquo;s answers are kept by claim number, so reword a claim rather than reordering or replacing it.</p>}
        </Section>

        <Section title="The gut call and the reply" hint="Before investigating, people make one tap on their instinct; when submitting, their final call. Then they write their response as a reply to someone in the scenario.">
          <label className="flex min-h-10 items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 accent-[#3b281b]" checked={Boolean(doc.gut_call)}
              onChange={x => set("gut_call", x.target.checked ? { question: "", options: [{ id: "", label: "" }, { id: "", label: "" }] } : null)} />
            Ask for a gut call
          </label>
          {doc.gut_call && (
            <div className="space-y-2">
              <Text label="Question" value={doc.gut_call.question} max={140} onChange={v => set("gut_call", { ...doc.gut_call!, question: v })}
                hint={"Blank: \u201cBefore you investigate: what\u2019s your instinct?\u201d"} />
              <p className="text-sm font-semibold text-ink">Options <span className="font-normal text-muted">(2 to 4 real choices; &ldquo;Not sure yet&rdquo; and &ldquo;Something else&rdquo; are added automatically)</span></p>
              {doc.gut_call.options.map((o, i) => (
                <div key={i} className="flex gap-2">
                  <input aria-label={`Option ${i + 1}`} placeholder="Accept the offer" className={inputClass} value={o.label} maxLength={60}
                    onChange={x => set("gut_call", { ...doc.gut_call!, options: doc.gut_call!.options.map((y, j) => (j === i ? { ...y, label: x.target.value } : y)) })} />
                  {doc.gut_call!.options.length > 2 && <Remove label={`Remove option ${i + 1}`} onClick={() => set("gut_call", { ...doc.gut_call!, options: doc.gut_call!.options.filter((_, j) => j !== i) })} />}
                </div>
              ))}
              {doc.gut_call.options.length < 4 && <Button variant="ghost" icon={Plus} onClick={() => set("gut_call", { ...doc.gut_call!, options: [...doc.gut_call!.options, { id: "", label: "" }] })}>Add option</Button>}
              {saved?.status === "published" && <p className="text-xs text-muted">This challenge is published: rewording an option is fine, but removing one leaves people&rsquo;s recorded calls without a label.</p>}
            </div>
          )}
          <Text label="Reply title" value={doc.reply.title} max={80} onChange={v => set("reply", { ...doc.reply, title: v })} hint="Shown as the writing screen's heading, e.g. \u201cYour reply to Valerius\u201d. Required for approval." />
          <Text label="To" value={doc.reply.to} max={80} onChange={v => set("reply", { ...doc.reply, to: v })} hint="Who in the scenario will read it." />
          <Text label="What they need from it" value={doc.reply.prompt} rows={2} max={400} onChange={v => set("reply", { ...doc.reply, prompt: v })}
            hint="Their situation and what they'll do with your reply, e.g. \u201cHe will read your first few sentences closely.\u201d" />
        </Section>

        <Section title="Constraints" hint="Three to five. Each must meaningfully affect the options; no arbitrary difficulty.">
          {doc.constraints.map((x, i) => (
            <div key={i} className="flex flex-wrap items-start gap-2">
              <select aria-label="Icon" className={`${inputClass} w-36`} value={x.icon} onChange={e => set("constraints", doc.constraints.map((y, j) => (j === i ? { ...y, icon: e.target.value } : y)))}>
                {Object.keys(CONSTRAINT_ICONS).map(k => <option key={k} value={k}>{k}</option>)}
              </select>
              <input aria-label={`Constraint ${i + 1}`} placeholder="Limited funds" className={`${inputClass} min-w-40 flex-1`} value={x.label} maxLength={80}
                onChange={e => set("constraints", doc.constraints.map((y, j) => (j === i ? { ...y, label: e.target.value } : y)))} />
              <input aria-label={`Detail for constraint ${i + 1}`} placeholder="Optional detail" className={`${inputClass} min-w-48 flex-[2]`} value={x.detail} maxLength={300}
                onChange={e => set("constraints", doc.constraints.map((y, j) => (j === i ? { ...y, detail: e.target.value } : y)))} />
              <Remove label={`Remove constraint ${i + 1}`} onClick={() => set("constraints", doc.constraints.filter((_, j) => j !== i))} />
            </div>
          ))}
          {doc.constraints.length < 6 && <Button variant="ghost" icon={Plus} onClick={() => set("constraints", [...doc.constraints, { label: "", detail: "", icon: "circle" }])}>Add constraint</Button>}
        </Section>

        <Section title="Your Investigation" hint="Three or four areas, one or two questions each. Never reveal or imply the answer. Essential and exploratory labels are for editors only.">
          {doc.investigation.map((a, i) => (
            <div key={i} className="space-y-2 rounded-xl border border-line-soft p-3">
              <div className="flex gap-2">
                <input aria-label={`Area ${i + 1}`} placeholder="Water Distribution" className={inputClass} value={a.title} maxLength={60} onChange={e => setArea(i, { title: e.target.value })} />
                <Remove label={`Remove area ${i + 1}`} onClick={() => set("investigation", doc.investigation.filter((_, j) => j !== i))} />
              </div>
              {a.questions.map((q, j) => (
                <div key={j} className="flex flex-wrap gap-2">
                  <input aria-label={`Area ${i + 1}, question ${j + 1}`} className={`${inputClass} min-w-56 flex-1`} value={q.text} maxLength={300}
                    onChange={e => setArea(i, { questions: a.questions.map((x, k) => (k === j ? { ...x, text: e.target.value } : x)) })} />
                  <select aria-label={`Area ${i + 1}, question ${j + 1}, priority`} className={`${inputClass} w-36`} value={q.priority}
                    onChange={e => setArea(i, { questions: a.questions.map((x, k) => (k === j ? { ...x, priority: e.target.value as Question["priority"] } : x)) })}>
                    <option value="essential">Essential</option><option value="exploratory">Exploratory</option>
                  </select>
                  {a.questions.length > 1 && <Remove label={`Remove area ${i + 1}, question ${j + 1}`} onClick={() => setArea(i, { questions: a.questions.filter((_, k) => k !== j) })} />}
                </div>
              ))}
              {a.questions.length < 2 && <Button variant="ghost" icon={Plus} onClick={() => setArea(i, { questions: [...a.questions, { text: "", priority: "exploratory" }] })}>Add question</Button>}
            </div>
          ))}
          {doc.investigation.length < 4 && <Button variant="ghost" icon={Plus} onClick={() => set("investigation", [...doc.investigation, { title: "", questions: [{ text: "", priority: "essential" }] }])}>Add area</Button>}
        </Section>

        <Section title="Difficulty guidance (shown to users)" hint="Same scenario for everyone. Difficulty changes the depth of reasoning expected, not the facts.">
          {LEVELS.map(d => <Text key={d} label={DIFFICULTY_LABEL[d]} value={doc.expectations[d]} rows={2} onChange={v => set("expectations", { ...doc.expectations, [d]: v })} />)}
        </Section>

        <Section title="Pictures" hint="A direction for every card, then a picture. Directly relevant, accurate to the setting, different on each card. No generic scenery.">
          <div className="grid gap-3 sm:grid-cols-2">
            {doc.cards.map((card, i) => (
              <ImagePicker key={card.kind} kind={card.kind} value={card.image} direction={card.direction}
                onChange={v => set("cards", doc.cards.map((k, j) => (j === i ? { ...k, image: v } : k)))}
                onDirection={v => set("cards", doc.cards.map((k, j) => (j === i ? { ...k, direction: v } : k)))} />
            ))}
          </div>
        </Section>

        <Section title="The reveal" hint="Shown only after someone submits: what actually happened, or what most people miss. Verified facts only; it is never a model answer. Required for approval.">
          <Text label="Reveal title" value={doc.reveal.title} max={120} onChange={v => set("reveal", { ...doc.reveal, title: v })} />
          <Text label="The reveal" value={doc.reveal.body} rows={8} max={4000} onChange={v => set("reveal", { ...doc.reveal, body: v })} hint="Blank lines separate paragraphs." />
          <div className="space-y-2">
            <p className="text-sm font-semibold text-ink">Further reading</p>
            {doc.reveal.further_reading.map((f, i) => {
              const patch = (p: Partial<typeof f>) => set("reveal", { ...doc.reveal, further_reading: doc.reveal.further_reading.map((b, j) => (j === i ? { ...b, ...p } : b)) });
              return (
                <div key={i} className="flex flex-wrap gap-2">
                  <input aria-label={`Reading ${i + 1} title`} placeholder="Title" className={`${inputClass} min-w-48 flex-1`} value={f.title} onChange={x => patch({ title: x.target.value })} />
                  <input aria-label={`Reading ${i + 1} URL`} placeholder="https://…" className={`${inputClass} min-w-48 flex-1`} value={f.url ?? ""} onChange={x => patch({ url: x.target.value })} />
                  <input aria-label={`Reading ${i + 1} note`} placeholder="Why read it" className={`${inputClass} min-w-48 flex-1`} value={f.note} onChange={x => patch({ note: x.target.value })} />
                  <Remove label={`Remove reading ${i + 1}`} onClick={() => set("reveal", { ...doc.reveal, further_reading: doc.reveal.further_reading.filter((_, j) => j !== i) })} />
                </div>
              );
            })}
            {doc.reveal.further_reading.length < 5 && <Button variant="ghost" icon={Plus} onClick={() => set("reveal", { ...doc.reveal, further_reading: [...doc.reveal.further_reading, { title: "", url: "", note: "" }] })}>Add reading</Button>}
          </div>
        </Section>

        <Section title="Private evaluation guide" hint="Never shown to users. The evaluator relies on it, so every fact must be accurate.">
          <Text label="Factual reference guide" value={doc.reference.background} onChange={v => setRef("background", v)} rows={8} hint="Verified facts, principles and assumptions. Required before approval." />
          <Text label="Core knowledge" value={doc.reference.core_knowledge} onChange={v => setRef("core_knowledge", v)} rows={3} />
          <Text label="Important uncertainties" value={doc.reference.uncertainties} onChange={v => setRef("uncertainties", v)} rows={3} />
          <Text label="Investigation map" value={doc.reference.investigation_map} onChange={v => setRef("investigation_map", v)} rows={3} hint="Essential and exploratory questions, and how the fields connect." />
          <div className="space-y-2">
            <p className="text-sm font-semibold text-ink">Plausible approaches <span className="font-normal text-muted">(at least three when the problem allows)</span></p>
            {doc.reference.approaches.map((a, i) => (
              <div key={i} className="space-y-2 rounded-xl border border-line-soft p-3">
                <div className="flex gap-2">
                  <input aria-label={`Approach ${i + 1} title`} placeholder="Title" className={inputClass} value={a.title}
                    onChange={e => setRef("approaches", doc.reference.approaches.map((b, j) => (j === i ? { ...b, title: e.target.value } : b)))} />
                  <Remove label={`Remove approach ${i + 1}`} onClick={() => setRef("approaches", doc.reference.approaches.filter((_, j) => j !== i))} />
                </div>
                {(["summary", "strengths", "weaknesses", "conditions"] as const).map(k => (
                  <input key={k} aria-label={`Approach ${i + 1} ${k}`} placeholder={k === "conditions" ? "Works when…" : k[0].toUpperCase() + k.slice(1)} className={inputClass}
                    value={a[k] ?? ""} onChange={e => setRef("approaches", doc.reference.approaches.map((b, j) => (j === i ? { ...b, [k]: e.target.value } : b)))} />
                ))}
              </div>
            ))}
            <Button variant="ghost" icon={Plus} onClick={() => setRef("approaches", [...doc.reference.approaches, { title: "", summary: "" }])}>Add approach</Button>
          </div>
          <Text label="Critical reasoning" value={doc.reference.critical_reasoning} onChange={v => setRef("critical_reasoning", v)} rows={3} hint="What separates a superficial answer from an excellent one." />
          <Text label="Common mistakes (one per line)" rows={4} value={doc.reference.misconceptions.join("\n")} onChange={v => setRef("misconceptions", v.split("\n"))} />
          <Text label="Evidence expectations" value={doc.reference.evidence_expectations} onChange={v => setRef("evidence_expectations", v)} rows={3} />
          {LEVELS.map(d => (
            <Text key={d} label={`What evaluators look for at ${DIFFICULTY_LABEL[d]}`} rows={2} value={doc.reference.difficulty_guide[d] ?? ""}
              onChange={v => setRef("difficulty_guide", { ...doc.reference.difficulty_guide, [d]: v })} />
          ))}
          <Text label="Fairness safeguards" value={doc.reference.fairness_notes} onChange={v => setRef("fairness_notes", v)} rows={2} />
          <Text label="Other notes for the evaluator" value={doc.reference.evaluator_notes} onChange={v => setRef("evaluator_notes", v)} rows={2} />
          <div className="space-y-2">
            <p className="text-sm font-semibold text-ink">Sources</p>
            <p className="text-xs text-muted">Mark a source verified only after checking it yourself. A challenge can&rsquo;t be approved while a critical source is unverified.</p>
            {doc.reference.sources.map((s, i) => {
              const patch = (p: Partial<typeof s>) => setRef("sources", doc.reference.sources.map((b, j) => (j === i ? { ...b, ...p } : b)));
              return (
                <div key={i} className="space-y-2 rounded-xl border border-line-soft p-3">
                  <div className="flex gap-2">
                    <input aria-label={`Source ${i + 1}`} placeholder="Title" className={inputClass} value={s.title} onChange={e => patch({ title: e.target.value })} />
                    <Remove label={`Remove source ${i + 1}`} onClick={() => setRef("sources", doc.reference.sources.filter((_, j) => j !== i))} />
                  </div>
                  <input aria-label={`Source ${i + 1} URL`} placeholder="https://…" className={inputClass} value={s.url ?? ""} onChange={e => patch({ url: e.target.value })} />
                  <input aria-label={`Source ${i + 1} note`} placeholder="What it supports" className={inputClass} value={s.note} onChange={e => patch({ note: e.target.value })} />
                  <div className="flex flex-wrap gap-4 text-sm">
                    <label className="flex min-h-10 items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#3b281b]" checked={Boolean(s.critical)} onChange={e => patch({ critical: e.target.checked })} /> Critical claim</label>
                    <label className="flex min-h-10 items-center gap-2"><input type="checkbox" className="h-4 w-4 accent-[#3b281b]" checked={Boolean(s.verified)} onChange={e => patch({ verified: e.target.checked })} /> I have verified it</label>
                  </div>
                </div>
              );
            })}
            <Button variant="ghost" icon={Plus} onClick={() => setRef("sources", [...doc.reference.sources, { title: "", note: "", url: "", verified: false, critical: true }])}>Add source</Button>
          </div>
        </Section>

        <Section title="Quality assessment" hint="Score honestly from 1 to 5. Publication bar: at least 4 on every criterion and 35 of 40 overall. A high score doesn't override a serious weakness.">
          <div className="grid gap-2 sm:grid-cols-2">
            {QUALITY_CRITERIA.map(k => (
              <label key={k} className="flex items-center justify-between gap-3 rounded-xl border border-line-soft px-3 py-2">
                <span className="text-sm"><span className="font-semibold text-ink">{CRITERION_LABEL[k][0]}</span><br /><span className="text-xs text-muted">{CRITERION_LABEL[k][1]}</span></span>
                <select aria-label={CRITERION_LABEL[k][0]} className={`${inputClass} w-20`} value={doc.quality.scores[k] ?? ""} onChange={e => setScore(k, Number(e.target.value))}>
                  <option value="">–</option>
                  {[1, 2, 3, 4, 5].map(n => <option key={n} value={n}>{n}</option>)}
                </select>
              </label>
            ))}
          </div>
          <p className={cx("text-sm font-semibold", scored && total >= 35 && QUALITY_CRITERIA.every(k => (doc.quality.scores[k] ?? 0) >= 4) ? "text-ok" : "text-ink")}>
            Total {total} / 40{doc.quality.assessed_by === "ai" ? " · scored by the AI that drafted it" : ""}
          </p>
          <Text label="Identified weaknesses" value={doc.quality.weaknesses ?? ""} onChange={v => set("quality", { ...doc.quality, weaknesses: v, assessed_by: "editor" })} rows={3} />
          {doc.quality.tests && doc.quality.tests.length > 0 && (
            <details className="text-sm">
              <summary className="cursor-pointer font-semibold text-bronze">The AI&rsquo;s quality tests</summary>
              <ul className="mt-2 space-y-1">{doc.quality.tests.map((t, i) => <li key={i}>{t.passed ? "Passed" : "Failed"}: <strong className="text-ink">{t.test}</strong>{t.note ? `. ${t.note}` : ""}</li>)}</ul>
            </details>
          )}
        </Section>

        {error && <ErrorNote message={error} />}
        {message && <Notice>{message}</Notice>}
        <Button size="lg" className="w-full" busy={busy} onClick={save}>{isNew ? "Create draft" : "Save changes"}</Button>

        {saved && (
          <Section title="Editorial review" hint="Only an Approved challenge can be published. Approving applies the standard's bar.">
            <div className="flex items-center gap-2 text-sm">Status: <StatusChip status={saved.editorial_status} /></div>
            <ul className="space-y-1.5">
              <Check ok={saved.evidence.length > 0}>A case file to examine</Check>
              <Check ok={Boolean(saved.reply)}>The response framed as a reply to someone in the scenario</Check>
              <Check ok={Boolean(saved.reveal)}>A reveal for after submitting</Check>
              <Check ok={saved.council.length >= 3 && saved.council.some(k => k.is_true) && saved.council.some(k => !k.is_true)}>
                A council of 3 to 5 claims, at least one true and one false
              </Check>
              <Check ok={Boolean(saved.gut_call)}>A gut call (recommended, not required)</Check>
              <Check ok={Boolean(saved.reference?.background.trim())}>Factual reference guide written</Check>
              <Check ok={unverified === 0}>{unverified === 0 ? "No unverified critical sources" : `${unverified} critical source${unverified === 1 ? "" : "s"} not yet verified`}</Check>
              <Check ok={!saved.quality_problem}>{saved.quality_problem ?? "Meets the quality bar"}</Check>
            </ul>
            {dirty && <p className="text-xs text-muted">Save your changes first; the checks above reflect the last saved version.</p>}
            <div className="flex flex-wrap gap-2">
              {(["approved", "needs_revision", "pending_verification", "rejected"] as EditorialStatus[]).filter(s => s !== saved.editorial_status).map(s => (
                <Button key={s} variant={s === "approved" ? "primary" : s === "rejected" ? "danger" : "secondary"} busy={busy} disabled={dirty}
                  onClick={() => run(() => api.admin.setEditorial(saved.id, s), `Marked ${EDITORIAL_LABEL[s]}.`)}>
                  {s === "approved" ? "Approve" : s === "rejected" ? "Reject" : `Mark ${EDITORIAL_LABEL[s].toLowerCase()}`}
                </Button>
              ))}
            </div>
          </Section>
        )}

        {saved && (
          <Section title="Schedule and publish" hint="A published challenge appears to everyone at 00:00 UTC on its release date and stays open until the next one is released.">
            <div className="flex flex-wrap items-end gap-2">
              <Field label="Release date (UTC)">
                {fid => <input id={fid} type="date" className={`${inputClass} w-48`} value={date} onChange={e => setDate(e.target.value)} />}
              </Field>
              <Button variant="secondary" busy={busy} disabled={!date || date === saved.release_date} onClick={() => run(() => api.admin.schedule(saved.id, date), `Scheduled for ${formatDate(date)}.`)}>Set date</Button>
              {saved.release_date && saved.status !== "published" && (
                <Button variant="ghost" busy={busy} onClick={() => run(() => api.admin.schedule(saved.id, null), "Date removed.")}>Clear date</Button>
              )}
            </div>
            <p className="text-sm">Status: <strong className="text-ink">{saved.status}</strong>{saved.release_date ? ` · releases ${formatDate(saved.release_date)}` : " · no release date"}</p>
            <div className="flex flex-wrap gap-2">
              {saved.status !== "published" && <Button busy={busy} disabled={saved.editorial_status !== "approved"} onClick={() => run(() => api.admin.setStatus(saved.id, "published"), "Published.")}>Publish</Button>}
              {saved.status === "published" && <Button variant="secondary" busy={busy} onClick={() => run(() => api.admin.setStatus(saved.id, "draft"), "Unpublished: back to draft.")}>Unpublish</Button>}
              {saved.status !== "archived" && <Button variant="ghost" busy={busy} onClick={() => run(() => api.admin.setStatus(saved.id, "archived"), "Archived.")}>Archive</Button>}
            </div>
            {saved.status !== "published" && saved.editorial_status !== "approved" && <p className="text-xs text-muted">Approve the challenge before publishing it.</p>}
          </Section>
        )}

        {saved && <FeedbackSummary c={saved} />}
        {saved && <Responses id={saved.id} />}
      </div>
    </Page>
  );
}
