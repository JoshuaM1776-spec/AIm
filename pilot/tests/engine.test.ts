// The engine's fixed rules: grading, evidence and mastery, review order, case matching, the
// evaluator contract and the content validator.
import { test } from "node:test";
import assert from "node:assert/strict";
import { RELEASE } from "../content/release.ts";
import { REGRESSION } from "../content/regression.ts";
import { gradeChoice, gradeNumeric, gradeTypedDeterministic, parseNumber } from "../engine/grade.ts";
import { computeMastery, evidenceFromAttempt, evidenceFromReflection, INTERVALS_DAYS } from "../engine/mastery.ts";
import { dueQueue, modeFor } from "../engine/review.ts";
import { matchCase } from "../engine/cases.ts";
import { buildAnswerRequest, buildReflectionRequest, validateEvaluation } from "../engine/evaluator.ts";
import { validateRelease } from "../engine/validate.ts";
import { masteryAll } from "../engine/mastery.ts";
import type { Attempt, ContentRelease, Evidence, Reflection } from "../engine/types.ts";

const item = (id: string) => RELEASE.items.find(i => i.id === id)!;
const DAY = 86_400_000;
const T0 = Date.parse("2026-12-01T12:00:00Z");
const at = (days: number) => new Date(T0 + days * DAY).toISOString();

function attempt(o: Partial<Attempt>): Attempt {
  return { id: "a1", sessionId: "s", releaseId: RELEASE.id, itemId: "06.01-a", itemRevision: 1, mode: "choice", answer: "A", hintsUsed: 0, coached: false, at: at(0), status: "graded", verdict: "correct", grader: "deterministic", misconceptions: [], ...o };
}

test("numbers parse with units, commas and approximations", () => {
  assert.equal(parseNumber("8,100 ft"), 8100);
  assert.equal(parseNumber("≈ 17.0 gal"), 17);
  assert.equal(parseNumber("about seventeen"), null);
});

test("numeric grading: tolerance and named traps", () => {
  const it = item("06.01-b");
  assert.equal(gradeNumeric(it, "17.2").verdict, "correct");
  const trap = gradeNumeric(it, "12.75");
  assert.equal(trap.verdict, "incorrect");
  assert.ok(trap.misconceptions.length, "a trap names its misconception");
  assert.equal(gradeNumeric(it, "40").misconceptions.length, 0);
});

test("choice grading follows the authored branch verdict", () => {
  assert.equal(gradeChoice(RELEASE, item("06.04-a"), "A").verdict, "correct");
  assert.equal(gradeChoice(RELEASE, item("06.04-a"), "B").verdict, "incorrect");
  assert.equal(gradeChoice(RELEASE, item("06.05-a"), "B").verdict, "correct", "an acceptable branch is a correct answer");
});

test("typed answers: patterns accept, everything else goes to the evaluator (never auto-wrong)", () => {
  const it = item("06.02-a");
  assert.equal(gradeTypedDeterministic(it, "BKN035, so 3,500 feet")?.verdict, "correct");
  assert.equal(gradeTypedDeterministic(it, "the scattered layer"), null);
  assert.equal(gradeTypedDeterministic(it, "3500 ".repeat(60)), null, "long answers aren't pattern-graded");
});

test("evidence: choice → recognition, typed → recall, transfer → application", () => {
  assert.equal(evidenceFromAttempt(item("06.01-a"), attempt({}), "story")[0].kind, "recognition");
  assert.equal(evidenceFromAttempt(item("06.01-a"), attempt({ mode: "typed" }), "story")[0].kind, "recall");
  const transfer = item("V-adm-mins"); // has an explanation still to come
  assert.equal(evidenceFromAttempt(transfer, attempt({ itemId: transfer.id }), "transfer")[0].kind, "recognition");
});

test("evidence: hints, retries, guesses and mapped answers earn nothing toward mastery", () => {
  const it = item("06.01-a");
  assert.equal(evidenceFromAttempt(it, attempt({ hintsUsed: 1 }), "story")[0].kind, "coached");
  assert.equal(evidenceFromAttempt(it, attempt({ coached: true }), "story")[0].kind, "coached");
  assert.equal(evidenceFromAttempt(it, attempt({ confidence: "guess" }), "story").length, 0);
  assert.equal(evidenceFromAttempt(it, attempt({ grader: "learner-mapped" }), "story").length, 0);
  assert.equal(evidenceFromAttempt(it, attempt({ status: "pending", verdict: undefined }), "story").length, 0);
  assert.equal(evidenceFromAttempt(it, attempt({ verdict: "partial" }), "story").length, 0);
  assert.equal(evidenceFromAttempt(it, attempt({ verdict: "incorrect" }), "story")[0].kind, "miss");
  assert.equal(evidenceFromAttempt(it, attempt({ verdict: "incorrect", coached: true }), "story").length, 0, "a coached miss isn't a new miss");
});

