// The content release a session is pinned to. Immutable once published: an edit is a new revision.
import type { ContentRelease } from "../engine/types.ts";
import { SOURCES } from "./sources.ts";
import { AIRCRAFT, CHAPTERS, MISCONCEPTIONS, OBJECTIVES, OUT_OF_SCOPE } from "./curriculum.ts";
import { BRANCHES, ITEMS, RUBRICS, SCENES } from "./ch06.ts";
import { CASES } from "./cases.ts";
import { REGRESSION } from "./regression.ts";

export const RELEASE: ContentRelease = {
  id: "aim-pilot-2026.12-draft",
  revision: 1,
  status: "draft",
  publishedAt: null,
  preview: true,
  notice: "Draft content for a pilot test. Not yet reviewed by a certified flight instructor, and not an FAA-approved course. Never use this app in flight.",
  sourceVersions: Object.fromEntries(SOURCES.map(s => [s.id, s.revision ?? "unspecified"])),
  aircraft: AIRCRAFT,
  sources: SOURCES,
  objectives: OBJECTIVES,
  outOfScope: OUT_OF_SCOPE,
  misconceptions: MISCONCEPTIONS,
  chapters: CHAPTERS,
  scenes: SCENES,
  items: ITEMS,
  branches: BRANCHES,
  rubrics: RUBRICS,
  cases: CASES,
  regression: REGRESSION
};
