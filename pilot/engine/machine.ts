// The journey state machine (handoff §11):
//   SCENE → QUESTION → SUBMITTED → OUTCOME → REFLECTION → FEEDBACK → CASE (optional)
//   → TRANSFER (required after remediation) → CHECKPOINT
// Correct low-risk answers skip reflection and case. Critical branches stop the simulated flight
// and rewind. The server computes every next state from these rules; the client only asks.
import type { Attempt, ContentRelease, Item, Phase, Session } from "./types.ts";
import { reflectionExpected } from "./mastery.ts";

export const ALLOWED: Record<Phase, Phase[]> = {
  scene: ["question"],
  question: ["outcome"],
  outcome: ["reflection", "feedback"],
  reflection: ["reflection", "feedback"],
  feedback: ["case", "question", "checkpoint", "complete"],
  case: ["question", "checkpoint", "complete"],
  checkpoint: ["scene", "complete"],
  complete: []
};

export class TransitionError extends Error {
  code = "transition";
}

export function assertTransition(from: Phase, to: Phase) {
  if (!ALLOWED[from].includes(to)) throw new TransitionError(`Can't go from ${from} to ${to}`);
}

/** At most this many tries at one decision before the story continues from the safe choice. */
export const MAX_DECISION_TRIES = 3;
/** Explanation attempts before the cited lesson is shown (proposed default: two). */
export const MAX_REFLECTION_TRIES = 2;

/** Did the story show this attempt a safe (correct or acceptable) consequence? The story follows
 * the branch the learner saw; evidence follows the grade, which may still be pending. */
export function branchOk(release: ContentRelease, a: Attempt | undefined): boolean {
  const b = a?.branch ? release.branches.find(x => x.id === a.branch) : undefined;
  return !!b && (b.verdict === "correct" || b.verdict === "acceptable");
}

export function needsReflection(release: ContentRelease, item: Item, a: Attempt): boolean {
  return reflectionExpected(item, { verdict: branchOk(release, a) ? "correct" : "incorrect", confidence: a.confidence, coached: a.coached });
}

export interface StepCtx {
  release: ContentRelease;
  session: Session;
  item: Item;
  attempts: Attempt[];      // this session's attempts at the current item, oldest first
  caseAvailable: boolean;   // a matching case the learner hasn't studied
  caseDone: boolean;        // the case for this item was shown already
}

export type Next =
  | { phase: "case" }
  | { phase: "question"; itemId: string; why: "rewind" | "transfer" | "next" }
  | { phase: "checkpoint" }
  | { phase: "complete" };

/** Where the story goes after feedback (and, if shown, the case). */
export function afterFeedback(c: StepCtx): Next {
  const last = c.attempts[c.attempts.length - 1];
  const first = c.attempts[0];
  const firstOk = branchOk(c.release, first);
  const wrong = !branchOk(c.release, last);
  const story = c.session.kind === "story";
  const judgment = c.item.role === "decision" || c.item.role === "transfer";
  const wantsCase = !!first && (!firstOk || (c.item.safetyCritical && judgment));
  if (story && c.caseAvailable && !c.caseDone && wantsCase) return { phase: "case" };

  if (c.session.kind === "review") {
    const i = c.session.queue.indexOf(c.item.id);
    const nxt = c.session.queue[i + 1];
    return nxt ? { phase: "question", itemId: nxt, why: "next" } : { phase: "complete" };
  }

  // A wrong decision rewinds to the decision point: a new attempt, never an overwrite.
  if (wrong && judgment && c.attempts.length < MAX_DECISION_TRIES) {
    return { phase: "question", itemId: c.item.id, why: "rewind" };
  }

  // Remediation owed: a changed-scenario item, unless the story itself is about to provide one.
  const scene = c.release.scenes.find(s => s.id === c.session.sceneId)!;
  const transferId = c.item.transferItem;
  if (first && !firstOk && transferId && !c.session.insertedFor && !onStoryPath(c.release, c.session, transferId)) {
    return { phase: "question", itemId: transferId, why: "transfer" };
  }

  // Back to the story: the item after the one a transfer was inserted for, or the next one.
  const anchor = c.session.insertedFor ?? c.item.id;
  const idx = scene.items.indexOf(anchor);
  const nextItem = scene.items[idx + 1];
  if (nextItem) return { phase: "question", itemId: nextItem, why: "next" };
  return { phase: "checkpoint" };
}

/** Is this item still ahead in the chapter's story? */
export function onStoryPath(release: ContentRelease, session: Session, itemId: string): boolean {
  const chapter = release.chapters.find(c => c.id === session.chapterId);
  if (!chapter) return false;
  const sceneIdx = chapter.scenes.indexOf(session.sceneId);
  for (const sid of chapter.scenes.slice(sceneIdx)) {
    const s = release.scenes.find(x => x.id === sid)!;
    const items = sid === session.sceneId ? s.items.slice(s.items.indexOf(session.insertedFor ?? session.itemId) + 1) : s.items;
    if (items.includes(itemId)) return true;
  }
  return false;
}

export function nextScene(release: ContentRelease, chapterId: string, sceneId: string): string | null {
  const ch = release.chapters.find(c => c.id === chapterId)!;
  const i = ch.scenes.indexOf(sceneId);
  return ch.scenes[i + 1] ?? null;
}
