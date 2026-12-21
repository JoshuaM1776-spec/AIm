// Real-world precedent library (handoff §6).
//
// No specific accident case is approved in the handoff, and this release does not invent one.
// These two entries are ILLUSTRATIVE COMPOSITES: teaching stories built from patterns FAA guidance
// describes, with no names, dates, places, aircraft data, report numbers or findings. The app labels
// them as composites wherever they appear. Replace each with a verified NTSB final report or a
// NASA ASRS account (with source status, report ID, exact cited passages and URL) before release.
import type { Case } from "../engine/types.ts";

const SEARCH = [
  { label: "Search NTSB CAROL", url: "https://my.ntsb.gov/" },
  { label: "Search the NASA ASRS database", url: "https://asrs.arc.nasa.gov/search/database.html" }
];

export const CASES: Case[] = [
  {
    id: "CASE-C1",
    title: "A turn that came late",
    kind: "composite",
    sourceStatus: "Illustrative composite: not a real event or a real pilot. A placeholder until a verified, reviewed case is sourced.",
    searchLinks: SEARCH,
    objectives: ["OBJ-ADM-MARGIN"],
    misconceptions: ["MIS-ADM-SCUD", "MIS-ADM-HOPE", "MIS-ADM-CLOUD"],
    outcome: "near-miss",
    stages: [
      { heading: "The situation", body: ["A private pilot plans a summer afternoon trip through a mountain pass to visit family. The forecast calls for VFR with isolated afternoon showers."] },
      { heading: "The decisions", body: [
        "Approaching the pass, the pilot sees cloud on the ridgetops and lower bases ahead. The airport twenty minutes behind is clear.",
        "The pass is only ten minutes across. The pilot descends a few hundred feet to stay below the bases and continues."
      ] },
      { heading: "What happened", body: [
        "Halfway in, rain reduces the visibility and the valley walls are closer than they looked from outside.",
        "The pilot makes a steep turn in the narrowest part of the valley, rolls out heading back the way they came with less terrain clearance than they have ever accepted, and lands at the airport behind them, shaken and unhurt."
      ] },
      { heading: "Looking back", body: ["The decision that mattered wasn't the turn. It was the descent at the entrance: the moment the options started shrinking."] }
    ],
    factors: ["Lowering ceiling", "Rising terrain", "Rain reducing visibility", "Descending to stay below cloud", "Destination pressure"],
    findings: [],
    interpretation: [
      "Instructional interpretation, not an investigation finding: the margin was lost gradually, through small decisions that each seemed reasonable at the time. Turning back at the valley entrance, where the return was easy, was the highest-leverage moment.",
      "What was knowable then: cloud on the ridgetops, lower bases ahead, clear weather behind. What we know only in hindsight: how narrow the valley would feel in rain."
    ],
    reflection: "Where was this pilot's best decision point, and what would have made it easy to take?",
    status: "draft"
  },
  {
    id: "CASE-C2",
    title: "The diversion nobody wrote about",
    kind: "composite",
    sourceStatus: "Illustrative composite: not a real event or a real pilot. A placeholder until a verified, reviewed case is sourced.",
    searchLinks: SEARCH,
    objectives: ["OBJ-ADM-MARGIN", "OBJ-ADM-GONOGO"],
    misconceptions: ["MIS-ADM-HOPE", "MIS-ADM-FLAT", "MIS-ADM-NOPLAN"],
    outcome: "good-decision",
    stages: [
      { heading: "The situation", body: ["A student pilot on a solo cross-country over farmland sees haze thickening into the late sun and showers ahead. The destination is still reporting VFR."] },
      { heading: "The plan made on the ground", body: ["The night before, the student and their instructor had briefed a trigger: visibility below 5 SM, or showers on the route, means divert or return. They had marked an alternate a few miles off course."] },
      { heading: "What happened", body: [
        "At the next checkpoint, both triggers are met. The student diverts to the alternate, calls the instructor from the ground, and waits two hours for the showers to pass.",
        "The flight home that evening is uneventful."
      ] },
      { heading: "Looking back", body: ["Nothing about this flight appears in any report. Good decisions rarely produce a story, which is one reason accident records can't show you everything that went right."] }
    ],
    factors: ["Trigger set before the flight", "Alternate chosen in advance", "Willingness to arrive late"],
    findings: [],
    interpretation: [
      "Instructional interpretation: the in-flight decision was easy because the hard part, deciding what would count as “too much”, was done on the ground.",
      "Voluntary reporting programs such as NASA ASRS are one place pilots describe close calls and decisions in their own words. Those accounts are self-reported and not independently validated."
    ],
    reflection: "What did this pilot decide before the flight that made the decision in the air easy?",
    status: "draft"
  }
];