test("explanations: understanding only after an independent correct answer, first try, no hints", () => {
  const it = item("06.04-a");
  const ok = attempt({ itemId: it.id });
  const r = (o: Partial<Reflection>): Reflection => ({
    id: "r1", sessionId: "s", attemptId: "a1", itemId: it.id, rubricId: "R-VALLEY", text: "x", tryNo: 1, hintsShown: 0, at: at(0), status: "graded",
    evaluation: { verdict: "correct", matchedOption: null, criteria: [], misconceptions: [], unsafe: [], sources: [], feedback: "", nextQuestion: "", escalate: false, notes: [] }, ...o
  });
  assert.equal(evidenceFromReflection(it, r({}), ok, "story")[0].kind, "understanding");
  assert.equal(evidenceFromReflection(it, r({ tryNo: 2 }), ok, "story")[0].kind, "coached");
  assert.equal(evidenceFromReflection(it, r({ hintsShown: 1 }), ok, "story")[0].kind, "coached");
  assert.equal(evidenceFromReflection(it, r({}), attempt({ verdict: "incorrect" }), "story")[0].kind, "coached");
  assert.equal(evidenceFromReflection(it, r({ evaluation: { ...r({}).evaluation!, unsafe: ["u3"] } }), ok, "story")[0].kind, "miss");
  const tr = item("06.05-a");
  assert.equal(evidenceFromReflection(tr, r({ itemId: tr.id, rubricId: "R-PLAINS" }), attempt({ itemId: tr.id }), "transfer")[0].kind, "application");
  assert.equal(evidenceFromReflection(it, r({ status: "pending", evaluation: undefined, selfCheck: ["c3"] }), ok, "story")[0].kind, "self-check");
});

test("mastery: the spaced schedule is 1, 3, 7, 14, 30 days and a miss resets it", () => {
  assert.deepEqual(INTERVALS_DAYS, [1, 3, 7, 14, 30]);
  const o = RELEASE.objectives.find(x => x.id === "OBJ-WX-CEILING")!;
  const e = (kind: Evidence["kind"], d: number, level: 0 | 1 | 2 = 2): Evidence => ({ id: `${kind}${d}`, objective: o.id, at: at(d), kind, level, independent: kind !== "miss" ? true : true, itemId: "06.02-a", context: "story" });
  let m = computeMastery(o, [e("recall", 0)], new Date(T0));
  assert.equal(m.level, 2); assert.equal(m.meets, true); assert.equal(m.dueAt, at(1));
  m = computeMastery(o, [e("recall", 0), e("recall", 1)], new Date(T0 + DAY));
  assert.equal(m.dueAt, at(4), "second success: due 3 days later");
  m = computeMastery(o, [e("recall", 0), e("recall", 1), e("miss", 2, 0)], new Date(T0 + 2 * DAY));
  assert.equal(m.needsReview, true); assert.equal(m.meets, false); assert.equal(m.due, true);
  m = computeMastery(o, [e("recall", 0), e("recall", 1), e("miss", 2, 0), e("recall", 2.5)], new Date(T0 + 2.5 * DAY));
  assert.equal(m.needsReview, false); assert.equal(m.dueAt, at(3.5), "after a miss the schedule starts over at 1 day");
  m = computeMastery(o, [e("recall", 0)], new Date(T0 + 3 * DAY));
  assert.equal(m.overdue, true);
});

test("review order: safety-critical misses come first; numeric items stay numeric", () => {
  const ev: Evidence[] = [
    { id: "1", objective: "OBJ-WX-CEILING", at: at(0), kind: "miss", level: 0, independent: true, itemId: "06.02-a", context: "story" },
    { id: "2", objective: "OBJ-WX-VFRMIN", at: at(0), kind: "miss", level: 0, independent: true, itemId: "06.02-b", context: "story" }
  ];
  const q = dueQueue(RELEASE, masteryAll(RELEASE, ev, new Date(T0 + 1000)), { nextObjectives: [], recentItems: [], preferredMode: "mixed" });
  assert.equal(q[0].objective, "OBJ-WX-VFRMIN", "the safety objective outranks the other miss");
  assert.equal(modeFor(item("06.01-b"), null, "typed"), "numeric");
});

test("case matching prefers the misconception, and skips studied cases", () => {
  const c = matchCase(RELEASE, { objectives: ["OBJ-ADM-MARGIN"], misconceptions: ["MIS-ADM-SCUD"] }, [], true);
  assert.equal(c?.id, "CASE-C1");
  const c2 = matchCase(RELEASE, { objectives: ["OBJ-ADM-MARGIN"], misconceptions: ["MIS-ADM-SCUD"] }, ["CASE-C1"], true);
  assert.equal(c2?.id, "CASE-C2");
  assert.equal(matchCase(RELEASE, { objectives: ["OBJ-FUEL"], misconceptions: [] }, [], true), null, "no match: nothing is invented");
  assert.equal(matchCase(RELEASE, { objectives: ["OBJ-ADM-MARGIN"], misconceptions: [] }, [], false), null, "draft cases need preview mode");
});

