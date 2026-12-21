// Aim learning engine: the content schema and the learner's records.
// Plain, erasable TypeScript with no dependencies, so the same files run in the browser (Vite),
// in Node tests (--experimental-strip-types) and in a Deno edge function.
//
// Two kinds of data, kept apart (handoff §12):
//   Content: an immutable, versioned release written by authors and reviewed by a CFI.
//   Learner history: append-only attempts and observations, and projections derived from them.

// ---------------------------------------------------------------------------------------------
// Content
// ---------------------------------------------------------------------------------------------

/** Editorial state of any piece of content (handoff §13, Administration). */
export type ReviewStatus = "draft" | "in_review" | "approved" | "published" | "retired";

export interface ContentRelease {
  id: string;            // "aim-pilot-2026.12-draft"
  revision: number;
  status: ReviewStatus;  // the release as a whole
  publishedAt: string | null;
  /** Shown everywhere while true: this release has not passed CFI review. */
  preview: boolean;
  notice: string;
  sourceVersions: Record<string, string>; // source id -> revision checked
  aircraft: AircraftProfile;
  sources: Source[];
  objectives: Objective[];
  outOfScope: OutOfScope[];
  misconceptions: Misconception[];
  chapters: Chapter[];
  scenes: Scene[];
  items: Item[];
  branches: Branch[];
  rubrics: Rubric[];
  cases: Case[];
  regression: RegressionCase[];
}

/** Source registry entry (handoff §13: revision/effective date, section/page, retrieval date, owner). */
export interface Source {
  id: string;
  issuer: string;
  title: string;
  url: string;
  revision?: string;
  effective?: string;
  retrieved?: string;
  owner?: string;
  /** True only after a reviewer checks the locator against the cited revision. */
  verified: boolean;
  note?: string;
}

export interface SourceRef {
  source: string;   // Source.id
  locator?: string; // section, chapter or paragraph
  excerpt?: string; // short approved paraphrase the evaluator may use
}

/** A fictional training profile. Its figures are for exercises only, never limitations. */
export interface AircraftProfile {
  id: string;
  name: string;
  fictional: boolean;
  description: string;
  figures: { label: string; value: string }[];
  notice: string;
}

export type EvidenceLevel = 0 | 1 | 2 | 3 | 4;

export const LEVEL_NAMES: Record<EvidenceLevel, string> = {
  0: "Unseen",
  1: "Recognition",
  2: "Recall",
  3: "Understanding",
  4: "Application"
};

export interface Objective {
  id: string;
  title: string;          // learner-facing
  domain: string;
  /** FAA-S-ACS-6C task codes. Element-level codes still need verification (handoff §3). */
  acs: string[];
  cfr: string[];
  sources: SourceRef[];
  priority: "safety-critical" | "core" | "supporting";
  /** Evidence level that counts as mastery for this objective. */
  requiredEvidence: EvidenceLevel;
  chapter: string;
}

/** Explicitly excluded from app-tracked coverage (handoff §3, §9). */
export interface OutOfScope {
  id: string;
  title: string;
  reason: string;
}

export interface Misconception {
  id: string;
  objective: string;
  label: string;         // what the learner may believe
  safetyCritical: boolean;
}

export interface Chapter {
  id: string;            // "ch06"
  number: number;
  title: string;
  themes: string;
  blurb: string;
  status: "playable" | "planned";
  prerequisites: string[]; // chapter ids
  scenes: string[];        // scene ids in story order
  art: SceneArt;
}

export interface Fact {
  label: string;
  value: string;
}

/** Structured visual state of a scene. The renderer draws from these values only; any number a
 * learner sees comes from authored data, never from image text (handoff §8). */
export interface SceneArt {
  view: "cockpit" | "map" | "ramp" | "sky";
  time: "day" | "dusk" | "night";
  terrain: "valley" | "plains" | "airport";
  /** Cloud base above the terrain, in feet. Omit for clear skies. */
  ceilingFt?: number;
  /** Flight visibility, statute miles. */
  visibilitySM?: number;
  /** For the "sky" figure: reported layers, lowest first. */
  layers?: { cover: "FEW" | "SCT" | "BKN" | "OVC"; baseFt: number }[];
  showers?: boolean;
  haze?: boolean;
  /** Map view: how far along the route the airplane is (0..1) and whether it has turned back. */
  progress?: number;
  turnedBack?: boolean;
  diverted?: boolean;
  /** Heat shimmer on the ramp (high density altitude). */
  hot?: boolean;
  caption: string;
  alt: string;
}

export interface Scene {
  id: string;            // "06.04"
  chapter: string;
  order: number;
  title: string;
  kind: "story" | "transfer";
  narrative: string[];
  facts: Fact[];
  art: SceneArt;
  items: string[];       // the scene's question nodes, in order
  checkpoint: string;
  status: ReviewStatus;
}

