// Test helpers: a server over an in-memory store, a scripted evaluator and a fixed clock.
import { RELEASE } from "../content/release.ts";
import { PilotServer } from "../server/api.ts";
import { MemoryStore } from "../server/store.ts";
import type { Evaluator, EvaluatorRequest, EvaluatorResult } from "../engine/evaluator.ts";
import type { SessionView } from "../server/dto.ts";

export class FakeEvaluator implements Evaluator {
  name = "fake";
  up = true;
  calls: EvaluatorRequest[] = [];
  reply: (req: EvaluatorRequest) => EvaluatorResult;
  constructor(reply: (req: EvaluatorRequest) => EvaluatorResult) { this.reply = reply; }
  async available() { return this.up; }
  async evaluate(req: EvaluatorRequest) { this.calls.push(req); return this.up ? this.reply(req) : { ok: false as const, reason: "unavailable" as const }; }
}

/** A well-formed evaluator reply. */
export function reply(o: Partial<{
  verdict: string; matched_option: string; criteria: { id: string; status: string; quote: string }[];
  misconceptions: string[]; unsafe_flags: string[]; cited_sources: string[]; feedback: string; next_question: string; escalate: boolean;
}> = {}): EvaluatorResult {
  return {
    ok: true, model: "test-model",
    value: {
      verdict: "correct", matched_option: "none", criteria: [], misconceptions: [], unsafe_flags: [], cited_sources: [],
      feedback: "Good reasoning.", next_question: "", escalate: false, ...o
    }
  };
}

/** Every criterion of a rubric met, quoting the learner. */
export function allMet(req: EvaluatorRequest, quote = "") {
  const rubric = RELEASE.rubrics.find(r => r.id === req.ctx.rubricId);
  return (rubric?.criteria ?? [{ id: "answer" }]).map(c => ({ id: c.id, status: "met", quote }));
}

export function makeServer(evaluator: Evaluator | null = null, store = new MemoryStore()) {
  let t = Date.parse("2026-12-01T15:00:00Z");
  let n = 0;
  const clock = {
    now: () => new Date(t),
    advance(ms: number) { t += ms; }
  };
  const server = new PilotServer({ release: RELEASE, store, evaluator, now: () => { t += 1000; return new Date(t); }, newId: () => `id${++n}` });
  return { server, store, clock: { ...clock, advanceDays: (d: number) => clock.advance(d * 86_400_000) } };
}

let k = 0;
export const key = () => `k${++k}`;

/** Answers the current question: the keyed choice, the right number, or the given text. */
export function correctAnswer(v: SessionView): { mode: "choice" | "numeric"; answer: string } {
  const item = RELEASE.items.find(i => i.id === v.item!.id)!;
  if (item.numeric) return { mode: "numeric", answer: String(item.numeric.answer) };
  return { mode: "choice", answer: item.key![0] };
}

export async function answer(server: PilotServer, v: SessionView, mode: "choice" | "numeric" | "typed", ans: string, extra: { confidence?: "sure" | "unsure" | "guess"; idempotencyKey?: string } = {}) {
  return server.submitAttempt({ sessionId: v.id, itemId: v.item!.id, revision: v.item!.revision, mode, answer: ans, idempotencyKey: extra.idempotencyKey ?? key(), ...(extra.confidence ? { confidence: extra.confidence } : {}) });
}

/** One step forward, answering correctly: "Continue" on screens without input, the keyed answer
 * on questions, an explanation (or "show me the lesson" when grading is unavailable), a case
 * reflection. */
export async function step(server: PilotServer, v: SessionView): Promise<SessionView> {
  switch (v.phase) {
    case "scene": case "outcome": case "feedback": case "checkpoint":
      return server.advance(v.id, v.phase);
    case "question": {
      if (v.mapping) {
        return server.mapAttempt({ sessionId: v.id, attemptId: v.mapping.attemptId, optionId: v.mapping.options[0].id });
      }
      const a = correctAnswer(v);
      return answer(server, v, a.mode, a.answer);
    }
    case "reflection":
      if (v.reflection!.pending) return server.skipReflection(v.id);
      return server.submitReflection({ sessionId: v.id, text: "Because of the margins and the options I'd keep.", idempotencyKey: key() });
    case "case":
      return server.finishCase({ sessionId: v.id, reflection: "I'd turn back earlier.", save: true });
    default:
      throw new Error(`stuck at ${v.phase}`);
  }
}

/** Steps until `until` holds or the session completes. */
export async function playCorrect(server: PilotServer, v: SessionView, opts: { until?: (v: SessionView) => boolean; maxSteps?: number } = {}) {
  for (let i = 0; i < (opts.maxSteps ?? 200); i++) {
    if (v.done || opts.until?.(v)) return v;
    v = await step(server, v);
  }
  throw new Error(`too many steps (at ${v.phase} ${v.item?.id ?? ""})`);
}