test("evaluator requests fence and escape learner text, and pin the schema to known ids", () => {
  for (const rc of REGRESSION) {
    const it = item(rc.item);
    const scene = RELEASE.scenes.find(s => s.id === it.scene) ?? null;
    const req = rc.kind === "answer"
      ? buildAnswerRequest(RELEASE, it, scene, rc.text)
      : buildReflectionRequest(RELEASE, it, scene, RELEASE.rubrics.find(r => r.id === it.reflection!.rubric)!, it.reflection!.prompt, "outcome", rc.text);
    const body = req.prompt.slice(req.prompt.indexOf("<learner_response>"));
    assert.ok(!/<(?!\/?learner_response>)/.test(body), `${rc.id}: learner text can't open or close tags`);
    assert.equal(req.ctx.learnerText, rc.text);
    const crit = (req.schema as { properties: { criteria: { items: { properties: { id: { enum: string[] } } } } } }).properties.criteria.items.properties.id.enum;
    if (rc.kind === "reflection") assert.deepEqual(crit, RELEASE.rubrics.find(r => r.id === it.reflection!.rubric)!.criteria.map(c => c.id));
  }
});

test("the server's reading of an evaluator reply: grade rules the model can't override", () => {
  const it = item("06.04-a");
  const rubric = RELEASE.rubrics.find(r => r.id === "R-VALLEY")!;
  const req = buildReflectionRequest(RELEASE, it, null, rubric, "why?", "", "the walls were boxing me in");
  const v = (o: object) => validateEvaluation({ verdict: "correct", criteria: [], misconceptions: [], unsafe_flags: [], cited_sources: [], feedback: "f", next_question: "q", escalate: false, ...o }, req, RELEASE);
  assert.equal(v({}).verdict, "partial", "required criteria not met → not correct");
  assert.equal(v({ verdict: "brilliant" }).verdict, "uncertain");
  assert.equal(v({ verdict: "uncertain" }).escalate, true);
  const all = rubric.criteria.map(c => ({ id: c.id, status: "met", quote: "boxing me in" }));
  assert.equal(v({ criteria: all }).verdict, "correct");
  assert.equal(v({ criteria: all }).nextQuestion, "", "no follow-up on a correct answer");
  assert.equal(v({ criteria: [...all.slice(1), { id: all[0].id, status: "contradicted", quote: "" }] }).verdict, "partial");
  assert.equal(v({ criteria: all.map(c => ({ ...c, quote: "I never wrote this" })) }).criteria.every(c => !c.quote), true);
  assert.deepEqual(v({ criteria: all, unsafe_flags: ["u1", "zzz"] }).unsafe, ["u1"]);
  assert.throws(() => validateEvaluation("correct", req, RELEASE));
});

test("the Chapter 6 release validates, meets the M1 slice and keeps composites honest", () => {
  const rep = validateRelease(RELEASE);
  assert.deepEqual(rep.errors, []);
  const story = RELEASE.scenes.filter(s => s.chapter === "ch06");
  assert.ok(story.length >= 3 && story.length <= 5, "3–5 scenes");
  assert.ok(RELEASE.items.length >= 12 && RELEASE.items.length <= 20, "12–20 items");
  assert.ok(RELEASE.items.every(i => i.modes.includes("choice") || i.modes.includes("numeric")), "every item answerable without typing");
  assert.ok(RELEASE.items.filter(i => i.modes.includes("typed")).length >= 8, "typed mode widely available");
  assert.ok(RELEASE.branches.filter(b => b.severity !== "continue").length >= 3, "at least 3 consequence branches");
  assert.ok(RELEASE.cases.length >= 2);
  assert.ok(RELEASE.items.some(i => i.role === "transfer"));
  for (const c of RELEASE.cases.filter(c => c.kind === "composite")) {
    assert.equal(c.reportId, undefined); assert.equal(c.date, undefined); assert.deepEqual(c.findings, []);
    assert.match(c.sourceStatus, /composite/i);
  }
  assert.ok(RELEASE.aircraft.fictional);
  assert.match(RELEASE.notice, /not an FAA-approved/i);
});

test("the validator catches invented case facts and broken references", () => {
  const bad: ContentRelease = structuredClone(RELEASE);
  bad.cases[0].reportId = "ERA22LA123";
  bad.items[0].objectives = ["OBJ-NOPE"];
  bad.status = "published"; bad.preview = false;
  const rep = validateRelease(bad);
  assert.ok(rep.errors.some(e => /composite/i.test(e)), "a composite with a report id is refused");
  assert.ok(rep.errors.some(e => /OBJ-NOPE/.test(e)));
  assert.ok(rep.errors.some(e => /verified|approved/i.test(e)), "a published release needs reviewed content and verified sources");
});
