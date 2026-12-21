// Deterministic grading: multiple choice, numeric with tolerance, and short typed answers that an
// authored pattern accepts. Anything a pattern doesn't accept goes to the evaluator; a typed
// answer is never marked wrong just because it didn't match a pattern (handoff §4, §10).
import type { Branch, ContentRelease, Item, Verdict } from "./types.ts";

export interface Graded {
  verdict: Verdict;
  branch: string;
  misconceptions: string[];
  matchedOption: string | null;
}

export function branchVerdict(b: Branch): Verdict {
  return b.verdict === "correct" || b.verdict === "acceptable" ? "correct" : "incorrect";
}

export function findBranch(release: ContentRelease, id: string): Branch {
  const b = release.branches.find(x => x.id === id);
  if (!b) throw new Error(`Unknown branch ${id}`);
  return b;
}

export function gradeChoice(release: ContentRelease, item: Item, optionId: string): Graded {
  const opt = item.options?.find(o => o.id === optionId);
  if (!opt) throw new Error(`Item ${item.id} has no option ${optionId}`);
  const branch = findBranch(release, opt.branch);
  return {
    verdict: item.key?.includes(opt.id) ? "correct" : branchVerdict(branch),
    branch: branch.id,
    misconceptions: opt.misconception ? [opt.misconception] : [],
    matchedOption: opt.id
  };
}

/** Reads a number from what a learner typed: "17", "17.0 gal", "8,100 ft", "≈ 8100". */
export function parseNumber(raw: string): number | null {
  const m = raw.replace(/[\s\u00a0]/g, "").replace(/(\d),(?=\d{3}(?!\d))/g, "$1").match(/-?\d+(?:\.\d+)?/);
  if (!m) return null;
  const n = Number(m[0]);
  return Number.isFinite(n) ? n : null;
}

export function gradeNumeric(item: Item, raw: string): Graded & { value: number | null } {
  const k = item.numeric;
  if (!k) throw new Error(`Item ${item.id} is not numeric`);
  const value = parseNumber(raw);
  if (value === null) return { verdict: "incorrect", branch: k.wrongBranch, misconceptions: [], matchedOption: null, value };
  if (Math.abs(value - k.answer) <= k.tolerance) return { verdict: "correct", branch: k.correctBranch, misconceptions: [], matchedOption: null, value };
  const trap = k.traps.find(t => Math.abs(value - t.value) <= t.tolerance);
  if (trap) return { verdict: "incorrect", branch: trap.branch, misconceptions: [trap.misconception], matchedOption: null, value };
  return { verdict: "incorrect", branch: k.wrongBranch, misconceptions: [], matchedOption: null, value };
}

/** A typed answer an authored pattern accepts as correct, or null to send it to the evaluator. */
export function gradeTypedDeterministic(item: Item, text: string): Graded | null {
  if (!item.typedAccept?.length || !item.key?.length || !item.options) return null;
  const t = text.trim().toLowerCase();
  if (!t || t.length > 200) return null; // long answers carry reasoning; let the evaluator read them
  if (!item.typedAccept.some(p => new RegExp(p, "i").test(t))) return null;
  const opt = item.options.find(o => o.id === item.key![0])!;
  return { verdict: "correct", branch: opt.branch, misconceptions: [], matchedOption: opt.id };
}
