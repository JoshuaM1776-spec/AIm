// The Aim Pilot API (handoff §11–12). Every grade, transition, evidence record and library save is
// decided here, from the pinned content release; the client only asks and renders the views it
// gets back. In the pilot this runs in the learner's browser against a local store. The same class
// can run behind HTTP in an edge function, where the answer keys and rubrics stay server-side.
//
//   startSession        POST /sessions            start or resume
//   view                GET  /sessions/:id        learner-visible state only
//   submitAttempt       POST /attempts            idempotent; returns the allowed next state
//   submitReflection    POST /reflections         grades an explanation against its rubric
//   advance             POST /transitions         validates and applies a transition
//   review / startReview GET /review/due          due concepts, approved variants
//   library             GET  /library
import type {
  AnswerMode, Attempt, Case, ContentRelease, Evidence, Item, LearnerRecord, Phase, Profile, Reflection, SceneArt, Session
} from "../engine/types.ts";
import { LEVEL_NAMES } from "../engine/types.ts";
import { findBranch, gradeChoice, gradeNumeric, gradeTypedDeterministic, parseNumber, type Graded } from "../engine/grade.ts";
import { buildAnswerRequest, buildReflectionRequest, validateEvaluation, type Evaluator } from "../engine/evaluator.ts";
import type { Evaluation } from "../engine/types.ts";
import { evidenceFromAttempt, evidenceFromReflection, masteryAll, type MasteryState } from "../engine/mastery.ts";
import { indicators } from "../engine/progress.ts";
import { dueQueue, modeFor, reviewReasonLabel } from "../engine/review.ts";
import { matchCase } from "../engine/cases.ts";
import { afterFeedback, assertTransition, branchOk, MAX_REFLECTION_TRIES, needsReflection, nextScene, type Next } from "../engine/machine.ts";
import { emptyRecord, type Store } from "./store.ts";
import type {
  CaseView, ChapterCard, CheckpointView, EvaluationView, EvaluatorStatus, FeedbackView, HomeView, ItemView, LibraryView,
  ObjectiveRow, OutcomeView, ReflectionView, ReviewView, SceneView, SessionView, SourceView, SubmitAnswer
} from "./dto.ts";

export class ApiError extends Error {
  code: string;
  constructor(code: string, message: string) { super(message); this.code = code; }
}

export interface ServerOptions {
  release: ContentRelease;
  store: Store;
  evaluator?: Evaluator | null;
  now?: () => Date;
  newId?: () => string;
}

const REVIEW_SIZE = 5;
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

export class PilotServer {
  readonly release: ContentRelease;
  private rec: LearnerRecord = emptyRecord("");
  private chain: Promise<unknown> = Promise.resolve();
  private ready: Promise<void>;
  private store: Store;
  private evaluator: Evaluator | null;
  private now: () => Date;
  private newId: () => string;

  constructor(o: ServerOptions) {
    this.release = o.release;
    this.store = o.store;
    this.evaluator = o.evaluator ?? null;
    this.now = o.now ?? (() => new Date());
    let n = 0;
    this.newId = o.newId ?? (() => (globalThis.crypto?.randomUUID?.() ?? `id-${Date.now().toString(36)}-${(n++).toString(36)}`));
    this.ready = this.load();
  }

  setEvaluator(e: Evaluator | null) { this.evaluator = e; }

  private async load() {
    const r = await this.store.load();
    this.rec = r && r.schema === 1 ? r : emptyRecord(this.release.id);
    if (this.rec.releaseId !== this.release.id) this.migrate();
  }

  /** A record from another release: history stays; open sessions restart safely at their scene. */
  private migrate() {
    for (const s of Object.values(this.rec.sessions)) {
      if (s.done) continue;
      const scene = this.release.scenes.find(x => x.id === s.sceneId);
      if (!scene || s.kind === "review") { s.done = true; s.phase = "complete"; continue; }
      Object.assign(s, this.freshItemState(scene.items[0]), { phase: "scene" as Phase, insertedFor: null, releaseId: this.release.id });
    }
    this.rec.releaseId = this.release.id;
  }

  /** Runs one request at a time, then saves. */
  private run<T>(fn: () => T | Promise<T>, write = true): Promise<T> {
    const p = this.chain.then(async () => {
      await this.ready;
      const out = await fn();
      if (write) await this.store.save(this.rec);
      return out;
    });
    this.chain = p.catch(() => undefined);
    return p;
  }

  // -------------------------------------------------------------------------------------------
  // Lookups
  // -------------------------------------------------------------------------------------------

  private item(id: string): Item {
    const i = this.release.items.find(x => x.id === id);
    if (!i) throw new ApiError("not_found", `No item ${id}`);
    return i;
  }
  private scene(id: string) {
    const s = this.release.scenes.find(x => x.id === id);
    if (!s) throw new ApiError("not_found", `No scene ${id}`);
    return s;
  }
  private chapter(id: string) {
    const c = this.release.chapters.find(x => x.id === id);
    if (!c) throw new ApiError("not_found", `No chapter ${id}`);
    return c;
  }
  private session(id: string): Session {
    const s = this.rec.sessions[id];
    if (!s) throw new ApiError("not_found", "That session doesn't exist.");
    return s;
  }
  private attempt(id: string): Attempt {
    const a = this.rec.attempts.find(x => x.id === id);
    if (!a) throw new ApiError("not_found", "No such attempt.");
    return a;
  }
  private objectiveTitle = (id: string) => this.release.objectives.find(o => o.id === id)?.title ?? id;
  private sourceView = (id: string, locator?: string): SourceView => {
    const s = this.release.sources.find(x => x.id === id)!;
    return { id, issuer: s.issuer, title: s.title, url: s.url, verified: s.verified, ...(locator ? { locator } : {}) };
  };
  private mastery(): Record<string, MasteryState> { return masteryAll(this.release, this.rec.evidence, this.now()); }
  private nowIso() { return this.now().toISOString(); }
  private sessionAttempts(s: Session) { return s.attemptIds.map(id => this.attempt(id)); }
  private freshItemState(itemId: string): Partial<Session> {
    return { itemId, attemptIds: [], reflectionIds: [], hintsShown: 0, reflectionHints: 0, mapping: null, caseId: null, caseDone: false };
  }
  private addEvidence(list: Evidence[]) {
    const have = new Set(this.rec.evidence.map(e => e.id));
    for (const e of list) if (!have.has(e.id)) this.rec.evidence.push(e);
  }
  private context(s: Session, item: Item): Evidence["context"] {
    if (s.kind === "review") return "review";
    return item.role === "transfer" || s.insertedFor ? "transfer" : "story";
  }
  private async evaluatorReady(): Promise<boolean> {
    if (!this.evaluator) return false;
    try { return await this.evaluator.available(); } catch { return false; }
  }
  private flag(item: Item, text: string) {
    this.rec.issues.push({ id: this.newId(), kind: "item", target: item.id, revision: item.revision, text, at: this.nowIso(), flaggedBy: "evaluator" });
  }