export type AnswerMode = "choice" | "typed" | "numeric";

export interface Option {
  id: string;            // "A"
  text: string;
  /** What this answer means, for the evaluator when it maps a typed answer to an authored branch. */
  meaning: string;
  branch: string;        // Branch.id
  misconception?: string;
}

export interface NumericKey {
  unit: string;
  answer: number;
  tolerance: number;
  /** Known wrong results and what they reveal. */
  traps: { value: number; tolerance: number; misconception: string; branch: string }[];
  correctBranch: string;
  wrongBranch: string;
  solution: string;
}

export interface Item {
  id: string;
  revision: number;
  scene: string | null;  // null for review-only variants
  objectives: string[];  // primary first
  /**
   * decision: a choice in the story; a wrong answer is rewound.
   * knowledge: a fact or reading; a wrong answer gets a short practical explanation.
   * transfer: the same concept in a materially changed scenario.
   * variant: an alternate item with different conditions, for remediation and review.
   */
  role: "decision" | "knowledge" | "transfer" | "variant";
  modes: AnswerMode[];
  stem: string[];        // conditions needed for a defensible answer
  facts?: Fact[];
  figure?: SceneArt;
  prompt: string;
  /** Learner-visible: there may be more than one safe answer. */
  multipleAcceptable?: boolean;
  options?: Option[];
  key?: string[];        // option ids that are correct (the best answer, and any alternatives)
  /** For typed mode: what a correct typed answer says. Never shown before submission. */
  typedKey?: string;
  /** Deterministic acceptance for short typed answers (case-insensitive regex sources). Anything
   * else goes to the evaluator; a non-match is never marked wrong on its own. */
  typedAccept?: string[];
  numeric?: NumericKey;
  hints: string[];       // graduated
  explanation: string[]; // the reviewed lesson shown at debrief
  sources: SourceRef[];
  safetyCritical: boolean;
  /** Ask for a causal explanation; required after a wrong answer when present. */
  reflection?: { prompt: string; promptIfCorrect: string; rubric: string };
  /** Changed-scenario item that tests the same concept, run when remediation is needed. */
  transferItem?: string;
  status: ReviewStatus;
}

export interface Indicator {
  label: string;
  before?: string;
  after: string;
  trend?: "down" | "up" | "same";
}

/** An authored consequence. Outcomes are examples, not forecasts (handoff §2). */
export interface Branch {
  id: string;
  item: string;
  verdict: "correct" | "acceptable" | "incorrect" | "unsafe";
  /**
   * continue: the story goes on.
   * reduced: margin lost, workload up, or a delay; the story pauses for reflection.
   * critical: the simulated flight stops at a safety boundary and rewinds.
   */
  severity: "continue" | "reduced" | "critical";
  title: string;
  consequence: string[];
  indicators: Indicator[];
  after?: Partial<SceneArt>;
  /** Shown instead of a consequence for a factual error: a short practical illustration. */
  illustration?: string;
}

export interface Criterion {
  id: string;
  text: string;          // what a good explanation establishes
  required: boolean;
  hint: string;          // the targeted question when this one is missing
}

export interface Rubric {
  id: string;
  item: string;
  criteria: Criterion[];
  alternatives: string[]; // other defensible explanations to accept
  unsafe: { id: string; text: string }[]; // claims to flag
  status: ReviewStatus;
}

export interface Case {
  id: string;
  title: string;
  /** "report": a verified investigation or report. "composite": an illustrative teaching story. */
  kind: "report" | "self-report" | "composite";
  sourceStatus: string;   // learner-facing provenance line
  date?: string;
  location?: string;
  reportId?: string;
  reportUrl?: string;
  searchLinks: { label: string; url: string }[];
  objectives: string[];
  misconceptions: string[];
  outcome: "accident" | "incident" | "near-miss" | "good-decision";
  stages: { heading: string; body: string[] }[];
  factors: string[];
  /** Findings of an investigation. Empty for composites. */
  findings: string[];
  interpretation: string[]; // labeled instructional analysis
  reflection: string;
  status: ReviewStatus;
}

/** One labeled benchmark answer for the evaluator (handoff §10, regression set). */
export interface RegressionCase {
  id: string;
  item: string;
  kind: "answer" | "reflection";
  family: "clear-correct" | "paraphrase" | "partial" | "misconception" | "unsafe-plausible" | "nonsense" |
    "conflicting-source" | "prompt-injection" | "service-failure" | "alternative";
  text: string;
  expect: Verdict[];      // acceptable verdicts
  mustFlagUnsafe?: boolean;
}

