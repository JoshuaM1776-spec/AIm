import { Globe, Table2 } from "lucide-react";
import { CallComparison, OTHER, UNSURE } from "../components/Calls.tsx";
import { useState } from "react";
import { Card, ErrorNote, Page, Spinner, TopBar, ButtonLink } from "../components/ui.tsx";
import { api } from "../lib/api.ts";
import { useChallenge } from "../lib/challenge.tsx";
import type { Stats } from "../lib/types.ts";
import { useLoad } from "../lib/useLoad.ts";

/** Score distribution: one series in bronze, the bucket holding your score in dark ink and labelled. */
function Distribution({ stats }: { stats: Stats }) {
  const [hover, setHover] = useState<number | null>(null);
  const [table, setTable] = useState(false);
  const dist = stats.distribution ?? [];
  const max = Math.max(1, ...dist.map(d => d.count));
  const mine = stats.your_score == null ? -1 : Math.min(9, Math.floor(stats.your_score / 10));
  const H = 150;
  return (
    <figure>
      <figcaption className="sr-only">Number of people by first-evaluation score, in bands of ten points.</figcaption>
      {table ? (
        <table className="w-full text-sm">
          <thead><tr className="text-left text-muted"><th className="py-1 font-semibold">Score</th><th className="py-1 text-right font-semibold">People</th></tr></thead>
          <tbody>
            {dist.map((d, i) => (
              <tr key={d.from} className="border-t border-line-soft">
                <td className="py-1">{d.from}–{d.to}{i === mine ? " (yours)" : ""}</td>
                <td className="py-1 text-right tabular-nums">{d.count.toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : (
        <div className="relative pt-8">
          {/* hairline baseline and the bars */}
          <div className="flex items-end gap-[2px] border-b border-line" style={{ height: H }}>
            {dist.map((d, i) => {
              const h = d.count ? Math.max(3, (d.count / max) * (H - 24)) : 0;
              return (
                <button key={d.from} type="button" className="relative flex h-full flex-1 items-end justify-center focus:outline-none"
                  onPointerEnter={() => setHover(i)} onPointerLeave={() => setHover(null)} onFocus={() => setHover(i)} onBlur={() => setHover(null)}
                  aria-label={`Scores ${d.from} to ${d.to}: ${d.count} ${d.count === 1 ? "person" : "people"}${i === mine ? ", including you" : ""}`}>
                  <span className={`block w-full max-w-6 rounded-t ${i === mine ? "bg-button" : "bg-bronze-soft"} ${hover === i ? "opacity-80" : ""}`} style={{ height: h }} />
                  {i === mine && (
                    <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap rounded-md bg-button px-2 py-0.5 text-xs font-semibold text-[#f8f1e6]" style={{ bottom: h + 6 }}>
                      You: {stats.your_score}
                    </span>
                  )}
                  {hover === i && i !== mine && (
                    <span className="pointer-events-none absolute left-1/2 z-10 -translate-x-1/2 whitespace-nowrap rounded-md border border-line bg-card px-2 py-1 text-xs shadow" style={{ bottom: h + 6 }}>
                      <strong className="font-semibold text-ink">{d.count.toLocaleString()}</strong> <span className="text-muted">scored {d.from}–{d.to}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          <div className="mt-1 flex justify-between text-xs text-muted tabular-nums" aria-hidden>
            {[0, 20, 40, 60, 80, 100].map(t => <span key={t}>{t}</span>)}
          </div>
        </div>
      )}
      <button type="button" onClick={() => setTable(t => !t)} className="mt-2 inline-flex min-h-10 items-center gap-1.5 text-xs font-semibold text-bronze">
        <Table2 size={14} /> {table ? "Show chart" : "Show as table"}
      </button>
    </figure>
  );
}

/** One bar list: how many people made each call. Single series, labelled in text, your call marked. */
function CallBars({ title, counts, options, total, yours }: {
  title: string; counts: Record<string, number>; options: { id: string; label: string }[]; total: number; yours: string | null;
}) {
  const rows = options.filter(o => (o.id !== UNSURE.id && o.id !== OTHER.id) || counts[o.id]);
  return (
    <figure>
      <figcaption className="font-serif text-[1.1rem] text-ink">{title}</figcaption>
      <ul className="mt-2 space-y-2.5">
        {rows.map(o => {
          const n = counts[o.id] ?? 0;
          const pct = Math.round((n / total) * 100);
          const mine = yours === o.id;
          return (
            <li key={o.id} aria-label={`${o.label}: ${n} of ${total} (${pct}%)${mine ? ", including you" : ""}`}>
              <div className="flex items-baseline justify-between gap-3 text-sm">
                <span className="text-ink">{o.label}{mine && <span className="ml-2 rounded-md bg-button px-1.5 py-0.5 text-[0.7rem] font-semibold text-[#f8f1e6]">You</span>}</span>
                <span className="tabular-nums text-ink-soft">{pct}%</span>
              </div>
              <div className="mt-1 h-2 rounded-full bg-bronze-wash" aria-hidden>
                <div className="bar-grow h-full rounded-full bg-bronze" style={{ width: `${(n / total) * 100}%` }} />
              </div>
            </li>
          );
        })}
      </ul>
    </figure>
  );
}

/** First instincts against final calls, once enough people have made both. */
function Calls({ calls, threshold }: { calls: NonNullable<Stats["calls"]>; threshold: number }) {
  const { options, responded, yours } = calls;
  const all = [...options, UNSURE, OTHER];
  return (
    <Card as="section" className="mt-4 px-4 py-4">
      <h2 className="text-lg">Did investigating change minds?</h2>
      {calls.gut && calls.final && calls.changed != null ? (
        <>
          <p className="mt-1 font-serif text-[1.6rem] leading-tight text-ink">
            {Math.round((calls.changed / responded) * 100)}% <span className="text-[1.1rem] text-ink-soft">changed their call after investigating</span>
          </p>
          <p className="text-xs text-muted">{calls.changed} of {responded} people. Starting unsure doesn&rsquo;t count as changing.</p>
          <div className="mt-4 space-y-5">
            <CallBars title="First instincts" counts={calls.gut} options={all} total={responded} yours={yours.gut} />
            <CallBars title="Final calls" counts={calls.final} options={all} total={responded} yours={yours.final} />
          </div>
        </>
      ) : (
        <p className="mt-1 text-sm">
          How instincts compare with final calls appears once at least {threshold} people have made both{responded ? ` (${responded} so far)` : ""}.
        </p>
      )}
      {(yours.gut || yours.final) && (
        <div className="mt-4 border-t border-line pt-3">
          <CallComparison options={options} gut={yours.gut} final={yours.final} />
        </div>
      )}
    </Card>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex-1 px-2 py-3 text-center">
      <p className="font-serif text-[2rem] font-semibold leading-none text-ink">{value}</p>
      <p className="mt-1 text-xs text-muted">{label}</p>
    </div>
  );
}

export default function Results() {
  const { challenge: c, work } = useChallenge();
  const { data: s, error, loading, reload } = useLoad(() => api.stats(c.number), [c.number]);
  return (
    <Page>
      <TopBar back={work.status === "submitted" ? `/c/${c.number}/evaluation` : "/"} />
      <header className="text-center">
        <Globe className="mx-auto text-bronze" size={30} strokeWidth={1.5} aria-hidden />
        <h1 className="mt-1 text-[2.2rem] leading-tight">Global Results</h1>
        <p className="mt-1">How everyone did on this challenge.</p>
        <p className="text-sm text-muted">Day {c.number} · {c.title}</p>
      </header>
      {loading && <Spinner />}
      {error && <ErrorNote className="mt-6" message={error.message} onRetry={reload} />}
      {s && (
        <div className="anim-fade">
          <div className="mt-6 text-center">
            <p className="font-serif text-[3.2rem] font-semibold leading-none text-ink tabular-nums">{s.submitted.toLocaleString()}</p>
            <p className="mt-1">{s.submitted === 1 ? "person has" : "people have"} completed this challenge</p>
          </div>

          {s.distribution ? (
            <Card className="mt-6 px-4 py-4">
              <h2 className="text-lg">First-evaluation scores</h2>
              <Distribution stats={s} />
            </Card>
          ) : (
            <Card className="mt-6 px-4 py-5 text-center text-sm">
              <p>The average and the spread of scores appear once at least {s.threshold} people have been evaluated{s.evaluated ? ` (${s.evaluated} so far)` : ""}.</p>
              <p className="mt-1 text-muted">Until then there aren&rsquo;t enough results for a fair picture.</p>
            </Card>
          )}

          <Card className="mt-4 flex divide-x divide-line">
            <Tile label="Your score" value={s.your_score != null ? String(s.your_score) : "—"} />
            <Tile label="Global average" value={s.average != null ? String(s.average) : "—"} />
            <Tile label="Median" value={s.median != null ? String(s.median) : "—"} />
          </Card>
          {s.council && (
            <Card as="section" className="mt-4 px-4 py-4">
              <h2 className="text-lg">The council</h2>
              {s.council.average != null ? (
                <p className="mt-1 font-serif text-[1.5rem] leading-tight text-ink">
                  {s.council.average.toLocaleString(undefined, { maximumFractionDigits: 1 })} of {s.council.claims} <span className="text-[1.05rem] text-ink-soft">claims judged rightly, on average</span>
                </p>
              ) : (
                <p className="mt-1 text-sm">The average appears once at least {s.threshold} people have judged the whole council{s.council.responded ? ` (${s.council.responded} so far)` : ""}.</p>
              )}
              {s.council.yours != null && <p className="mt-1 text-sm text-ink-soft">You: {s.council.yours} of {s.council.claims}.</p>}
            </Card>
          )}
          {s.calls && <Calls calls={s.calls} threshold={s.threshold} />}
          <p className="mt-3 text-center text-xs text-muted">
            First versions only, so revisions don&rsquo;t skew the comparison. Scores are an AI&rsquo;s judgement of writing and reasoning, not a ranking of people.
          </p>
          <div className="mt-6 flex flex-col gap-3">
            {work.status === "submitted"
              ? <ButtonLink to={`/c/${c.number}/community`} variant="secondary">Read &amp; learn from others</ButtonLink>
              : <ButtonLink to={c.is_open ? `/c/${c.number}` : "/"} arrow>{c.is_open ? "Take on this challenge" : "Today\u2019s challenge"}</ButtonLink>}
          </div>
        </div>
      )}
    </Page>
  );
}
