// The case matcher (handoff §6, §11): rank by causal relevance (misconception, then objective),
// source quality and whether the learner has seen it. With no match, the caller falls back to
// the item's reference lesson; nothing is invented.
import type { Case, ContentRelease } from "./types.ts";

const QUALITY: Record<Case["kind"], number> = { report: 2, "self-report": 1, composite: 0 };

export function matchCase(release: ContentRelease, want: { objectives: string[]; misconceptions: string[] }, studied: string[], allowDraft: boolean): Case | null {
  let best: { c: Case; score: number } | null = null;
  for (const c of release.cases) {
    if (studied.includes(c.id)) continue;
    const ok = c.status === "approved" || c.status === "published" || (allowDraft && c.status !== "retired");
    if (!ok) continue;
    const mis = c.misconceptions.filter(m => want.misconceptions.includes(m)).length;
    const obj = c.objectives.filter(o => want.objectives.includes(o)).length;
    if (!mis && !obj) continue;
    const score = mis * 10 + obj * 3 + QUALITY[c.kind];
    if (!best || score > best.score) best = { c, score };
  }
  return best?.c ?? null;
}
