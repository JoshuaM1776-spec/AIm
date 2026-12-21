// What the server returns: learner-visible views only. No answer keys, option meanings,
// branch IDs, misconception tags or rubrics before submission (handoff §4, §11).
import type { AnswerMode, Case, Confidence, EvidenceLevel, Fact, Indicator, Phase, Profile, SceneArt, Verdict } from "../engine/types.ts";
import type { Indicators } from "../engine/progress.ts";

export interface SourceView { id: string; issuer: string; title: string; url: string; locator?: string; verified: boolean }

export interface SceneView {
  id: string; title: string; kind: "story" | "transfer" | "review"; order: number;
  narrative: string[]; facts: Fact[]; art: SceneArt;
}

export interface ItemView {
  id: string; revision: number;
  role: "decision" | "knowledge" | "transfer" | "variant";
  modes: AnswerMode[]; defaultMode: AnswerMode;
  stem: string[]; facts: Fact[]; figure: SceneArt | null; prompt: string;
  multipleAcceptable: boolean;
  options: { id: string; text: string }[];
  unit: string | null;
  hintsTotal: number; hints: string[];
  references: SourceView[];
  safetyCritical: boolean;
  attemptNo: number;     // 1 = independent
  why: "story" | "rewind" | "transfer" | "review";
  draft: { text: string; mode: AnswerMode } | null;
  previous: string | null; // the earlier answer, on a rewind
}

export interface OutcomeView {
  attemptId: string;
  yourAnswer: string; mode: AnswerMode;
  /** What the story shows. "pending": no grader yet; the story follows the learner's own choice. */
  grading: "graded" | "pending";
  safe: boolean;
  severity: "continue" | "reduced" | "critical";
  title: string; consequence: string[]; illustration: string | null;
  indicators: Indicator[];
  before: SceneArt; after: SceneArt | null;
  graderNote: string | null;
  evaluatorFeedback: string | null;
}

export interface EvaluationView {
  verdict: Verdict;
  criteria: { id: string; text: string; status: "met" | "missing" | "contradicted"; quote?: string }[];
  feedback: string; nextQuestion: string; unsafe: string[]; escalated: boolean;
}

export interface ReflectionView {
  prompt: string; tryNo: number; maxTries: number;
  draft: string | null;
  hints: string[]; hintsTotal: number;
  last: EvaluationView | null;
  pending: boolean;          // graded later; the learner may self-check now
  gradingError: string | null;
  selfCheck: { id: string; text: string }[] | null; // only once pending
  canRetry: boolean;
}

export interface FeedbackView {
  headline: string;
  verdict: "correct" | "incorrect" | "pending" | "partial";
  yourAnswer: string;
  answer: string;           // the keyed answer, now revealed
  solution: string | null;
  explanation: string[];
  misconception: string | null;
  evaluation: EvaluationView | null;
  rubric: { text: string; required: boolean; status: "met" | "missing" | "contradicted" | null }[] | null;
  sources: SourceView[];
  evidence: string[];       // plain words: what this counted for
  next: { kind: "rewind" | "transfer" | "next" | "case" | "checkpoint" | "complete"; label: string };
}

export interface CaseView {
  id: string; title: string; kind: Case["kind"]; sourceStatus: string; outcome: Case["outcome"];
  date: string | null; location: string | null; reportId: string | null; reportUrl: string | null;
  stages: Case["stages"]; factors: string[]; findings: string[]; interpretation: string[];
  reflection: string; searchLinks: { label: string; url: string }[];
  why: string; saved: boolean; bookmarked: boolean; reflected: string | null;
}

export interface CheckpointView {
  scene: string; checkpoint: string;
  next: { id: string; title: string } | null;
  chapterDone: boolean;
  owed: { objective: string; title: string }[];
}

export interface MappingView { attemptId: string; answer: string; options: { id: string; text: string }[]; reason: string }

export interface SessionView {
  id: string; kind: "story" | "review";
  chapter: { id: string; number: number; title: string };
  scene: SceneView;
  phase: Phase;
  /** The current question's id and revision (for reports and drafts); never its key. */
  itemId: string; itemRevision: number;
  steps: { id: string; title: string; state: "done" | "current" | "ahead" }[];
  item: ItemView | null;
  mapping: MappingView | null;
  outcome: OutcomeView | null;
  reflection: ReflectionView | null;
  feedback: FeedbackView | null;
  case: CaseView | null;
  checkpoint: CheckpointView | null;
  review: { index: number; total: number } | null;
  done: boolean;
}

export interface ChapterCard {
  id: string; number: number; title: string; themes: string; blurb: string; art: SceneArt;
  state: "complete" | "current" | "open" | "locked" | "planned";
  progress: { done: number; total: number };
  prerequisites: { id: string; title: string; met: boolean }[];
  scenes: { id: string; title: string; state: "done" | "open" | "locked"; lockedBy: string | null }[];
  upNext: string | null;
}

export interface HomeView {
  profile: Profile | null;
  notice: string; release: string;
  aircraft: { name: string; notice: string };
  chapters: ChapterCard[];
  resume: { sessionId: string; chapter: string; scene: string; phase: Phase } | null;
  indicators: Indicators;
  reviewDue: number;
  evaluator: EvaluatorStatus;
  pendingGrades: number;
}

export type EvaluatorStatus = "ready" | "unavailable";

export interface ObjectiveRow {
  id: string; title: string; domain: string; priority: string; acs: string[]; cfr: string[];
  level: EvidenceLevel; levelName: string; required: EvidenceLevel; requiredName: string;
  meets: boolean; needsReview: boolean; assessed: boolean; due: boolean; overdue: boolean; dueAt: string | null;
  lastMisconception: string | null; sources: SourceView[];
}

export interface ReviewView {
  indicators: Indicators;
  due: { objective: string; title: string; reason: string; itemId: string; mode: AnswerMode }[];
  objectives: ObjectiveRow[];
  outOfScope: { title: string; reason: string }[];
  open: { sessionId: string; index: number; total: number } | null;
  recent: { at: string; item: string; verdict: string; mode: AnswerMode; context: string }[];
}

export interface LibraryView {
  cases: (CaseView & { state: "saved" | "bookmarked" | "viewed" })[];
  concepts: ObjectiveRow[];
  sources: (SourceView & { note?: string; revision?: string })[];
  notes: { id: string; target: string; text: string; at: string }[];
  weak: ObjectiveRow[];
  issues: { id: string; kind: string; target: string; text: string; at: string; flaggedBy: string }[];
}

export interface SubmitAnswer {
  sessionId: string; itemId: string; revision: number;
  mode: AnswerMode; answer: string; confidence?: Confidence;
  idempotencyKey: string;
}
