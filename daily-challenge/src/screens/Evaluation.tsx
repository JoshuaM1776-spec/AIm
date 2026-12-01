import { BookOpen, ChartColumn, Check, ChevronDown, ExternalLink, Globe, Lightbulb, PenLine, RotateCcw, Send, Share2, Sprout, ThumbsUp, Users } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { CallComparison } from "../components/Calls.tsx";
import { councilRow } from "../components/Council.tsx";
import { CATEGORY_META } from "../components/icons.tsx";
import { Laurel } from "../components/Laurel.tsx";
import { Button, ButtonLink, Card, cx, ErrorNote, Field, inputClass, Notice, Page, Spinner, TopBar } from "../components/ui.tsx";
import { api, ApiError } from "../lib/api.ts";
import { useAuth } from "../lib/auth.tsx";
import { useChallenge } from "../lib/challenge.tsx";
import { DIFFICULTY_LABEL, formatDate, HABIT_LABEL, type Habit, paragraphs, WORTH_IT } from "../lib/text.ts";
import type { Category, EvaluationRecord, Reveal, Submission } from "../lib/types.ts";
import { useLoad } from "../lib/useLoad.ts";

const CATS: Category[] = ["understanding", "reasoning", "clarity", "organization"];

export function ScoreMeters({ e, compare }: { e: EvaluationRecord; compare?: EvaluationRecord | null }) {
  return (
    <ul className="space-y-3.5">
      {CATS.map(k => {
        const meta = CATEGORY_META[k];
        const Icon = meta.icon;
        const v = e[k] ?? 0;
        const before = compare?.[k];
        const rationale = e.feedback?.rationales?.[k];
        return (
          <li key={k}>
            <details className="group">
              <summary className="flex cursor-pointer list-none items-center gap-3">
                <Icon size={22} strokeWidth={1.5} className="shrink-0 text-ink" aria-hidden />
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-serif text-[1.08rem] text-ink">{meta.label}</span>
                    <span className="font-serif text-[1.25rem] font-semibold text-ink">
                      {v}
                      {before != null && before !== v && (
                        <span className="ml-1.5 align-middle font-sans text-xs font-semibold text-muted">{v > before ? "+" : "−"}{Math.abs(v - before)}</span>
                      )}
                    </span>
                  </div>
                  <div className="mt-1 h-2 overflow-hidden rounded-full bg-bronze-wash" aria-hidden>
                    <div className="bar-grow h-full rounded-full bg-bronze" style={{ width: `${v}%` }} />
                  </div>
                </div>
                {rationale && <ChevronDown size={16} className="shrink-0 text-muted transition group-open:rotate-180" aria-hidden />}
              </summary>
              {rationale && <p className="ml-[2.1rem] mt-1.5 text-sm text-ink-soft">{rationale}</p>}
            </details>
          </li>
        );
      })}
    </ul>
  );
}