  // -------------------------------------------------------------------------------------------
  // Profile and home
  // -------------------------------------------------------------------------------------------

  saveProfile(p: Omit<Profile, "createdAt">) {
    return this.run(() => {
      this.rec.profile = { ...p, createdAt: this.rec.profile?.createdAt ?? this.nowIso() };
      return this.rec.profile;
    });
  }

  home(): Promise<HomeView> {
    return this.run(async () => {
      const m = this.mastery();
      const active = this.rec.activeSession ? this.rec.sessions[this.rec.activeSession] : null;
      const resume = active && !active.done ? {
        sessionId: active.id, chapter: this.chapter(active.chapterId).title,
        scene: active.kind === "review" ? "Review" : this.scene(active.sceneId).title, phase: active.phase
      } : null;
      return {
        profile: this.rec.profile,
        notice: this.release.notice, release: this.release.id,
        aircraft: { name: `${this.release.aircraft.name}${this.release.aircraft.fictional ? " (fictional)" : ""}`, notice: this.release.aircraft.notice },
        chapters: this.release.chapters.map(c => this.chapterCard(c.id)),
        resume,
        indicators: indicators(this.release, this.rec.checkpoints, m),
        reviewDue: this.dueList(m).length,
        evaluator: (await this.evaluatorReady() ? "ready" : "unavailable") as EvaluatorStatus,
        pendingGrades: this.rec.attempts.filter(a => a.status === "pending").length + this.rec.reflections.filter(r => r.status === "pending").length
      };
    }, false);
  }

  private chapterComplete(id: string) {
    const c = this.chapter(id);
    return c.status === "playable" && c.scenes.every(s => this.rec.checkpoints.includes(this.scene(s).checkpoint));
  }

  private chapterCard(id: string): ChapterCard {
    const c = this.chapter(id);
    const scenes = c.scenes.map(sid => this.scene(sid));
    const done = scenes.filter(s => this.rec.checkpoints.includes(s.checkpoint));
    let unlocked = true;
    const sceneStates = scenes.map(s => {
      const isDone = this.rec.checkpoints.includes(s.checkpoint);
      const state = isDone ? "done" as const : unlocked ? "open" as const : "locked" as const;
      const prev = scenes[scenes.indexOf(s) - 1];
      if (!isDone) unlocked = false;
      return { id: s.id, title: s.title, state, lockedBy: state === "locked" && prev ? `Finish ${prev.id} · ${prev.title} first` : null };
    });
    const prerequisites = c.prerequisites.map(p => {
      const pc = this.chapter(p);
      return { id: p, title: `Chapter ${pc.number} · ${pc.title}`, met: this.chapterComplete(p) };
    });
    const blockingPrereq = prerequisites.some(p => !p.met && this.chapter(p.id).status === "playable");
    const active = this.rec.activeSession ? this.rec.sessions[this.rec.activeSession] : null;
    let state: ChapterCard["state"];
    if (c.status === "planned") state = "planned";
    else if (blockingPrereq) state = "locked";
    else if (done.length === scenes.length) state = "complete";
    else if (done.length || (active && !active.done && active.chapterId === c.id)) state = "current";
    else state = "open";
    return {
      id: c.id, number: c.number, title: c.title, themes: c.themes, blurb: c.blurb, art: c.art, state,
      progress: { done: done.length, total: scenes.length }, prerequisites, scenes: sceneStates,
      upNext: sceneStates.find(s => s.state === "open")?.title ?? null
    };
  }

  // -------------------------------------------------------------------------------------------
  // Sessions
  // -------------------------------------------------------------------------------------------

  startSession(input: { chapterId: string; sceneId?: string }): Promise<SessionView> {
    return this.run(() => {
      const ch = this.chapter(input.chapterId);
      if (ch.status !== "playable") throw new ApiError("locked", `Chapter ${ch.number} isn't in this release yet.`);
      const card = this.chapterCard(ch.id);
      if (card.state === "locked") throw new ApiError("locked", "Finish the chapters before this one first.");
      const existing = Object.values(this.rec.sessions).find(s => s.kind === "story" && !s.done && s.chapterId === ch.id);
      if (existing && (!input.sceneId || input.sceneId === existing.sceneId)) {
        this.rec.activeSession = existing.id;
        return this.viewOf(existing);
      }
      let sceneId = input.sceneId;
      if (sceneId) {
        const st = card.scenes.find(s => s.id === sceneId);
        if (!st) throw new ApiError("not_found", "That scene isn't in this chapter.");
        if (st.state === "locked") throw new ApiError("locked", st.lockedBy ?? "That scene is locked.");
      } else {
        sceneId = card.scenes.find(s => s.state === "open")?.id ?? ch.scenes[0];
      }
      if (existing) existing.done = true; // starting elsewhere ends the old run; its history stays
      const scene = this.scene(sceneId);
      const now = this.nowIso();
      const s: Session = {
        id: this.newId(), kind: "story", releaseId: this.release.id, chapterId: ch.id, createdAt: now, updatedAt: now,
        sceneId: scene.id, phase: "scene", insertedFor: null, owed: [], queue: [], done: false,
        ...(this.freshItemState(scene.items[0]) as Required<Pick<Session, "itemId" | "attemptIds" | "reflectionIds" | "hintsShown" | "reflectionHints" | "mapping" | "caseId" | "caseDone">>)
      };
      this.rec.sessions[s.id] = s;
      this.rec.activeSession = s.id;
      return this.viewOf(s);
    });
  }

  view(sessionId: string): Promise<SessionView> {
    return this.run(() => this.viewOf(this.session(sessionId)), false);
  }

  /** Moves past a screen that has nothing to submit: scene, outcome, feedback, checkpoint. */
  advance(sessionId: string, from: Phase): Promise<SessionView> {
    return this.run(() => {
      const s = this.session(sessionId);
      if (s.done) return this.viewOf(s);
      if (s.phase !== from) return this.viewOf(s); // a repeated click: nothing to do
      const item = this.item(s.itemId);
      switch (from) {
        case "scene":
          this.go(s, "question");
          this.markSeen(item.id);
          break;
        case "outcome": {
          const a = this.sessionAttempts(s).at(-1)!;
          this.go(s, needsReflection(this.release, item, a) ? "reflection" : "feedback");
          break;
        }
        case "feedback":
          this.apply(s, afterFeedback(this.stepCtx(s)));
          break;
        case "checkpoint": {
          const next = s.kind === "story" ? nextScene(this.release, s.chapterId, s.sceneId) : null;
          if (next) {
            const scene = this.scene(next);
            this.go(s, "scene");
            Object.assign(s, this.freshItemState(scene.items[0]), { sceneId: scene.id, insertedFor: null });
          } else {
            this.go(s, "complete");
            s.done = true;
          }
          break;
        }
        default:
          throw new ApiError("transition", `Nothing to continue from ${from}.`);
      }
      return this.viewOf(s);
    });
  }

