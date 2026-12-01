// The gut call (one tap before investigating), the final call (when submitting), and the reply
// framing. Committing to a first instinct is what makes the investigation feel like finding out
// whether you were right, rather than an assignment.
import { Check, Lock, Mail } from "lucide-react";
import { useId, useState } from "react";
import { ApiError } from "../lib/api.ts";
import type { CallOption, GutCall, Reply } from "../lib/types.ts";
import { cx, ErrorNote } from "./ui.tsx";

export const UNSURE: CallOption = { id: "unsure", label: "Not sure yet" };
export const OTHER: CallOption = { id: "other", label: "Something else" };

/** The label for a recorded call, including "unsure" and "other". */
export function callLabel(options: CallOption[], id: string | null | undefined) {
  if (!id) return null;
  return [...options, UNSURE, OTHER].find(o => o.id === id)?.label ?? id;
}

function OptionList({ options, value, onPick, disabled, name }: {
  options: CallOption[]; value: string | null; onPick: (id: string) => void; disabled?: boolean; name: string;
}) {
  return (
    <div role="radiogroup" aria-labelledby={name} className="mt-3 flex flex-col gap-2">
      {options.map(o => {
        const on = value === o.id;
        const quiet = o.id === UNSURE.id || o.id === OTHER.id;
        return (
          <button key={o.id} type="button" role="radio" aria-checked={on} disabled={disabled && !on}
            onClick={() => onPick(o.id)}
            className={cx("flex min-h-12 items-center gap-3 rounded-xl border px-4 py-2 text-left transition",
              on ? "border-button bg-button text-[#f8f1e6]" : "border-line bg-card text-ink hover:border-bronze-soft",
              quiet && !on && "border-dashed bg-transparent text-ink-soft",
              disabled && !on && "opacity-45")}>
            <span className={cx("grid h-5 w-5 shrink-0 place-items-center rounded-full border", on ? "border-[#f8f1e6]" : "border-ink/40")} aria-hidden>
              {on && <Check size={13} strokeWidth={3} />}
            </span>
            <span className={cx("font-medium leading-snug", quiet && !on && "font-normal")}>{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * "Before you investigate: what's your instinct?" One tap, recorded once. After submitting,
 * people see whether investigating changed their mind, and how everyone else called it.
 */
export function GutCallPicker({ gut, value, onCall, locked }: {
  gut: GutCall; value: string | null; onCall: (id: string) => Promise<void>; locked?: boolean;
}) {
  const id = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const shown = value ?? picked;
  const pick = async (option: string) => {
    if (value || busy || locked) return;
    setPicked(option);
    setBusy(true);
    setError(null);
    try {
      await onCall(option);
    } catch (e) {
      setPicked(null);
      setError(e instanceof ApiError ? e.message : "Couldn't record that. Please try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="rounded-2xl border border-bronze-soft/60 bg-bronze-wash/50 px-4 py-4" aria-busy={busy || undefined}>
      <p className="eyebrow">Your instinct</p>
      <h2 id={id} className="mt-0.5 text-[1.35rem] leading-snug">{gut.question}</h2>
      {!value && <p className="mt-1 text-sm text-ink-soft">One tap, no research yet. It isn&rsquo;t scored: it&rsquo;s there so you can see whether investigating changes your mind.</p>}
      <OptionList name={id} options={[...gut.options, UNSURE]} value={shown} onPick={pick} disabled={Boolean(value) || busy || locked} />
      {value && (
        <p className="mt-3 flex items-start gap-2 text-sm text-ink-soft" role="status">
          <Lock size={15} className="mt-0.5 shrink-0 text-bronze" aria-hidden />
          <span>Locked in. After you submit, you&rsquo;ll see whether you changed your mind, and how everyone else called it.</span>
        </p>
      )}
      {error && <ErrorNote className="mt-3" message={error} />}
    </section>
  );
}

/** The final call, asked when submitting. Can be changed until then. */
export function FinalCallPicker({ gut, value, onChange }: { gut: GutCall; value: string | null; onChange: (id: string) => void }) {
  const id = useId();
  return (
    <div className="mt-4 rounded-2xl border border-line bg-card/80 px-4 py-3">
      <p id={id} className="font-serif text-[1.15rem] text-ink">Your final call</p>
      <p className="text-sm text-muted">Which comes closest to what you&rsquo;ve recommended?</p>
      <OptionList name={id} options={[...gut.options, OTHER]} value={value} onPick={onChange} />
    </div>
  );
}

/** Who the response is written to, and what they need from it. */
export function ReplyHeader({ reply, className = "" }: { reply: Reply; className?: string }) {
  return (
    <section className={cx("rounded-2xl border border-line bg-[#fbf7ef] px-4 py-3", className)}>
      <p className="eyebrow flex items-center gap-1.5"><Mail size={13} aria-hidden /> Your reply</p>
      <h2 className="mt-0.5 text-[1.3rem] leading-snug">{reply.title}</h2>
      {reply.to && <p className="text-sm text-muted">To: {reply.to}</p>}
      {reply.prompt && <p className="mt-1.5 text-[0.97rem] leading-relaxed">{reply.prompt}</p>}
    </section>
  );
}

/** Before and after: what you thought before investigating, and what you concluded. */
export function CallComparison({ options, gut, final }: { options: CallOption[]; gut: string | null; final: string | null }) {
  if (!gut && !final) return null;
  const changed = gut && final && gut !== "unsure" && gut !== final;
  const verdict = !gut || !final ? null
    : gut === "unsure" ? "You started unsure and reached a view."
    : changed ? "You changed your mind after investigating."
    : "You stuck with your first instinct.";
  return (
    <div>
      <dl className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-xl border border-line bg-card px-2 py-2.5">
          <dt className="text-xs text-muted">Your instinct</dt>
          <dd className="mt-0.5 font-serif text-[1.05rem] leading-snug text-ink">{callLabel(options, gut) ?? "—"}</dd>
        </div>
        <div className="rounded-xl border border-line bg-card px-2 py-2.5">
          <dt className="text-xs text-muted">Your final call</dt>
          <dd className="mt-0.5 font-serif text-[1.05rem] leading-snug text-ink">{callLabel(options, final) ?? "—"}</dd>
        </div>
      </dl>
      {verdict && <p className="mt-2 text-center text-sm font-semibold text-ink">{verdict}</p>}
    </div>
  );
}
