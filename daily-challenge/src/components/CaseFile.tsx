// The case file: the documents on the desk. Letters read like letters, figures like a ledger,
// so the scenario is something to examine rather than a passage to read about.
import { Illustration } from "../illustrations/index.tsx";
import { paragraphs } from "../lib/text.ts";
import type { Evidence, EvidenceKind } from "../lib/types.ts";
import { cx } from "./ui.tsx";

export const EVIDENCE_LABEL: Record<EvidenceKind, string> = {
  letter: "Letter", note: "Note", report: "Report", table: "Figures", log: "Log", testimony: "Testimony",
  notice: "Notice", excerpt: "Excerpt", map: "Map",
};

// Written by a person, in their voice: set in the serif, like the page it came on.
const PERSONAL: EvidenceKind[] = ["letter", "testimony", "excerpt", "notice"];

function Table({ t }: { t: NonNullable<Evidence["table"]> }) {
  return (
    <div className="-mx-1 mt-3 overflow-x-auto px-1" tabIndex={0} role="region" aria-label="Table">
      <table className="w-full min-w-max border-collapse text-[0.88rem] tabular-nums">
        <thead>
          <tr className="border-b-2 border-ink/70 text-left">
            {t.columns.map((col, i) => (
              <th key={i} scope="col" className={cx("px-2 py-1.5 align-bottom font-semibold leading-tight text-ink", i > 0 && "text-right")}>{col}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {t.rows.map((row, r) => (
            <tr key={r} className="border-b border-line-soft last:border-line">
              {row.map((cell, i) =>
                i === 0
                  ? <th key={i} scope="row" className="px-2 py-1.5 text-left font-medium text-ink">{cell}</th>
                  : <td key={i} className="px-2 py-1.5 text-right">{cell}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export function EvidenceDoc({ e, index }: { e: Evidence; index: number }) {
  const personal = PERSONAL.includes(e.kind);
  return (
    <article className="relative rounded-xl border border-line bg-[#fbf7ef] px-4 pb-4 pt-3 shadow-[0_1px_0_rgba(43,32,24,.06),0_6px_16px_-10px_rgba(43,32,24,.35)]"
      aria-label={`Document ${index + 1}: ${e.title}`}>
      <div className="flex items-baseline justify-between gap-3">
        <p className="eyebrow">{EVIDENCE_LABEL[e.kind]}</p>
        {!e.is_fictional && <span className="text-[0.7rem] font-semibold uppercase tracking-wider text-muted">Historical source</span>}
      </div>
      <h3 className="mt-0.5 text-[1.25rem] leading-snug">{e.title}</h3>
      {e.source && <p className="text-sm italic text-muted">{e.source}</p>}
      {e.kind === "map" && e.image && <Illustration image={e.image} className="mt-3 aspect-[400/260] overflow-hidden rounded-lg border border-line" />}
      {e.body && (
        <div className={cx("mt-2.5 space-y-2.5 leading-relaxed text-ink-soft", personal ? "font-serif text-[1.08rem]" : "text-[0.96rem]",
          e.kind === "table" && "text-sm text-muted")}>
          {paragraphs(e.body).map((p, i) => <p key={i} className="prose-response">{p}</p>)}
        </div>
      )}
      {e.table && <Table t={e.table} />}
    </article>
  );
}

export function CaseFile({ evidence, className = "" }: { evidence: Evidence[]; className?: string }) {
  if (!evidence.length) return null;
  const allInvented = evidence.every(e => e.is_fictional);
  return (
    <div className={cx("space-y-4", className)}>
      {evidence.map((e, i) => <EvidenceDoc key={i} e={e} index={i} />)}
      {allInvented && <p className="text-center text-xs italic text-muted">These documents are part of the scenario.</p>}
    </div>
  );
}