  private go(s: Session, to: Phase) {
    assertTransition(s.phase, to);
    s.phase = to;
    s.updatedAt = this.nowIso();
  }

  private stepCtx(s: Session) {
    const item = this.item(s.itemId);
    const attempts = this.sessionAttempts(s);
    return { release: this.release, session: s, item, attempts, caseAvailable: !!this.caseFor(s, item, attempts), caseDone: s.caseDone };
  }

  private caseFor(s: Session, item: Item, attempts: Attempt[]): Case | null {
    if (s.caseId) return this.release.cases.find(c => c.id === s.caseId) ?? null;
    const misconceptions = attempts.flatMap(a => a.misconceptions);
    return matchCase(this.release, { objectives: item.objectives, misconceptions }, Object.keys(this.rec.caseStudies), this.release.preview);
  }

  private apply(s: Session, next: Next) {
    switch (next.phase) {
      case "case": {
        const item = this.item(s.itemId);
        const c = this.caseFor(s, item, this.sessionAttempts(s))!;
        this.go(s, "case");
        s.caseId = c.id;
        this.rec.caseStudies[c.id] ??= { caseId: c.id, viewedAt: this.nowIso(), saved: false, bookmarked: false, version: 1 };
        return;
      }
      case "question":
        this.go(s, "question");
        if (next.why === "rewind") {
          Object.assign(s, { hintsShown: 0, mapping: null });
        } else if (next.why === "transfer") {
          Object.assign(s, this.freshItemState(next.itemId), { insertedFor: s.itemId });
        } else {
          Object.assign(s, this.freshItemState(next.itemId), { insertedFor: null });
        }
        this.markSeen(next.itemId);
        return;
      case "checkpoint": {
        this.go(s, "checkpoint");
        const cp = this.scene(s.sceneId).checkpoint;
        if (!this.rec.checkpoints.includes(cp)) this.rec.checkpoints.push(cp);
        return;
      }
      case "complete":
        this.go(s, "complete");
        s.done = true;
        return;
    }
  }

  private markSeen(itemId: string) {
    this.rec.seenItems = [...this.rec.seenItems.filter(x => x !== itemId), itemId].slice(-40);
  }

  // -------------------------------------------------------------------------------------------
  // Answers
  // -------------------------------------------------------------------------------------------

  saveDraft(sessionId: string, itemId: string, mode: AnswerMode, text: string, part: "answer" | "reflection" | "case" = "answer") {
    return this.run(() => {
      const key = `${sessionId}:${itemId}:${part}`;
      if (text) this.rec.drafts[key] = { text: text.slice(0, 4000), mode, at: this.nowIso() };
      else delete this.rec.drafts[key];
    });
  }

  revealHint(sessionId: string): Promise<SessionView> {
    return this.run(() => {
      const s = this.session(sessionId);
      if (s.phase !== "question" || s.mapping) throw new ApiError("transition", "Hints are for the question.");
      const item = this.item(s.itemId);
      if (s.hintsShown < item.hints.length) s.hintsShown++;
      return this.viewOf(s);
    });
  }

  submitAttempt(input: SubmitAnswer): Promise<SessionView> {
    return this.run(async () => {
      const s = this.session(input.sessionId);
      if (this.rec.idempotency[input.idempotencyKey]) return this.viewOf(s); // a retried submit: no duplicate evidence
      if (s.phase !== "question" || s.mapping) throw new ApiError("transition", "This question isn't waiting for an answer.");
      if (s.itemId !== input.itemId) throw new ApiError("stale", "That question has moved on.");
      const item = this.item(input.itemId);
      if (item.revision !== input.revision) throw new ApiError("stale", "This question was updated. Reload to see the current version.");
      if (!item.modes.includes(input.mode)) throw new ApiError("mode", "That answer mode isn't available for this question.");
      const answer = input.answer.trim().slice(0, 2000);
      if (!answer) throw new ApiError("empty", "Write or choose an answer first.");
      if (input.mode === "numeric" && parseNumber(answer) === null) throw new ApiError("number", `Enter a number${item.numeric ? ` in ${item.numeric.unit}` : ""}, like 12.5.`);

      const a: Attempt = {
        id: this.newId(), sessionId: s.id, releaseId: this.release.id, itemId: item.id, itemRevision: item.revision,
        mode: input.mode, answer, ...(input.confidence ? { confidence: input.confidence } : {}),
        hintsUsed: s.hintsShown, coached: s.attemptIds.length > 0, at: this.nowIso(),
        status: "graded", misconceptions: []
      };

      let g: Graded | null = null;
      if (input.mode === "choice") g = gradeChoice(this.release, item, answer);
      else if (input.mode === "numeric") g = gradeNumeric(item, answer);
      else g = gradeTypedDeterministic(item, answer);

      if (g) {
        Object.assign(a, { verdict: g.verdict, grader: "deterministic", branch: g.branch, matchedOption: g.matchedOption, misconceptions: g.misconceptions });
      } else {
        await this.gradeTyped(item, s, a);
      }

      this.rec.attempts.push(a);
      s.attemptIds.push(a.id);
      this.rec.idempotency[input.idempotencyKey] = a.id;
      delete this.rec.drafts[`${s.id}:${item.id}:answer`];

      if (a.branch) this.settle(s, item, a);
      else s.mapping = a.id; // the learner picks the closest authored option; nothing is invented
      return this.viewOf(s);
    });
  }

  /** A typed answer no pattern accepted: the evaluator reads it, or it waits as pending. */
  private async gradeTyped(item: Item, s: Session, a: Attempt) {
    if (!(await this.evaluatorReady())) { a.status = "pending"; return; }
    const scene = item.scene ? this.scene(item.scene) : null;
    const req = buildAnswerRequest(this.release, item, scene, a.answer);
    const res = await this.evaluator!.evaluate(req);
    if (!res.ok) { a.status = "pending"; return; }
    let ev;
    try { ev = validateEvaluation(res.value, req, this.release, res.model); } catch { a.status = "pending"; return; }
    this.applyAnswerEvaluation(item, a, ev);
    void s;
  }

