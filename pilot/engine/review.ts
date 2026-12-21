// Adaptive review (handoff §9): what's due, in priority order, and which approved item to use.
import type { AnswerMode, ContentRelease, Item } from "./types.ts";
import type { MasteryState } from "./mastery.ts";

export interface ReviewEntry {
  objective: string;
  reason: "safety" | "prerequisite" | "overdue" | "due" | "below";
  priority: number;
  itemId: string;
  mode: AnswerMode;
}

const REASON_LABEL: Record<ReviewEntry["reason"], string> = {
  safety: "A safety-critical misconception to clear up",
  prerequisite: "Needed for the next part of your journey",
  overdue: "Overdue for review",
  due: "Due for review",
  below: "Show it without answer choices"
};
export const reviewReasonLabel = (r: ReviewEntry["reason"]) => REASON_LABEL[r];

/**
 * Priority: safety-critical misconceptions, then prerequisites for the next scene, then overdue,
 * then due, then objectives still below their evidence threshold. Never silently omits one:
 * anything assessed that needs review or is due appears.
 */
export function dueQueue(release: ContentRelease, mastery: Record<string, MasteryState>, opts: {
  nextObjectives?: string[]; recentItems?: string[]; preferredMode?: "choice" | "typed" | "mixed";
} = {}): ReviewEntry[] {
  const out: ReviewEntry[] = [];
  for (const o of release.objectives) {
    const s = mastery[o.id];
    if (!s?.assessed) continue;
    const mis = s.lastMisconception ? release.misconceptions.find(m => m.id === s.lastMisconception) : null;
    let reason: ReviewEntry["reason"] | null = null;
    if (s.needsReview && (mis?.safetyCritical || o.priority === "safety-critical")) reason = "safety";
    else if (opts.nextObjectives?.includes(o.id) && !s.meets) reason = "prerequisite";
    else if (s.overdue) reason = "overdue";
    else if (s.due || s.needsReview) reason = "due";
    else if (!s.meets) reason = "below";
    if (!reason) continue;
    const pick = chooseItem(release, o.id, s, opts.recentItems ?? [], opts.preferredMode ?? "mixed");
    if (!pick) continue;
    const priority = ["safety", "prerequisite", "overdue", "due", "below"].indexOf(reason);
    out.push({ objective: o.id, reason, priority, ...pick });
  }
  return out.sort((a, b) => a.priority - b.priority || a.objective.localeCompare(b.objective));
}

/** An approved alternate for the objective, avoiding recently seen items, in a mode that can
 * produce the evidence still missing. */
export function chooseItem(release: ContentRelease, objective: string, s: MasteryState, recent: string[], preferred: "choice" | "typed" | "mixed"):
  { itemId: string; mode: AnswerMode } | null {
  const pool = release.items.filter(i => i.objectives[0] === objective && i.status !== "retired");
  if (!pool.length) return null;
  const rank = (i: Item) => {
    const r = recent.lastIndexOf(i.id);
    const seen = r === -1 ? 0 : 100 - (recent.length - r); // older is better
    const changed = i.role === "variant" || i.role === "transfer" ? 0 : 1;
    return seen * 10 + changed;
  };
  const item = [...pool].sort((a, b) => rank(a) - rank(b) || a.id.localeCompare(b.id))[0];
  return { itemId: item.id, mode: modeFor(item, s, preferred) };
}

/** Typed when the learner already recognizes the answer and the objective needs recall. */
export function modeFor(item: Item, s: Pick<MasteryState, "level" | "required"> | null, preferred: "choice" | "typed" | "mixed"): AnswerMode {
  if (item.modes.includes("numeric")) return "numeric";
  if (preferred === "typed" && item.modes.includes("typed")) return "typed";
  if (preferred === "choice") return "choice";
  if (s && s.level >= 1 && s.required >= 2 && item.modes.includes("typed")) return "typed";
  return item.modes.includes("choice") ? "choice" : item.modes[0];
}
