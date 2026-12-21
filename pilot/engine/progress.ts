// The three progress indicators, kept separate (handoff §9): journey, curriculum coverage and
// mastery. None of them is a chance of passing.
import type { ContentRelease } from "./types.ts";
import type { MasteryState } from "./mastery.ts";

export interface Indicators {
  journey: { done: number; total: number };
  coverage: { assessed: number; total: number; outOfScope: number };
  mastery: { meeting: number; total: number; needsReview: number; due: number; overdue: number; unassessed: number };
}

export function storyCheckpoints(release: ContentRelease): string[] {
  const playable = new Set(release.chapters.filter(c => c.status === "playable").map(c => c.id));
  return release.scenes.filter(s => playable.has(s.chapter)).sort((a, b) => a.order - b.order).map(s => s.checkpoint);
}

export function indicators(release: ContentRelease, checkpoints: string[], mastery: Record<string, MasteryState>): Indicators {
  const required = storyCheckpoints(release);
  const done = new Set(checkpoints);
  const states = release.objectives.map(o => mastery[o.id]);
  return {
    journey: { done: required.filter(c => done.has(c)).length, total: required.length },
    coverage: { assessed: states.filter(s => s.assessed).length, total: states.length, outOfScope: release.outOfScope.length },
    mastery: {
      meeting: states.filter(s => s.meets).length,
      total: states.length,
      needsReview: states.filter(s => s.needsReview).length,
      due: states.filter(s => s.due).length,
      overdue: states.filter(s => s.overdue).length,
      unassessed: states.filter(s => !s.assessed).length
    }
  };
}