  /** A validated grade for a typed answer. The story branch comes from the authored option the
   * grade matched; a branch the learner already saw (they mapped it themselves) is kept. */
  private applyAnswerEvaluation(item: Item, a: Attempt, ev: Evaluation) {
    a.evaluation = ev;
    a.status = "graded";
    a.grader = "evaluator";
    a.verdict = ev.verdict;
    const opt = ev.matchedOption ? item.options?.find(o => o.id === ev.matchedOption) : undefined;
    if (!a.branch) {
      a.matchedOption = opt?.id ?? null;
      if (ev.verdict === "correct") {
        const keyed = opt && item.key?.includes(opt.id) ? opt : item.options?.find(o => o.id === item.key?.[0]);
        a.branch = keyed?.branch;
      } else if (ev.verdict !== "uncertain" && opt) {
        a.branch = opt.branch;
      }
    }
    a.misconceptions = [...new Set([...a.misconceptions, ...(opt?.misconception ? [opt.misconception] : []), ...ev.misconceptions])];
    if (ev.escalate) this.flag(item, `Evaluator flagged a typed answer for review (${ev.verdict}${ev.notes.length ? `; ${ev.notes.join("; ")}` : ""}).`);
  }

  /** Learner fallback: which authored option is closest to what you wrote? */
  mapAttempt(input: { sessionId: string; attemptId: string; optionId: string }): Promise<SessionView> {
    return this.run(() => {
      const s = this.session(input.sessionId);
      if (s.mapping !== input.attemptId) return this.viewOf(s);
      const a = this.attempt(input.attemptId);
      const item = this.item(a.itemId);
      const opt = item.options?.find(o => o.id === input.optionId);
      if (!opt) throw new ApiError("bad_option", "Pick one of the options.");
      a.branch = opt.branch;
      a.matchedOption = opt.id;
      if (a.status === "pending") a.grader = "learner-mapped";
      if (opt.misconception && !a.misconceptions.includes(opt.misconception)) a.misconceptions.push(opt.misconception);
      s.mapping = null;
      this.settle(s, item, a);
      return this.viewOf(s);
    });
  }

  /** After an attempt has a branch: evidence, remediation owed, and the outcome screen. */
  private settle(s: Session, item: Item, a: Attempt) {
    this.addEvidence(evidenceFromAttempt(item, a, this.context(s, item)));
    const ok = branchOk(this.release, a);
    if (!a.coached && !ok) s.owed = [...new Set([...s.owed, ...item.objectives])];
    if (!a.coached && ok && (item.role === "transfer" || s.insertedFor || s.kind === "review")) s.owed = s.owed.filter(o => !item.objectives.includes(o));
    this.go(s, "outcome");
  }

  // -------------------------------------------------------------------------------------------
  // Explanations
  // -------------------------------------------------------------------------------------------

  reflectionHint(sessionId: string): Promise<SessionView> {
    return this.run(() => {
      const s = this.session(sessionId);
      if (s.phase !== "reflection") throw new ApiError("transition", "No explanation is being asked for.");
      const rubric = this.rubricFor(this.item(s.itemId));
      if (s.reflectionHints < this.reflectionHints(rubric).length) s.reflectionHints++;
      return this.viewOf(s);
    });
  }

  private rubricFor(item: Item) {
    const r = this.release.rubrics.find(x => x.id === item.reflection?.rubric);
    if (!r) throw new ApiError("not_found", "This question has no explanation rubric.");
    return r;
  }
  private reflectionHints(r: ReturnType<PilotServer["rubricFor"]>) {
    return [...r.criteria.filter(c => c.required), ...r.criteria.filter(c => !c.required)].map(c => c.hint);
  }

  submitReflection(input: { sessionId: string; text: string; idempotencyKey: string }): Promise<SessionView> {
    return this.run(async () => {
      const s = this.session(input.sessionId);
      if (this.rec.idempotency[input.idempotencyKey]) return this.viewOf(s);
      if (s.phase !== "reflection") throw new ApiError("transition", "No explanation is being asked for.");
      const text = input.text.trim().slice(0, 2000);
      if (!text) throw new ApiError("empty", "Write your explanation first.");
      const item = this.item(s.itemId);
      const rubric = this.rubricFor(item);
      const attempt = this.sessionAttempts(s).at(-1)!;
      const tries = s.reflectionIds.map(id => this.rec.reflections.find(r => r.id === id)!).filter(r => r.status !== "skipped");
      const r: Reflection = {
        id: this.newId(), sessionId: s.id, attemptId: attempt.id, itemId: item.id, rubricId: rubric.id, text,
        tryNo: tries.length + 1, hintsShown: s.reflectionHints, at: this.nowIso(), status: "pending"
      };
      this.rec.reflections.push(r);
      s.reflectionIds.push(r.id);
      this.rec.idempotency[input.idempotencyKey] = r.id;
      delete this.rec.drafts[`${s.id}:${item.id}:reflection`];
      await this.gradeReflection(s, item, attempt, r);
      this.afterReflection(s, item, r);
      return this.viewOf(s);
    });
  }

  private async gradeReflection(s: Session, item: Item, attempt: Attempt, r: Reflection): Promise<string | null> {
    if (!(await this.evaluatorReady())) return "unavailable";
    const rubric = this.rubricFor(item);
    const branch = attempt.branch ? findBranch(this.release, attempt.branch) : null;
    const question = branchOk(this.release, attempt) ? item.reflection!.promptIfCorrect : item.reflection!.prompt;
    const outcome = branch ? [branch.title, ...branch.consequence, branch.illustration ?? ""].filter(Boolean).join(" ") : "";
    const scene = item.scene ? this.scene(item.scene) : null;
    const req = buildReflectionRequest(this.release, item, scene, rubric, question, outcome, r.text);
    const res = await this.evaluator!.evaluate(req);
    if (!res.ok) return res.reason;
    try {
      r.evaluation = validateEvaluation(res.value, req, this.release, res.model);
    } catch {
      return "error";
    }
    r.status = "graded";
    if (r.evaluation.escalate) this.flag(item, `Evaluator flagged an explanation for review (${r.evaluation.verdict}${r.evaluation.unsafe.length ? `; unsafe: ${r.evaluation.unsafe.join(", ")}` : ""}).`);
    this.addEvidence(evidenceFromReflection(item, r, attempt, this.context(s, item)));
    return null;
  }

  private afterReflection(s: Session, item: Item, r: Reflection) {
    if (r.status === "pending") return; // the learner can retry grading or self-check
    const e = r.evaluation!;
    const done = e.verdict === "correct" || e.verdict === "uncertain" || e.unsafe.length > 0 || r.tryNo >= MAX_REFLECTION_TRIES;
    if (done) this.go(s, "feedback");
    void item;
  }

