// Release checks (handoff §13): every reference resolves, every branch leads somewhere valid, every
// required objective has an assessment and a source, keys and tolerances are coherent, and
// historical material can't pretend to be something it isn't.
import type { ContentRelease } from "./types.ts";

export interface ValidationReport { errors: string[]; warnings: string[] }

export function validateRelease(r: ContentRelease): ValidationReport {
  const errors: string[] = [], warnings: string[] = [];
  const err = (m: string) => errors.push(m), warn = (m: string) => warnings.push(m);
  const ids = <T extends { id: string }>(xs: T[], what: string) => {
    const s = new Set<string>();
    for (const x of xs) { if (s.has(x.id)) err(`duplicate ${what} id ${x.id}`); s.add(x.id); }
    return s;
  };
  const src = ids(r.sources, "source"), obj = ids(r.objectives, "objective"), mis = ids(r.misconceptions, "misconception");
  const ch = ids(r.chapters, "chapter"), sc = ids(r.scenes, "scene"), it = ids(r.items, "item"), br = ids(r.branches, "branch");
  const ru = ids(r.rubrics, "rubric");
  ids(r.cases, "case");

  for (const o of r.objectives) {
    if (!r.chapters.some(c => c.id === o.chapter)) err(`objective ${o.id}: unknown chapter ${o.chapter}`);
    if (!o.sources.length) err(`objective ${o.id}: no source`);
    for (const s of o.sources) if (!src.has(s.source)) err(`objective ${o.id}: unknown source ${s.source}`);
    const items = r.items.filter(i => i.objectives.includes(o.id) && i.status !== "retired");
    if (!items.length) err(`objective ${o.id}: no assessment item`);
    if (o.requiredEvidence >= 4 && !items.some(i => i.role === "transfer")) err(`objective ${o.id}: needs application evidence but has no transfer item`);
    if (o.requiredEvidence === 3 && !items.some(i => i.reflection)) err(`objective ${o.id}: needs an explanation but no item asks for one`);
    if (o.requiredEvidence >= 2 && !items.some(i => i.modes.includes("typed") || i.modes.includes("numeric"))) err(`objective ${o.id}: needs recall but no item takes a typed or numeric answer`);
  }
  for (const m of r.misconceptions) if (!obj.has(m.objective)) err(`misconception ${m.id}: unknown objective ${m.objective}`);

  const checkpoints = new Set<string>();
  for (const c of r.chapters) {
    for (const p of c.prerequisites) if (!ch.has(p)) err(`chapter ${c.id}: unknown prerequisite ${p}`);
    if (c.status === "playable" && !c.scenes.length) err(`chapter ${c.id}: playable with no scenes`);
    for (const s of c.scenes) if (!sc.has(s)) err(`chapter ${c.id}: unknown scene ${s}`);
  }
  for (const s of r.scenes) {
    if (!ch.has(s.chapter)) err(`scene ${s.id}: unknown chapter`);
    if (!r.chapters.find(c => c.id === s.chapter)?.scenes.includes(s.id)) err(`scene ${s.id}: not on its chapter's path`);
    if (!s.items.length) err(`scene ${s.id}: no items (dead end)`);
    for (const i of s.items) {
      if (!it.has(i)) err(`scene ${s.id}: unknown item ${i}`);
      else if (r.items.find(x => x.id === i)!.scene !== s.id) err(`scene ${s.id}: item ${i} belongs to another scene`);
    }
    if (checkpoints.has(s.checkpoint)) err(`scene ${s.id}: duplicate checkpoint ${s.checkpoint}`);
    checkpoints.add(s.checkpoint);
  }

  const reached = new Set<string>();
  for (const i of r.items) {
    const where = `item ${i.id}`;
    if (i.scene && !sc.has(i.scene)) err(`${where}: unknown scene`);
    if (i.scene && !r.scenes.find(s => s.id === i.scene)?.items.includes(i.id)) err(`${where}: not on its scene's path`);
    if (!i.objectives.length) err(`${where}: no objective`);
    for (const o of i.objectives) if (!obj.has(o)) err(`${where}: unknown objective ${o}`);
    if (!i.sources.length) err(`${where}: no source`);
    for (const s of i.sources) if (!src.has(s.source)) err(`${where}: unknown source ${s.source}`);
    if (!i.hints.length) warn(`${where}: no hints`);
    if (!i.explanation.length) err(`${where}: no explanation`);
    if (!i.modes.length) err(`${where}: no answer mode`);
    if (i.modes.includes("choice")) {
      if (!i.options || i.options.length < 2) err(`${where}: choice mode with fewer than two options`);
      if (!i.key?.length) err(`${where}: choice mode with no key`);
      for (const k of i.key ?? []) if (!i.options?.some(o => o.id === k)) err(`${where}: key ${k} is not an option`);
      if ((i.key?.length ?? 0) > 1 && !i.multipleAcceptable) err(`${where}: several accepted answers but not marked as such (one defensible best answer, or say so)`);
    }
    if (i.modes.includes("typed") && !i.typedKey) err(`${where}: typed mode without a typed key`);
    for (const p of i.typedAccept ?? []) { try { new RegExp(p, "i"); } catch { err(`${where}: bad pattern ${p}`); } }
    for (const o of i.options ?? []) {
      if (!br.has(o.branch)) err(`${where}: option ${o.id} has unknown branch ${o.branch}`);
      else if (r.branches.find(b => b.id === o.branch)!.item !== i.id) err(`${where}: option ${o.id} uses another item's branch`);
      if (o.misconception && !mis.has(o.misconception)) err(`${where}: option ${o.id} has unknown misconception`);
      const b = r.branches.find(x => x.id === o.branch);
      const keyed = i.key?.includes(o.id);
      if (b && keyed && !(b.verdict === "correct" || b.verdict === "acceptable")) err(`${where}: keyed option ${o.id} leads to a ${b.verdict} branch`);
      if (b && !keyed && (b.verdict === "correct" || b.verdict === "acceptable")) err(`${where}: unkeyed option ${o.id} leads to a ${b.verdict} branch`);
      if (!keyed && !o.misconception) warn(`${where}: wrong option ${o.id} has no misconception tag`);
      reached.add(o.branch);
    }
    if (i.modes.includes("numeric")) {
      const n = i.numeric;
      if (!n) { err(`${where}: numeric mode without a numeric key`); continue; }
      if (!(n.tolerance > 0)) err(`${where}: numeric tolerance must be positive`);
      for (const b of [n.correctBranch, n.wrongBranch, ...n.traps.map(t => t.branch)]) { if (!br.has(b)) err(`${where}: unknown branch ${b}`); reached.add(b); }
      for (const t of n.traps) {
        if (Math.abs(t.value - n.answer) <= n.tolerance + t.tolerance) err(`${where}: trap ${t.value} overlaps the accepted range`);
        if (!mis.has(t.misconception)) err(`${where}: trap ${t.value} has unknown misconception`);
      }
    }
    if (i.reflection) {
      const rb = r.rubrics.find(x => x.id === i.reflection!.rubric);
      if (!rb) err(`${where}: unknown rubric ${i.reflection.rubric}`);
      else if (rb.item !== i.id) err(`${where}: rubric ${rb.id} belongs to another item`);
    }
    if (i.transferItem) {
      const t = r.items.find(x => x.id === i.transferItem);
      if (!t) err(`${where}: unknown transfer item ${i.transferItem}`);
      else if (t.objectives[0] !== i.objectives[0]) err(`${where}: transfer item ${t.id} tests a different objective`);
      else if (t.id === i.id) err(`${where}: transfer item is itself`);
    }
    if (i.safetyCritical && i.role === "decision" && !i.reflection) warn(`${where}: safety-critical decision without a causal explanation check`);
  }
  for (const b of r.branches) {
    if (!it.has(b.item)) err(`branch ${b.id}: unknown item`);
    if (!reached.has(b.id)) err(`branch ${b.id}: unreachable`);
    if (b.verdict === "incorrect" || b.verdict === "unsafe") {
      if (!b.consequence.length && !b.illustration) err(`branch ${b.id}: a wrong answer with no consequence or illustration`);
    }
    if (b.verdict === "unsafe" && b.severity !== "critical") warn(`branch ${b.id}: unsafe but does not stop the simulated flight`);
  }
  for (const rb of r.rubrics) {
    if (!it.has(rb.item)) err(`rubric ${rb.id}: unknown item`);
    if (!rb.criteria.some(c => c.required)) err(`rubric ${rb.id}: no required criterion`);
    if (!rb.unsafe.length) warn(`rubric ${rb.id}: no unsafe claims to flag`);
    if (!r.regression.some(g => g.item === rb.item && g.kind === "reflection")) warn(`rubric ${rb.id}: no regression cases`);
    void ru;
  }
  for (const c of r.cases) {
    for (const o of c.objectives) if (!obj.has(o)) err(`case ${c.id}: unknown objective ${o}`);
    for (const m of c.misconceptions) if (!mis.has(m)) err(`case ${c.id}: unknown misconception ${m}`);
    if (!c.reflection) err(`case ${c.id}: no reflection question`);
    if (c.kind === "composite") {
      if (c.findings.length || c.reportId || c.reportUrl || c.date || c.location) err(`case ${c.id}: a composite can't carry findings, a report, a date or a place`);
      if (!/composite/i.test(c.sourceStatus)) err(`case ${c.id}: a composite must say so in its source status`);
    } else {
      if (!c.reportId || !c.reportUrl) err(`case ${c.id}: a ${c.kind} needs its report ID and URL`);
      if (c.kind === "self-report" && !/self-reported|not independently validated/i.test(c.sourceStatus)) err(`case ${c.id}: a self-report must be labeled as such`);
    }
  }
  for (const g of r.regression) if (!it.has(g.item)) err(`regression ${g.id}: unknown item`);

  if (!r.preview) {
    const unapproved = [...r.scenes, ...r.items, ...r.rubrics, ...r.cases].filter(x => x.status !== "approved" && x.status !== "published");
    for (const x of unapproved) err(`${x.id}: not approved, in a release that isn't a preview`);
    for (const s of r.sources) if (!s.verified) err(`source ${s.id}: unverified, in a release that isn't a preview`);
  }
  return { errors, warnings };
}