function FeedbackBlock({ e }: { e: EvaluationRecord }) {
  const f = e.feedback;
  if (!f) return null;
  return (
    <div className="space-y-4">
      {f.summary && <p className="font-serif text-[1.15rem] leading-snug text-ink">{f.summary}</p>}
      <section>
        <h3 className="flex items-center gap-2 text-[1.2rem]"><ThumbsUp size={18} className="text-bronze" aria-hidden /> What You Did Well</h3>
        <ul className="mt-1 list-disc space-y-1.5 pl-5 marker:text-bronze">{f.did_well.map(x => <li key={x}>{x}</li>)}</ul>
      </section>
      <section>
        <h3 className="flex items-center gap-2 text-[1.2rem]"><PenLine size={18} className="text-bronze" aria-hidden /> Consider Further</h3>
        <ul className="mt-1 list-disc space-y-1.5 pl-5 marker:text-bronze">{f.consider_further.map(x => <li key={x}>{x}</li>)}</ul>
      </section>
      {f.factual_concerns && f.factual_concerns.length > 0 && (
        <section>
          <h3 className="text-[1.1rem]">Facts to check</h3>
          <ul className="mt-1 list-disc space-y-1 pl-5 text-sm">{f.factual_concerns.map(x => <li key={x}>{x}</li>)}</ul>
        </section>
      )}
      <section className="rounded-xl bg-bronze-wash/60 px-4 py-3">
        <h3 className="flex items-center gap-2 text-[1.2rem]"><Sprout size={18} className="text-bronze" aria-hidden /> To Keep Growing</h3>
        <p className="mt-1">{f.keep_growing}</p>
      </section>
      {f.habits && f.habits.length > 0 && (
        <section>
          <h3 className="text-[1.2rem]">How you thought</h3>
          <p className="text-xs text-muted">Habits this decision shows, in your own words. They add up on your Progress page.</p>
          <ul className="mt-2 space-y-2">
            {f.habits.filter(h => h.habit in HABIT_LABEL).map(h => (
              <li key={h.habit} className="border-l-2 border-bronze-soft pl-3">
                <p className="font-semibold text-ink">{HABIT_LABEL[h.habit as Habit]}</p>
                <p className="text-sm italic text-ink-soft">&ldquo;{h.quote}&rdquo;</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function ResponseText({ s }: { s: Submission }) {
  return (
    <details className="rounded-2xl border border-line bg-card/70 px-4 py-3">
      <summary className="flex cursor-pointer list-none items-center justify-between font-semibold text-ink">
        Your {s.kind === "revision" ? "revised " : ""}response ({s.word_count} words) <ChevronDown size={16} aria-hidden />
      </summary>
      <div className="mt-3 space-y-3 text-[0.98rem] leading-relaxed">
        {paragraphs(s.body).map((p, i) => <p key={i} className="prose-response">{p}</p>)}
      </div>
      <p className="mt-3 text-xs text-muted">Submitted {formatDate(s.created_at)} · {DIFFICULTY_LABEL[s.difficulty]}</p>
    </details>
  );
}

const POLL_MS = 4000;

/** Requests the evaluation if it has never been requested, and follows it until it finishes. */
function useEvaluation(s: Submission | undefined) {
  const { refresh } = useChallenge();
  const [error, setError] = useState<ApiError | null>(null);
  const [working, setWorking] = useState(false);
  const requested = useRef<string | null>(null);

  const run = useCallback(async () => {
    if (!s) return;
    setError(null);
    setWorking(true);
    try {
      const status = await api.evaluate(s.id);
      if (status === "complete") await refresh();
      else {
        // another request is already evaluating it: wait for that one
        for (let i = 0; i < 45; i++) {
          await new Promise(r => setTimeout(r, POLL_MS));
          const a = await refresh();
          const e = a?.submissions.find(x => x.id === s.id)?.evaluation;
          if (e && e.status !== "pending") break;
        }
      }
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError("server", "Something went wrong. Your response is saved; please try again."));
      await refresh().catch(() => null);
    } finally {
      setWorking(false);
    }
  }, [s, refresh]);

  useEffect(() => {
    if (!s || requested.current === s.id) return;
    // Only ever start automatically when no evaluation exists yet; a failure waits for the person to retry.
    if (!s.evaluation || s.evaluation.status === "pending") {
      requested.current = s.id;
      void run();
    }
  }, [s, run]);

  return { error, working, retry: run };
}

function ShareCard() {
  const { work, setAttempt } = useChallenge();
  const { me, refreshMe } = useAuth();
  const a = work.attempt!;
  const [name, setName] = useState(me?.profile.display_name ?? "");
  const [title, setTitle] = useState("");
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const latest = a.submissions[a.submissions.length - 1];
  const act = async (fn: () => Promise<typeof a>) => {
    setBusy(true);
    setError(null);
    try {
      setAttempt(await fn());
      setOpen(false);
      void refreshMe();
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't update sharing. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card className="px-4 py-4">
      <div className="flex items-center gap-2">
        <Share2 size={18} className="text-bronze" aria-hidden />
        <h2 className="text-[1.25rem]">Share with the community</h2>
      </div>
      {a.shared ? (
        <>
          <p className="mt-1.5 text-sm">
            Shared as <strong className="font-semibold text-ink">{a.shared.display_name}</strong>
            {a.shared.title ? <>: &ldquo;{a.shared.title}&rdquo;</> : null}. Your scores and feedback stay private.
            {a.shared.hidden && <span className="block text-danger">Hidden while reports are reviewed.</span>}
          </p>
          {latest && latest.id !== a.shared.submission_id && (
            <Button variant="secondary" className="mt-3 w-full" busy={busy} onClick={() => act(() => api.publish(a.id, a.shared!.display_name, a.shared!.title))}>
              Share your revised version instead
            </Button>
          )}
          <Button variant="ghost" className="mt-2 w-full" busy={busy} onClick={() => act(() => api.unpublish(a.id))}>Remove from the community</Button>
        </>
      ) : !open ? (
        <>
          <p className="mt-1.5 text-sm">Your response is private. You can share it under a name of your choosing so others can learn from your approach. Scores and feedback are never shared.</p>
          <Button variant="secondary" className="mt-3 w-full" onClick={() => setOpen(true)}>Share my response…</Button>
        </>
      ) : (
        <form className="mt-3 space-y-3" onSubmit={e => { e.preventDefault(); void act(() => api.publish(a.id, name.trim(), title.trim())); }}>
          <Field label="Display name" hint="A pseudonym is fine. Shown with your response.">
            {id => <input id={id} className={inputClass} value={name} onChange={e => setName(e.target.value)} maxLength={40} required minLength={2} autoComplete="nickname" />}
          </Field>
          <Field label="Title for your approach (optional)" hint={`For example: "Health now, supply in stages"`}>
            {id => <input id={id} className={inputClass} value={title} onChange={e => setTitle(e.target.value)} maxLength={80} />}
          </Field>
          <p className="text-xs text-muted">You can remove it at any time.</p>
          <div className="flex gap-2">
            <Button type="submit" busy={busy} className="flex-1">Share publicly</Button>
            <Button variant="ghost" onClick={() => setOpen(false)}>Cancel</Button>
          </div>
        </form>
      )}
      {error && <ErrorNote className="mt-3" message={error} />}
    </Card>
  );
}

/** What actually happened, or what most people miss. Only after submitting. */
function RevealCard({ r }: { r: Reveal }) {
  return (
    <Card as="section" className="px-4 py-4">
      <p className="eyebrow flex items-center gap-1.5"><Lightbulb size={14} aria-hidden /> The reveal</p>
      <h2 className="mt-1 text-[1.45rem] leading-snug">{r.title}</h2>
      <div className="mt-2 space-y-3 text-[0.98rem] leading-relaxed">
        {paragraphs(r.body).map((p, i) => <p key={i} className="prose-response">{p}</p>)}
      </div>
      {r.further_reading.length > 0 && (
        <div className="mt-4 border-t border-line pt-3">
          <h3 className="eyebrow flex items-center gap-1.5"><BookOpen size={13} aria-hidden /> If you want more</h3>
          <ul className="mt-1.5 space-y-2 text-sm">
            {r.further_reading.map(f => (
              <li key={f.title}>
                {f.url && /^https:\/\//.test(f.url)
                  ? <a href={f.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1 font-semibold text-bronze underline-offset-2 hover:underline">{f.title} <ExternalLink size={12} aria-hidden /></a>
                  : <span className="font-semibold text-ink">{f.title}</span>}
                {f.note && <span className="text-muted"> · {f.note}</span>}
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  );
}

/** The council's verdicts on your judgement, and your instinct against your final call. */
function CallsCard() {
  const { challenge: c, work } = useChallenge();
  const council = work.council?.revealed ? work.council.answers : null;
  const calls = c.gut_call && (work.gutCall || work.finalCall);
  if (!council && !calls) return null;
  const right = council?.filter(x => x.correct).length ?? 0;
  return (
    <Card as="section" className="px-4 py-4">
      <p className="eyebrow">Before you investigated</p>
      {council && (
        <Link to={`/c/${c.number}/council`} className="mt-2 flex items-center justify-between gap-3 rounded-xl border border-line bg-card px-3 py-2.5 hover:border-bronze-soft">
          <span>
            <span className="block font-serif text-[1.1rem] text-ink">Your council: {right} of {council.length} judged rightly</span>
            <span className="block text-xs text-muted">See who was right, and why</span>
          </span>
          <span className="shrink-0 font-semibold tracking-[0.15em] text-ink-soft" aria-hidden>{councilRow(council.map(x => x.correct ?? null))}</span>
        </Link>
      )}
      {calls && <div className="mt-3"><CallComparison options={c.gut_call!.options} gut={work.gutCall} final={work.finalCall} /></div>}
      <Link to={`/c/${c.number}/results`} className="mt-3 flex items-center justify-center gap-1.5 text-sm font-semibold text-bronze">
        <Globe size={15} aria-hidden /> How everyone else did
      </Link>
    </Card>
  );
}

/** A spoiler-free line to send a friend: no answers, no reveal. */
function ShareDay() {
  const { challenge: c, work } = useChallenge();
  const [copied, setCopied] = useState(false);
  const line = !work.gutCall || !work.finalCall ? "I took it on."
    : work.gutCall === "unsure" ? "I started unsure and reached a view."
    : work.gutCall !== work.finalCall ? "Investigating changed my mind."
    : "My first instinct held up.";
  const council = work.council?.revealed ? ` Council ${councilRow(work.council.answers.map(x => x.correct ?? null))}.` : "";
  const text = `Daily Challenge, Day ${c.number}: ${c.title}.${council} ${line} Today's is open until 00:00 UTC.`;
  const url = window.location.origin;
  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: "Daily Challenge", text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text} ${url}`);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      /* cancelled, or no clipboard: nothing to do */
    }
  };
  return (
    <Button variant="ghost" className="w-full" icon={copied ? Check : Send} onClick={share}>
      {copied ? "Copied. No spoilers in it." : "Invite a friend to today's challenge"}
    </Button>
  );
}

/** "Was this challenge worth your time?" Helps editors learn what makes a good challenge. */
function WorthItCard() {
  const { challenge: c, work, setAttempt } = useChallenge();
  const a = work.attempt!;
  const [rating, setRating] = useState<number | null>(a.feedback?.rating ?? null);
  const [comment, setComment] = useState(a.feedback?.comment ?? "");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(Boolean(a.feedback));
  const [error, setError] = useState<string | null>(null);
  const save = async (r: number, text: string) => {
    setBusy(true);
    setError(null);
    try {
      const f = await api.rate(c.number, r, text);
      setAttempt({ ...a, feedback: f });
      setSaved(true);
    } catch (e) {
      setError(e instanceof ApiError ? e.message : "Couldn't save your answer.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <Card as="section" className="px-4 py-4">
      <p className="eyebrow">After completing the challenge</p>
      <h2 className="mt-1 text-[1.3rem]">Was this challenge worth your time?</h2>
      <p className="text-sm text-muted">Your answer helps us create better challenges. It&rsquo;s never shown to anyone else.</p>
      <fieldset className="mt-3" disabled={busy}>
        <legend className="sr-only">Was this challenge worth your time?</legend>
        <div className="space-y-1">
          {WORTH_IT.map(o => (
            <label key={o.rating} className="flex min-h-11 cursor-pointer items-center gap-3">
              <input type="radio" name="worth" className="h-4 w-4 accent-[#3b281b]" checked={rating === o.rating}
                onChange={() => { setRating(o.rating); setSaved(false); void save(o.rating, comment); }} />
              <span><span className="font-semibold text-ink">{o.label}</span> <span className="text-ink-soft">({o.detail})</span></span>
            </label>
          ))}
        </div>
      </fieldset>
      {rating !== null && (
        <form className="mt-2" onSubmit={e => { e.preventDefault(); void save(rating, comment); }}>
          <label htmlFor="worth-comment" className="text-sm text-ink">Anything that would have made it better? (optional)</label>
          <textarea id="worth-comment" rows={2} maxLength={500} className={`${inputClass} mt-1`} value={comment}
            onChange={e => { setComment(e.target.value); setSaved(false); }} />
          <div className="mt-2 flex items-center gap-3">
            <Button type="submit" variant="secondary" busy={busy} disabled={saved}>{saved ? "Thank you" : "Send"}</Button>
            {saved && <span className="text-xs text-muted" role="status">Saved. You can change your answer any time.</span>}
          </div>
        </form>
      )}
      {error && <ErrorNote className="mt-3" message={error} />}
    </Card>
  );
}

export default function Evaluation() {
  const { challenge: c, work } = useChallenge();
  const [params, setParams] = useSearchParams();
  const a = work.attempt;
  const initial = a?.submissions.find(s => s.kind === "initial");
  const revision = a?.submissions.find(s => s.kind === "revision");
  const showing = params.get("v") === "revision" && revision ? revision : params.get("v") === "initial" ? initial : revision ?? initial;
  const { error, working, retry } = useEvaluation(showing);
  const { data: reveal } = useLoad(() => api.reveal(c.number), [c.number], Boolean(initial));

  if (!a || !initial) return <Navigate to={work.status === "none" ? `/c/${c.number}` : `/c/${c.number}/write`} replace />;
  const e = showing?.evaluation ?? null;
  const pending = working || e?.status === "pending" || (!e && !error);
  const other = showing?.kind === "revision" ? initial.evaluation : null;

  return (
    <Page>
      <TopBar back="/" center={<span className="eyebrow">Day {c.number}</span>} />
      <h1 className="text-center text-[2.2rem] leading-tight">Your Evaluation</h1>
      <p className="text-center text-sm text-muted">{c.title} · {DIFFICULTY_LABEL[showing!.difficulty]}</p>

      {revision && (
        <div className="mx-auto mt-4 grid w-full max-w-xs grid-cols-2 rounded-full border border-line bg-card p-1 text-sm font-semibold" role="tablist" aria-label="Version">
          {([["initial", "First version"], ["revision", "Revision"]] as const).map(([v, label]) => (
            <button key={v} type="button" role="tab" aria-selected={showing?.kind === v} onClick={() => setParams({ v }, { replace: true })}
              className={cx("min-h-10 rounded-full", showing?.kind === v ? "bg-button text-[#f8f1e6]" : "text-ink")}>{label}</button>
          ))}
        </div>
      )}

      {pending && (
        <div className="mt-10 text-center">
          <Spinner label="Reading your response carefully" />
          <p className="mx-auto max-w-xs text-sm text-muted">This usually takes under a minute. You can leave this page; the evaluation will be waiting when you come back.</p>
          {reveal && (
            <div className="mt-8 space-y-4 text-left">
              <p className="eyebrow text-center">While you wait</p>
              <CallsCard />
              <RevealCard r={reveal} />
            </div>
          )}
        </div>
      )}

      {!pending && (error || e?.status === "failed") && (
        <div className="mt-8 space-y-3">
          <ErrorNote message={error?.message ?? "The last evaluation attempt didn't succeed. Your response is saved."} />
          {(error?.retryable ?? true) && error?.code !== "not_configured" && (
            <Button className="w-full" icon={RotateCcw} onClick={retry}>Try the evaluation again</Button>
          )}
          {error?.retryAfter && <p className="text-center text-xs text-muted">You can try again in about {Math.ceil(error.retryAfter / 60)} minutes.</p>}
        </div>
      )}

      {!pending && e?.status !== "complete" && reveal && (
        <div className="mt-6 space-y-4">
          <CallsCard />
          <RevealCard r={reveal} />
        </div>
      )}

      {!pending && e?.status === "complete" && e.overall != null && (
        <div className="anim-fade">
          <div className="mt-5">
            <Laurel>
              <p className="font-serif text-[3.6rem] font-semibold leading-none text-ink">{e.overall}</p>
              <p className="mt-1 font-serif text-lg text-muted">/ 100</p>
            </Laurel>
            {other?.overall != null && (
              <p className="mt-2 text-center text-sm text-ink">
                First version {other.overall} → revision {e.overall}{" "}
                <strong className="font-semibold">({e.overall - other.overall >= 0 ? "+" : "−"}{Math.abs(e.overall - other.overall)})</strong>
              </p>
            )}
          </div>
          <div className="mt-6"><ScoreMeters e={e} compare={other} /></div>
          <p className="mt-3 text-center text-xs text-muted">The overall score is the average of the four. Tap a category for the reason behind it.</p>

          <Card className="mt-6 px-4 py-4"><FeedbackBlock e={e} /></Card>

          <Notice className="mt-4 text-xs">
            {e.provider === "test"
              ? "Evaluated by the built-in test evaluator, not an AI model. This happens only on development servers."
              : "This is an AI's reading of one response: a guide for your growth, not a verdict. Scores are judgements and can vary; the feedback matters more than the number."}
          </Notice>

          <div className="mt-6 space-y-4">
            <CallsCard />
            {reveal && <RevealCard r={reveal} />}
          </div>

          <div className="mt-6 flex flex-col gap-3">
            {showing?.kind === "initial" && !revision && (
              <>
                <ButtonLink to={`/c/${c.number}/revise`} variant="primary" size="lg" arrow>Revise Your Response</ButtonLink>
                <p className="-mt-1 text-center text-xs text-muted">Optional, whenever you like. Both versions are kept; your first score is the one used in global results.</p>
              </>
            )}
            <ButtonLink to={`/c/${c.number}/community`} variant="secondary" className="w-full"><Users size={18} /> See how others approached it</ButtonLink>
            <ButtonLink to={`/c/${c.number}/results`} variant="secondary" className="w-full"><Globe size={18} /> Global results</ButtonLink>
            {c.is_open && <ShareDay />}
          </div>
        </div>
      )}

      <div className="mt-6 space-y-4">
        {showing && <ResponseText s={showing} />}
        {initial.evaluation?.status === "complete" && <WorthItCard />}
        {!pending && (initial.evaluation?.status === "complete" || a.shared) && <ShareCard />}
        <div className="flex justify-center gap-5 text-sm">
          <Link to={`/c/${c.number}/brief`} className="font-semibold text-bronze">Mission brief</Link>
          <Link to="/progress" className="inline-flex items-center gap-1 font-semibold text-bronze"><ChartColumn size={15} /> Your progress</Link>
        </div>
      </div>
    </Page>
  );
}