  retryReflection(sessionId: string): Promise<SessionView> {
    return this.run(async () => {
      const s = this.session(sessionId);
      if (s.phase !== "reflection") return this.viewOf(s);
      const r = this.lastReflection(s);
      if (!r || r.status !== "pending" || r.selfCheck) return this.viewOf(s);
      const item = this.item(s.itemId);
      await this.gradeReflection(s, item, this.attempt(r.attemptId), r);
      this.afterReflection(s, item, r);
      return this.viewOf(s);
    });
  }

  /** No evaluator: the learner checks their explanation against the criteria. Never earns mastery;
   * the explanation is graded later when an evaluator is available. */
  selfCheck(input: { sessionId: string; criteria: string[] }): Promise<SessionView> {
    return this.run(() => {
      const s = this.session(input.sessionId);
      if (s.phase !== "reflection") return this.viewOf(s);
      const r = this.lastReflection(s);
      if (!r || r.status !== "pending") throw new ApiError("transition", "There's nothing to check yet.");
      const item = this.item(s.itemId);
      const ids = this.rubricFor(item).criteria.map(c => c.id);
      r.selfCheck = input.criteria.filter(c => ids.includes(c));
      this.addEvidence(evidenceFromReflection(item, r, this.attempt(r.attemptId), this.context(s, item)));
      this.go(s, "feedback");
      return this.viewOf(s);
    });
  }

  /** “Show me the lesson”: no one is trapped in a loop. Nothing is earned. */
  skipReflection(sessionId: string): Promise<SessionView> {
    return this.run(() => {
      const s = this.session(sessionId);
      if (s.phase !== "reflection") return this.viewOf(s);
      const item = this.item(s.itemId);
      const attempt = this.sessionAttempts(s).at(-1)!;
      const r: Reflection = {
        id: this.newId(), sessionId: s.id, attemptId: attempt.id, itemId: item.id, rubricId: item.reflection!.rubric, text: "",
        tryNo: s.reflectionIds.length + 1, hintsShown: s.reflectionHints, at: this.nowIso(), status: "skipped"
      };
      this.rec.reflections.push(r);
      s.reflectionIds.push(r.id);
      this.go(s, "feedback");
      return this.viewOf(s);
    });
  }

  private lastReflection(s: Session) {
    const id = s.reflectionIds.at(-1);
    return id ? this.rec.reflections.find(r => r.id === id) ?? null : null;
  }

  // -------------------------------------------------------------------------------------------
  // Cases
  // -------------------------------------------------------------------------------------------

  /** Leaves the case: saved to the library only once the learner has reflected (handoff §6). */
  finishCase(input: { sessionId: string; reflection: string; save: boolean }): Promise<SessionView> {
    return this.run(() => {
      const s = this.session(input.sessionId);
      if (s.phase !== "case" || !s.caseId) return this.viewOf(s);
      const cs = this.rec.caseStudies[s.caseId];
      const text = input.reflection.trim().slice(0, 2000);
      if (text) { cs.reflection = text; cs.reflectedAt = this.nowIso(); }
      cs.saved = !!text && input.save;
      delete this.rec.drafts[`${s.id}:${s.itemId}:case`];
      s.caseDone = true;
      s.phase = "feedback"; // the case sits inside the feedback step; continue from there
      this.apply(s, afterFeedback(this.stepCtx(s)));
      return this.viewOf(s);
    });
  }

  bookmarkCase(caseId: string, on: boolean) {
    return this.run(() => {
      if (!this.release.cases.some(c => c.id === caseId)) throw new ApiError("not_found", "No such case.");
      const cs = this.rec.caseStudies[caseId] ??= { caseId, viewedAt: this.nowIso(), saved: false, bookmarked: false, version: 1 };
      cs.bookmarked = on;
      return cs;
    });
  }

  // -------------------------------------------------------------------------------------------
  // Review
  // -------------------------------------------------------------------------------------------

  private nextObjectives(): string[] {
    const s = this.rec.activeSession ? this.rec.sessions[this.rec.activeSession] : null;
    if (!s || s.done || s.kind !== "story") return [];
    return this.scene(s.sceneId).items.flatMap(i => this.item(i).objectives);
  }

  private dueList(m: Record<string, MasteryState>) {
    return dueQueue(this.release, m, { nextObjectives: this.nextObjectives(), recentItems: this.rec.seenItems, preferredMode: this.rec.profile?.mode ?? "mixed" });
  }

  review(): Promise<ReviewView> {
    return this.run(() => {
      const m = this.mastery();
      return {
        indicators: indicators(this.release, this.rec.checkpoints, m),
        due: this.dueList(m).map(e => ({ objective: e.objective, title: this.objectiveTitle(e.objective), reason: reviewReasonLabel(e.reason), itemId: e.itemId, mode: e.mode })),
        objectives: this.release.objectives.map(o => this.objectiveRow(o.id, m)),
        outOfScope: this.release.outOfScope.map(o => ({ title: o.title, reason: o.reason })),
        open: (() => {
          const o = Object.values(this.rec.sessions).find(x => x.kind === "review" && !x.done);
          return o ? { sessionId: o.id, index: Math.max(1, o.queue.indexOf(o.itemId) + 1), total: o.queue.length } : null;
        })(),
        recent: this.rec.attempts.slice(-12).reverse().map(a => ({
          at: a.at, item: this.item(a.itemId).prompt, mode: a.mode,
          verdict: a.status === "pending" ? "pending" : a.verdict ?? "—",
          context: this.rec.sessions[a.sessionId]?.kind === "review" ? "Review" : "Journey"
        }))
      };
    }, false);
  }

  /** Review by topic without changing the story position. */
  startReview(input: { objective?: string } = {}): Promise<SessionView> {
    return this.run(() => {
      const m = this.mastery();
      let entries = this.dueList(m);
      if (input.objective) {
        entries = entries.filter(e => e.objective === input.objective);
        if (!entries.length) {
          const pick = this.release.items.find(i => i.objectives[0] === input.objective && !this.rec.seenItems.slice(-3).includes(i.id))
            ?? this.release.items.find(i => i.objectives[0] === input.objective);
          if (pick) entries = [{ objective: input.objective, reason: "below", priority: 4, itemId: pick.id, mode: modeFor(pick, m[input.objective], this.rec.profile?.mode ?? "mixed") }];
        }
      }
      const queue = [...new Set(entries.map(e => e.itemId))].slice(0, REVIEW_SIZE);
      if (!queue.length) throw new ApiError("empty", "Nothing is due for review right now.");
      for (const s of Object.values(this.rec.sessions)) if (s.kind === "review" && !s.done) { s.done = true; s.phase = "complete"; }
      const now = this.nowIso();
      const first = this.item(queue[0]);
      const s: Session = {
        id: this.newId(), kind: "review", releaseId: this.release.id, chapterId: this.release.objectives.find(o => o.id === first.objectives[0])!.chapter,
        createdAt: now, updatedAt: now, sceneId: first.scene ?? "review", phase: "question", insertedFor: null, owed: [], queue, done: false,
        ...(this.freshItemState(first.id) as Required<Pick<Session, "itemId" | "attemptIds" | "reflectionIds" | "hintsShown" | "reflectionHints" | "mapping" | "caseId" | "caseDone">>)
      };
      this.rec.sessions[s.id] = s;
      this.markSeen(first.id);
      return this.viewOf(s);
    });
  }