// ---------------------------------------------------------------------------------------------
// Learner history
// ---------------------------------------------------------------------------------------------

export type Verdict = "correct" | "partial" | "incorrect" | "uncertain";
export type Confidence = "sure" | "unsure" | "guess";

export interface Profile {
  role: "student" | "refresher";
  mode: "choice" | "typed" | "mixed";
  aircraft: string;
  familiarity: "new" | "some" | "experienced";
  boundariesAccepted: string; // ISO time
  createdAt: string;
}

/** An immutable record of one submitted answer. A rewind makes a new one. */
export interface Attempt {
  id: string;
  sessionId: string;
  releaseId: string;
  itemId: string;
  itemRevision: number;
  mode: AnswerMode;
  answer: string;
  confidence?: Confidence;
  hintsUsed: number;
  coached: boolean;      // made after seeing this item's feedback
  at: string;
  status: "graded" | "pending";
  verdict?: Verdict;
  grader?: "deterministic" | "evaluator" | "learner-mapped";
  branch?: string;
  matchedOption?: string | null;
  misconceptions: string[];
  evaluation?: Evaluation;
}

export interface Reflection {
  id: string;
  sessionId: string;
  attemptId: string;
  itemId: string;
  rubricId: string;
  text: string;
  tryNo: number;          // 1 or 2
  hintsShown: number;
  at: string;
  status: "graded" | "pending" | "skipped";
  evaluation?: Evaluation;
  /** Fallback when no evaluator: what the learner says they covered. Never earns evidence. */
  selfCheck?: string[];
}

/** The evaluator's verdict after server-side validation (handoff §10). */
export interface Evaluation {
  verdict: Verdict;
  matchedOption: string | null;
  criteria: { id: string; status: "met" | "missing" | "contradicted"; quote?: string }[];
  misconceptions: string[];
  unsafe: string[];
  sources: string[];
  feedback: string;
  nextQuestion: string;
  escalate: boolean;
  model?: string;
  notes: string[];        // what validation changed
}

/** An observation about one objective. The mastery state is computed from these, never stored
 * as an opaque score (handoff §9). */
export interface Evidence {
  id: string;
  objective: string;
  at: string;
  kind: "recognition" | "recall" | "understanding" | "application" | "miss" | "coached" | "self-check";
  level: EvidenceLevel;
  independent: boolean;
  attemptId?: string;
  reflectionId?: string;
  itemId: string;
  misconception?: string;
  context: "story" | "transfer" | "review";
}

export type Phase = "scene" | "question" | "outcome" | "reflection" | "feedback" | "case" | "checkpoint" | "complete";

export interface Session {
  id: string;
  kind: "story" | "review";
  releaseId: string;
  chapterId: string;
  createdAt: string;
  updatedAt: string;
  sceneId: string;
  itemId: string;
  phase: Phase;
  /** Attempts on the current item in this session (the first is independent). */
  attemptIds: string[];
  reflectionIds: string[];
  /** Question hints revealed for the current attempt. */
  hintsShown: number;
  /** Explanation hints revealed for the current item. */
  reflectionHints: number;
  /** A typed answer no grader could match to a branch: the learner picks the closest option. */
  mapping: string | null;
  /** The case shown for the current item, once shown. */
  caseId: string | null;
  caseDone: boolean;
  /** The story item a transfer item was inserted for. */
  insertedFor: string | null;
  /** Objectives with remediation still owed (a wrong first answer and no transfer passed yet). */
  owed: string[];
  /** Review sessions: the items to run. */
  queue: string[];
  done: boolean;
}

export interface CaseStudy {
  caseId: string;
  viewedAt: string;
  reflection?: string;
  reflectedAt?: string;
  saved: boolean;
  bookmarked: boolean;
  version: number;
}

export interface Bookmark { id: string; kind: "scene" | "case" | "objective"; target: string; at: string }
export interface Note { id: string; target: string; text: string; at: string }
export interface Issue { id: string; kind: "item" | "case" | "scene"; target: string; revision?: number; text: string; at: string; flaggedBy: "learner" | "evaluator" }

export interface LearnerRecord {
  schema: 1;
  releaseId: string;
  profile: Profile | null;
  sessions: Record<string, Session>;
  activeSession: string | null;
  attempts: Attempt[];
  reflections: Reflection[];
  evidence: Evidence[];
  checkpoints: string[];
  caseStudies: Record<string, CaseStudy>;
  bookmarks: Bookmark[];
  notes: Note[];
  issues: Issue[];
  /** Unsent answers, kept apart from submitted attempts. */
  drafts: Record<string, { text: string; mode: AnswerMode; at: string }>;
  /** Idempotency key -> the response first returned for it. */
  idempotency: Record<string, unknown>;
  seenItems: string[];
}
