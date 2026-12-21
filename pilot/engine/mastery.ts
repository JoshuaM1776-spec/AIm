// Evidence and mastery (handoff §9). Attempts become observations by fixed rules; the mastery
// state and the review schedule are computed from those observations every time, never stored
// as an opaque score.
import type { Attempt, ContentRelease, Evidence, EvidenceLevel, Item, Objective, Reflection } from "./types.ts";

export const INTERVALS_DAYS = [1, 3, 7, 14, 30];
const DAY = 86_400_000;

type Ctx = Evidence["context"];
const ev = (e: Omit<Evidence, "id">, n: number): Evidence =>
  ({ id: `${e.attemptId ?? e.reflectionId}:${e.objective}:${n}${e.kind === "self-check" ? ":self" : ""}`, ...e });

/** Will this attempt be followed by an explanation check? (Then a transfer item's application
 * evidence waits for the explanation.) */
export function reflectionExpected(item: Item, a: Pick<Attempt, "verdict" | "confidence" | "coached">): boolean {
  if (!item.reflection || a.coached) return false;
  return a.verdict !== "correct" || item.safetyCritical || item.role === "transfer" || a.confidence === "guess";
}

/**
 * Grade-to-evidence rules for an answer:
 * - Pending, uncertain, partial and learner-mapped attempts earn nothing.
 * - A coached attempt (after this item's feedback) or one with hints is "coached": remediation, not mastery.
 * - A correct guess earns nothing (a correct multiple-choice guess cannot establish understanding).
 * - Otherwise: choice → recognition (1); typed or numeric → recall (2); a transfer item answered
 *   independently → application (4), unless an explanation is still to come.
 * - A wrong independent answer is a miss, which marks the objective for review.
 */
export function evidenceFromAttempt(item: Item, a: Attempt, context: Ctx): Evidence[] {
  if (a.status !== "graded" || !a.verdict || a.grader === "learner-mapped") return [];
  const base = { at: a.at, attemptId: a.id, itemId: item.id, context };
  const out: Evidence[] = [];
  item.objectives.forEach((objective, n) => {
    if (a.verdict === "incorrect") {
      if (a.coached) return;
      out.push(ev({ ...base, objective, kind: "miss", level: 0, independent: true, ...(a.misconceptions[0] ? { misconception: a.misconceptions[0] } : {}) }, n));
      return;
    }
    if (a.verdict !== "correct") return;
    if (a.coached || a.hintsUsed > 0) { out.push(ev({ ...base, objective, kind: "coached", level: 0, independent: false }, n)); return; }
    if (a.confidence === "guess") return;
    if (item.role === "transfer" && !reflectionExpected(item, a)) {
      out.push(ev({ ...base, objective, kind: "application", level: 4, independent: true }, n));
      return;
    }
    const recall = a.mode === "typed" || a.mode === "numeric";
    out.push(ev({ ...base, objective, kind: recall ? "recall" : "recognition", level: recall ? 2 : 1, independent: true }, n));
  });
  return out;
}

/**
 * Rules for a causal explanation:
 * - Adequate on the first try with no hints, after an answer that was itself correct and
 *   independent → understanding (3); on a transfer item → application (4).
 * - Adequate after hints, on the second try, or after a wrong, helped or guessed answer (the
 *   learner has seen the consequence by then) → coached: remediation complete, not mastery.
 * - An unsafe claim → a miss (needs review), whatever the verdict.
 * - Self-checked while grading is unavailable → self-check, which never counts. The explanation is
 *   still graded later, and that grade counts as if it had been graded on time.
 */
export function evidenceFromReflection(item: Item, r: Reflection, attempt: Attempt, context: Ctx): Evidence[] {
  const base = { at: r.at, reflectionId: r.id, attemptId: attempt.id, itemId: item.id, context };
  if (r.status !== "graded" || !r.evaluation) {
    if (r.status === "pending" && r.selfCheck) return item.objectives.map((objective, n) => ev({ ...base, attemptId: undefined, objective, kind: "self-check", level: 0, independent: false }, n));
    return [];
  }
  const e = r.evaluation;
  return item.objectives.flatMap((objective, n): Evidence[] => {
    if (e.unsafe.length) return [ev({ ...base, attemptId: undefined, objective, kind: "miss", level: 0, independent: true }, n)];
    if (e.verdict !== "correct") return [];
    const answeredIndependently = attempt.status === "graded" && attempt.verdict === "correct" && attempt.grader !== "learner-mapped"
      && !attempt.coached && attempt.hintsUsed === 0 && attempt.confidence !== "guess";
    if (r.tryNo > 1 || r.hintsShown > 0 || !answeredIndependently) return [ev({ ...base, attemptId: undefined, objective, kind: "coached", level: 0, independent: false }, n)];
    const applied = item.role === "transfer";
    return [ev({ ...base, attemptId: undefined, objective, kind: applied ? "application" : "understanding", level: applied ? 4 : 3, independent: true }, n)];
  });
}

export interface MasteryState {
  objective: string;
  level: EvidenceLevel;
  required: EvidenceLevel;
  meets: boolean;
  needsReview: boolean;
  assessed: boolean;
  stage: number | null;     // index into INTERVALS_DAYS
  dueAt: string | null;
  due: boolean;
  overdue: boolean;
  lastReviewed: string | null;
  misses: number;
  lastMisconception: string | null;
  evidence: number;
}

/** Answer evidence that shows the learner can now do it; an explanation alone doesn't clear review. */
const CLEARS: Evidence["kind"][] = ["recognition", "recall", "application"];

export function computeMastery(o: Objective, all: Evidence[], now: Date): MasteryState {
  const list = all.filter(e => e.objective === o.id).sort((a, b) => a.at.localeCompare(b.at));
  let level: EvidenceLevel = 0, needsReview = false, stage: number | null = null, due: number | null = null;
  let lastReviewed: string | null = null, misses = 0, lastMisconception: string | null = null, assessed = false;
  for (const e of list) {
    const t = Date.parse(e.at);
    if (e.kind !== "self-check") assessed = true;
    if (e.kind === "miss") {
      misses++; needsReview = true; stage = -1; due = t;
      if (e.misconception) lastMisconception = e.misconception;
      continue;
    }
    if (!e.independent || e.level === 0) continue;
    if (e.level > level) level = e.level;
    if (!CLEARS.includes(e.kind)) continue;
    needsReview = false;
    lastReviewed = e.at;
    if (stage === null || stage < 0) { stage = 0; due = t + INTERVALS_DAYS[0] * DAY; }
    else if (due !== null && t >= due) { stage = Math.min(stage + 1, INTERVALS_DAYS.length - 1); due = t + INTERVALS_DAYS[stage] * DAY; }
  }
  const n = now.getTime();
  return {
    objective: o.id, level, required: o.requiredEvidence,
    meets: level >= o.requiredEvidence && !needsReview,
    needsReview, assessed, stage, dueAt: due === null ? null : new Date(due).toISOString(),
    due: due !== null && due <= n, overdue: due !== null && n - due > DAY,
    lastReviewed, misses, lastMisconception, evidence: list.length
  };
}

export function masteryAll(release: ContentRelease, evidence: Evidence[], now: Date): Record<string, MasteryState> {
  return Object.fromEntries(release.objectives.map(o => [o.id, computeMastery(o, evidence, now)]));
}