  // -------------------------------------------------------------------------------------------
  // Library, notes, issues, data
  // -------------------------------------------------------------------------------------------

  library(): Promise<LibraryView> {
    return this.run(() => {
      const m = this.mastery();
      const cases = this.release.cases.flatMap(c => {
        const cs = this.rec.caseStudies[c.id];
        if (!cs) return [];
        return [{ ...this.caseView(c, null), state: cs.saved ? "saved" as const : cs.bookmarked ? "bookmarked" as const : "viewed" as const }];
      });
      const concepts = this.release.objectives.map(o => this.objectiveRow(o.id, m));
      return {
        cases,
        concepts,
        sources: this.release.sources.map(s => ({ ...this.sourceView(s.id), ...(s.note ? { note: s.note } : {}), ...(s.revision ? { revision: s.revision } : {}) })),
        notes: this.rec.notes.slice().reverse(),
        weak: concepts.filter(c => c.needsReview || (c.assessed && !c.meets)),
        issues: this.rec.issues.slice().reverse().map(i => ({ id: i.id, kind: i.kind, target: i.target, text: i.text, at: i.at, flaggedBy: i.flaggedBy }))
      };
    }, false);
  }

  addNote(target: string, text: string) {
    return this.run(() => {
      const t = text.trim().slice(0, 2000);
      if (!t) throw new ApiError("empty", "Write a note first.");
      const n = { id: this.newId(), target, text: t, at: this.nowIso() };
      this.rec.notes.push(n);
      return n;
    });
  }

  /** “Report an issue”, on every question and case (handoff §13). */
  reportIssue(input: { kind: "item" | "case" | "scene"; target: string; text: string }) {
    return this.run(() => {
      const t = input.text.trim().slice(0, 2000);
      if (!t) throw new ApiError("empty", "Say what looks wrong.");
      const revision = input.kind === "item" ? this.release.items.find(i => i.id === input.target)?.revision : undefined;
      const issue = { id: this.newId(), kind: input.kind, target: input.target, ...(revision ? { revision } : {}), text: t, at: this.nowIso(), flaggedBy: "learner" as const };
      this.rec.issues.push(issue);
      return issue;
    });
  }

  exportData(): Promise<string> {
    return this.run(() => JSON.stringify({ exportedAt: this.nowIso(), app: "Aim Pilot", release: this.release.id, record: this.rec }, null, 2), false);
  }

  deleteData() {
    return this.run(async () => {
      await this.store.clear();
      this.rec = emptyRecord(this.release.id);
    }, false);
  }

  /** Retry-safe grading job: grades answers and explanations saved while no evaluator was
   * available. Only now can they earn evidence. */
  processPending(): Promise<{ graded: number; left: number }> {
    return this.run(async () => {
      let graded = 0;
      if (!(await this.evaluatorReady())) return { graded, left: this.pendingCount() };
      for (const a of this.rec.attempts.filter(x => x.status === "pending")) {
        const item = this.release.items.find(i => i.id === a.itemId);
        if (!item || item.revision !== a.itemRevision) continue;
        const req = buildAnswerRequest(this.release, item, item.scene ? this.scene(item.scene) : null, a.answer);
        const res = await this.evaluator!.evaluate(req);
        if (!res.ok) break;
        let ev;
        try { ev = validateEvaluation(res.value, req, this.release, res.model); } catch { continue; }
        this.applyAnswerEvaluation(item, a, ev);
        graded++;
        const s = this.rec.sessions[a.sessionId];
        if (s && s.mapping === a.id) {
          // Still waiting on the learner to map it: the grade now chooses the branch.
          if (a.branch) { s.mapping = null; this.settle(s, item, a); }
        } else {
          this.addEvidence(evidenceFromAttempt(item, a, s ? this.context(s, item) : "story"));
        }
      }
      for (const r of this.rec.reflections.filter(x => x.status === "pending")) {
        const item = this.release.items.find(i => i.id === r.itemId);
        const a = this.rec.attempts.find(x => x.id === r.attemptId);
        if (!item || !a || item.revision !== a.itemRevision) continue;
        const s = this.rec.sessions[r.sessionId] ?? null;
        const err = await this.gradeReflection(s ?? ({ kind: "story", insertedFor: null } as Session), item, a, r);
        if (err) break;
        graded++;
        // The learner is still on that explanation screen: move them on as a live grade would.
        if (s && s.phase === "reflection" && s.reflectionIds.at(-1) === r.id) this.afterReflection(s, item, r);
      }
      return { graded, left: this.pendingCount() };
    });
  }

  private pendingCount() {
    return this.rec.attempts.filter(a => a.status === "pending").length + this.rec.reflections.filter(r => r.status === "pending").length;
  }

  // -------------------------------------------------------------------------------------------
  // Views
  // -------------------------------------------------------------------------------------------

  private viewOf(s: Session): SessionView {
    const ch = this.chapter(s.chapterId);
    const item = this.item(s.itemId);
    const sceneView = this.sceneView(s, item);
    const attempts = this.sessionAttempts(s);
    const last = attempts.at(-1);
    const steps = s.kind === "review"
      ? s.queue.map((id, i) => ({ id, title: `Question ${i + 1}`, state: (i < s.queue.indexOf(s.itemId) || (s.done) ? "done" : id === s.itemId ? "current" : "ahead") as "done" | "current" | "ahead" }))
      : ch.scenes.map(id => {
        const sc = this.scene(id);
        return { id, title: sc.title, state: (id === s.sceneId && !s.done ? "current" : this.rec.checkpoints.includes(sc.checkpoint) ? "done" : "ahead") as "done" | "current" | "ahead" };
      });
    return {
      id: s.id, kind: s.kind, chapter: { id: ch.id, number: ch.number, title: ch.title }, scene: sceneView, phase: s.phase,
      itemId: item.id, itemRevision: item.revision, steps,
      item: s.phase === "question" && !s.mapping ? this.itemView(s, item, attempts) : null,
      mapping: s.mapping ? this.mappingView(s, item) : null,
      outcome: s.phase === "outcome" && last ? this.outcomeView(item, last, sceneView.art) : null,
      reflection: s.phase === "reflection" ? this.reflectionView(s, item) : null,
      feedback: s.phase === "feedback" ? this.feedbackView(s, item, attempts) : null,
      case: s.phase === "case" && s.caseId ? this.caseView(this.release.cases.find(c => c.id === s.caseId)!, s) : null,
      checkpoint: s.phase === "checkpoint" ? this.checkpointView(s) : null,
      review: s.kind === "review" ? { index: Math.min(s.queue.indexOf(s.itemId) + 1, s.queue.length), total: s.queue.length } : null,
      done: s.done
    };
  }

  private sceneView(s: Session, item: Item): SceneView {
    if (s.kind === "review" || !item.scene || s.insertedFor) {
      const base = item.scene ? this.scene(item.scene) : null;
      const art: SceneArt = item.figure ?? base?.art ?? { view: "sky", time: "day", terrain: "airport", layers: [], caption: "Review", alt: "A clear sky over an airport." };
      return {
        id: s.kind === "review" ? "review" : `transfer-${item.id}`,
        title: s.kind === "review" ? "Review" : "A different situation",
        kind: s.kind === "review" ? "review" : "transfer", order: 0,
        narrative: s.kind === "review" ? [] : ["Same idea, different conditions. This one doesn't change your place in the story."],
        facts: [], art
      };
    }
    const sc = this.scene(item.scene);
    return { id: sc.id, title: sc.title, kind: sc.kind, order: sc.order, narrative: sc.narrative, facts: sc.facts, art: sc.art };
  }

  private itemView(s: Session, item: Item, attempts: Attempt[]): ItemView {
    const draft = this.rec.drafts[`${s.id}:${item.id}:answer`] ?? null;
    const prev = attempts.at(-1);
    const m = this.mastery()[item.objectives[0]] ?? null;
    const pref = this.rec.profile?.mode ?? "mixed";
    const defaultMode = draft?.mode && item.modes.includes(draft.mode) ? draft.mode : prev?.mode ?? modeFor(item, m, pref);
    return {
      id: item.id, revision: item.revision, role: item.role, modes: item.modes, defaultMode,
      stem: item.stem, facts: item.facts ?? [], figure: item.figure ?? null, prompt: item.prompt,
      multipleAcceptable: !!item.multipleAcceptable,
      options: (item.options ?? []).map(o => ({ id: o.id, text: o.text })),
      unit: item.numeric?.unit ?? null,
      hintsTotal: item.hints.length, hints: item.hints.slice(0, s.hintsShown),
      references: item.sources.map(r => this.sourceView(r.source, r.locator)),
      safetyCritical: item.safetyCritical,
      attemptNo: attempts.length + 1,
      why: s.kind === "review" ? "review" : s.insertedFor ? "transfer" : attempts.length ? "rewind" : "story",
      draft: draft ? { text: draft.text, mode: draft.mode } : null,
      previous: prev ? this.answerText(item, prev) : null
    };
  }

  private mappingView(s: Session, item: Item) {
    const a = this.attempt(s.mapping!);
    return {
      attemptId: a.id, answer: a.answer,
      options: (item.options ?? []).map(o => ({ id: o.id, text: o.text })),
      reason: a.status === "pending"
        ? "Typed answers can't be graded right now. Pick the option closest to what you wrote, and the story will follow it. Your typed answer is saved and will be graded later; until then it doesn't count toward mastery."
        : "The grader couldn't match your answer to one of the authored outcomes. Pick the option closest to what you meant, and the story will follow it."
    };
  }

  private answerText(item: Item, a: Attempt) {
    if (a.mode === "choice") {
      const o = item.options?.find(x => x.id === a.answer);
      return o ? `${o.id}. ${o.text}` : a.answer;
    }
    if (a.mode === "numeric") return `${a.answer}${item.numeric && !/[a-z]/i.test(a.answer) ? ` ${item.numeric.unit}` : ""}`;
    return a.answer;
  }

  private outcomeView(item: Item, a: Attempt, before: SceneArt): OutcomeView {
    const b = findBranch(this.release, a.branch!);
    const art = item.figure ?? before;
    return {
      attemptId: a.id, yourAnswer: this.answerText(item, a), mode: a.mode,
      grading: a.status === "pending" ? "pending" : "graded",
      safe: branchOk(this.release, a), severity: b.severity, title: b.title,
      consequence: b.consequence, illustration: b.illustration ?? null, indicators: b.indicators,
      before: art, after: b.after ? { ...art, ...b.after } : null,
      graderNote: a.grader === "evaluator" ? "Your typed answer was read by Claude against this question's reviewed answer key."
        : a.grader === "learner-mapped" ? "The story follows the option you picked as closest. Your typed answer will be graded later." : null,
      evaluatorFeedback: a.evaluation?.feedback || null
    };
  }

  private evaluationView(item: Item, e: NonNullable<Reflection["evaluation"]>, rubricId?: string): EvaluationView {
    const rubric = rubricId ? this.release.rubrics.find(r => r.id === rubricId) : null;
    return {
      verdict: e.verdict,
      criteria: e.criteria.map(c => ({ ...c, text: rubric?.criteria.find(x => x.id === c.id)?.text ?? (item.typedKey ?? "") })),
      feedback: e.feedback, nextQuestion: e.nextQuestion,
      unsafe: e.unsafe.map(u => rubric?.unsafe.find(x => x.id === u)?.text ?? item.options?.find(o => `opt-${o.id}` === u)?.meaning ?? u),
      escalated: e.escalate
    };
  }

  private reflectionView(s: Session, item: Item): ReflectionView {
    const rubric = this.rubricFor(item);
    const attempt = this.sessionAttempts(s).at(-1)!;
    const tries = s.reflectionIds.map(id => this.rec.reflections.find(r => r.id === id)!).filter(r => r.status !== "skipped");
    const last = tries.at(-1) ?? null;
    const hints = this.reflectionHints(rubric).slice(0, s.reflectionHints);
    const pending = last?.status === "pending";
    // After a weak first try, the targeted question for the most important missing criterion.
    if (last?.evaluation && last.evaluation.verdict !== "correct") {
      const q = last.evaluation.nextQuestion || rubric.criteria.find(c => c.required && last.evaluation!.criteria.find(x => x.id === c.id)?.status !== "met")?.hint;
      if (q && !hints.includes(q)) hints.unshift(q);
    }
    return {
      prompt: branchOk(this.release, attempt) ? item.reflection!.promptIfCorrect : item.reflection!.prompt,
      draft: this.rec.drafts[`${s.id}:${item.id}:reflection`]?.text ?? null,
      tryNo: tries.length + (pending ? 0 : 1), maxTries: MAX_REFLECTION_TRIES,
      hints, hintsTotal: this.reflectionHints(rubric).length,
      last: last?.evaluation ? this.evaluationView(item, last.evaluation, rubric.id) : null,
      pending, gradingError: pending ? "Grading isn't available right now." : null,
      selfCheck: pending ? rubric.criteria.map(c => ({ id: c.id, text: c.text })) : null,
      canRetry: pending && !!this.evaluator
    };
  }

  private feedbackView(s: Session, item: Item, attempts: Attempt[]): FeedbackView {
    const first = attempts[0], last = attempts.at(-1)!;
    const reflections = s.reflectionIds.map(id => this.rec.reflections.find(r => r.id === id)!);
    const graded = reflections.filter(r => r.status === "graded").at(-1);
    const rubric = item.reflection ? this.release.rubrics.find(r => r.id === item.reflection!.rubric) ?? null : null;
    const ok = branchOk(this.release, last);
    const mis = first?.misconceptions[0] ? this.release.misconceptions.find(m => m.id === first.misconceptions[0]) : null;
    const next = afterFeedback(this.stepCtx(s));
    const label = next.phase === "case" ? "Study a related case"
      : next.phase === "checkpoint" ? "Finish the scene"
      : next.phase === "complete" ? "Finish review"
      : next.why === "rewind" ? "Rewind to the decision"
      : next.why === "transfer" ? "Try it in a different situation" : "Continue";
    const kind = next.phase === "question" ? next.why : next.phase;
    const answer = item.numeric
      ? `${item.numeric.answer.toLocaleString("en-US")} ${item.numeric.unit} (within ±${item.numeric.tolerance} ${item.numeric.unit})`
      : (item.key ?? []).map(k => { const o = item.options!.find(x => x.id === k)!; return `${o.id}. ${o.text}`; }).join("  ·  ") +
        (last.mode === "typed" && item.typedKey ? `\nIn your own words: ${item.typedKey}` : "");
    const ids = new Set([...attempts.map(a => a.id), ...reflections.map(r => r.id)]);
    const ev = this.rec.evidence.filter(e => (e.attemptId && ids.has(e.attemptId)) || (e.reflectionId && ids.has(e.reflectionId)));
    const words: string[] = [];
    for (const e of ev) {
      const t = this.objectiveTitle(e.objective);
      if (e.kind === "miss") words.push(`Marked for review: ${t}.`);
      else if (e.kind === "coached") words.push(`Practice, with help: ${t}. Helped answers don't count toward mastery.`);
      else if (e.kind === "self-check") words.push(`Self-checked: ${t}. That doesn't count toward mastery until it's graded.`);
      else words.push(`${cap(LEVEL_NAMES[e.level])} evidence: ${t}.`);
    }
    if (attempts.some(a => a.status === "pending") || reflections.some(r => r.status === "pending")) words.push("Some of this is waiting to be graded. It will count once it is.");
    if (!words.length && first?.confidence === "guess") words.push("A correct guess doesn't count as evidence. You'll see this idea again.");
    const shown = ok ? (attempts.length > 1 ? "You got there" : "Debrief") : "Debrief";
    return {
      headline: shown,
      verdict: last.status === "pending" ? "pending" : (last.verdict === "partial" ? "partial" : ok ? "correct" : "incorrect"),
      yourAnswer: this.answerText(item, last), answer, solution: item.numeric?.solution ?? null,
      explanation: item.explanation,
      misconception: mis?.label ?? null,
      evaluation: graded?.evaluation ? this.evaluationView(item, graded.evaluation, graded.rubricId) : last.evaluation ? this.evaluationView(item, last.evaluation) : null,
      rubric: rubric ? rubric.criteria.map(c => ({ text: c.text, required: c.required, status: graded?.evaluation?.criteria.find(x => x.id === c.id)?.status ?? null })) : null,
      sources: item.sources.map(r => this.sourceView(r.source, r.locator)),
      evidence: [...new Set(words)],
      next: { kind, label }
    };
  }

  private caseView(c: Case, s: Session | null): CaseView {
    const cs = this.rec.caseStudies[c.id];
    const why = s ? (() => {
      const item = this.item(s.itemId);
      const mis = this.sessionAttempts(s).flatMap(a => a.misconceptions).find(m => c.misconceptions.includes(m));
      const label = mis ? this.release.misconceptions.find(x => x.id === mis)?.label : null;
      return `Linked to “${this.objectiveTitle(item.objectives[0])}”${label ? `, and to a common mistake: ${label.toLowerCase()}` : ""}.`;
    })() : `Linked to ${c.objectives.map(o => `“${this.objectiveTitle(o)}”`).join(" and ")}.`;
    return {
      id: c.id, title: c.title, kind: c.kind, sourceStatus: c.sourceStatus, outcome: c.outcome,
      date: c.date ?? null, location: c.location ?? null, reportId: c.reportId ?? null, reportUrl: c.reportUrl ?? null,
      stages: c.stages, factors: c.factors, findings: c.findings, interpretation: c.interpretation,
      reflection: c.reflection, searchLinks: c.searchLinks, why,
      saved: !!cs?.saved, bookmarked: !!cs?.bookmarked, reflected: cs?.reflection ?? null
    };
  }

  private checkpointView(s: Session): CheckpointView {
    const scene = this.scene(s.sceneId);
    const next = nextScene(this.release, s.chapterId, s.sceneId);
    return {
      scene: scene.title, checkpoint: scene.checkpoint,
      next: next ? { id: next, title: this.scene(next).title } : null,
      chapterDone: !next,
      owed: next ? [] : s.owed.map(o => ({ objective: o, title: this.objectiveTitle(o) }))
    };
  }

  private objectiveRow(id: string, m: Record<string, MasteryState>): ObjectiveRow {
    const o = this.release.objectives.find(x => x.id === id)!;
    const st = m[id];
    return {
      id, title: o.title, domain: o.domain, priority: o.priority, acs: o.acs, cfr: o.cfr,
      level: st.level, levelName: LEVEL_NAMES[st.level], required: o.requiredEvidence, requiredName: LEVEL_NAMES[o.requiredEvidence],
      meets: st.meets, needsReview: st.needsReview, assessed: st.assessed, due: st.due, overdue: st.overdue, dueAt: st.dueAt,
      lastMisconception: st.lastMisconception ? this.release.misconceptions.find(x => x.id === st.lastMisconception)?.label ?? null : null,
      sources: o.sources.map(r => this.sourceView(r.source, r.locator))
    };
  }
}
