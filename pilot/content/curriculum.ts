// Objectives, misconceptions, the training aircraft profile and the ten-chapter journey map.
// ACS codes are task-level codes from FAA-S-ACS-6C, Area I (Preflight Preparation); element-level
// codes and every locator need verification before release (handoff §3, §13).
import type { AircraftProfile, Chapter, Misconception, Objective, OutOfScope } from "../engine/types.ts";

export const AIRCRAFT: AircraftProfile = {
  id: "aim-trainer",
  name: "Aim Trainer",
  fictional: true,
  description: "A fictional four-seat, high-wing, single-engine training airplane.",
  figures: [
    { label: "Fuel flow at planned cruise", value: "8.5 gal/hr (training figure)" },
    { label: "Engine", value: "Normally aspirated piston, fixed-pitch propeller" }
  ],
  notice: "A fictional profile for exercises only. Its figures are not limitations for any real airplane. Use the approved POH/AFM for the airplane you fly."
};

export const OBJECTIVES: Objective[] = [
  {
    id: "OBJ-PRE-INFO",
    title: "Know what preflight information the rules require",
    domain: "Preflight action",
    acs: ["PA.I.D"],
    cfr: ["14 CFR 91.103"],
    sources: [{ source: "SRC-CFR91", locator: "§91.103" }],
    priority: "core",
    requiredEvidence: 2,
    chapter: "ch06"
  },
  {
    id: "OBJ-FUEL",
    title: "Plan fuel to meet VFR reserve requirements",
    domain: "Cross-country flight planning",
    acs: ["PA.I.D"],
    cfr: ["14 CFR 91.151"],
    sources: [{ source: "SRC-CFR91", locator: "§91.151" }, { source: "SRC-PHAK", locator: "Navigation chapter, flight planning" }],
    priority: "safety-critical",
    requiredEvidence: 2,
    chapter: "ch06"
  },
  {
    id: "OBJ-WX-CEILING",
    title: "Find the ceiling in a METAR",
    domain: "Weather information",
    acs: ["PA.I.C"],
    cfr: ["14 CFR 1.1"],
    sources: [{ source: "SRC-CFR1", locator: "§1.1, “Ceiling”" }, { source: "SRC-WXH", locator: "Aviation Weather Handbook, METAR" }],
    priority: "core",
    requiredEvidence: 2,
    chapter: "ch06"
  },
  {
    id: "OBJ-WX-VFRMIN",
    title: "Apply basic VFR weather minimums",
    domain: "Weather information",
    acs: ["PA.I.C", "PA.I.E"],
    cfr: ["14 CFR 91.155"],
    sources: [{ source: "SRC-CFR91", locator: "§91.155" }],
    priority: "safety-critical",
    requiredEvidence: 2,
    chapter: "ch06"
  },
  {
    id: "OBJ-ADM-GONOGO",
    title: "Make a go/no-go decision with set personal minimums",
    domain: "Aeronautical decision-making",
    acs: ["PA.I.C", "PA.I.H"],
    cfr: [],
    sources: [{ source: "SRC-PHAK", locator: "Aeronautical Decision-Making chapter" }],
    priority: "safety-critical",
    requiredEvidence: 2,
    chapter: "ch06"
  },
  {
    id: "OBJ-PERF-DA",
    title: "Estimate density altitude",
    domain: "Performance and limitations",
    acs: ["PA.I.F"],
    cfr: [],
    sources: [{ source: "SRC-PHAK", locator: "Aircraft Performance chapter, density altitude" }],
    priority: "core",
    requiredEvidence: 2,
    chapter: "ch06"
  },
  {
    id: "OBJ-PERF-DAEFFECT",
    title: "Explain how density altitude affects takeoff and climb",
    domain: "Performance and limitations",
    acs: ["PA.I.F"],
    cfr: [],
    sources: [{ source: "SRC-PHAK", locator: "Aircraft Performance chapter" }, { source: "SRC-AFH", locator: "Takeoffs and departure climbs" }],
    priority: "safety-critical",
    requiredEvidence: 3,
    chapter: "ch06"
  },
  {
    id: "OBJ-ADM-MARGIN",
    title: "Recognize a shrinking margin in deteriorating weather and decide early",
    domain: "Aeronautical decision-making",
    acs: ["PA.I.C", "PA.I.H", "PA.VI.C"],
    cfr: ["14 CFR 91.155"],
    sources: [
      { source: "SRC-PHAK", locator: "Aeronautical Decision-Making chapter" },
      { source: "SRC-WXH", locator: "Aviation Weather Handbook" },
      { source: "SRC-AIM", locator: "Chapter 7, Safety of Flight (paragraph to verify)" }
    ],
    priority: "safety-critical",
    requiredEvidence: 4,
    chapter: "ch06"
  }
];

export const OUT_OF_SCOPE: OutOfScope[] = [
  { id: "OOS-PROFICIENCY", title: "Flight proficiency (14 CFR 61.107)", reason: "Practical skills are instructor-led training, not app-completed competencies." },
  { id: "OOS-EXPERIENCE", title: "Aeronautical experience (14 CFR 61.109)", reason: "Flight time is logged with an instructor; the app records none." },
  { id: "OOS-ENDORSE", title: "Endorsements and checkride readiness", reason: "Only an authorized instructor can endorse. App progress is not a pass prediction." }
];

export const MISCONCEPTIONS: Misconception[] = [
  { id: "MIS-PRE-ENDPOINTS", objective: "OBJ-PRE-INFO", label: "Only departure and destination weather matter for VFR", safetyCritical: true },
  { id: "MIS-PRE-POHONLY", objective: "OBJ-PRE-INFO", label: "§91.103 is only about knowing the POH", safetyCritical: false },
  { id: "MIS-PRE-CONTROLLED", objective: "OBJ-PRE-INFO", label: "Weather briefing is required only in controlled airspace", safetyCritical: true },
  { id: "MIS-PRE-LOCAL", objective: "OBJ-PRE-INFO", label: "Local flights need no preflight information", safetyCritical: false },
  { id: "MIS-FUEL-NORESERVE", objective: "OBJ-FUEL", label: "Fuel to the destination is enough; the reserve is forgotten", safetyCritical: true },
  { id: "MIS-FUEL-RESERVEMIX", objective: "OBJ-FUEL", label: "Day and night reserves mixed up", safetyCritical: false },
  { id: "MIS-CEIL-SCT", objective: "OBJ-WX-CEILING", label: "A few or scattered layer counts as a ceiling", safetyCritical: false },
  { id: "MIS-CEIL-OVCONLY", objective: "OBJ-WX-CEILING", label: "Only an overcast layer counts as a ceiling", safetyCritical: true },
  { id: "MIS-CEIL-VIS", objective: "OBJ-WX-CEILING", label: "Good visibility means there is no ceiling", safetyCritical: false },
  { id: "MIS-VFR-CLASSG", objective: "OBJ-WX-VFRMIN", label: "Class G low-altitude minimums apply everywhere", safetyCritical: true },
  { id: "MIS-VFR-CLASSB", objective: "OBJ-WX-VFRMIN", label: "“Clear of clouds” applies outside Class B", safetyCritical: true },
  { id: "MIS-VFR-HIGH", objective: "OBJ-WX-VFRMIN", label: "Above-10,000 ft minimums applied below 10,000 ft", safetyCritical: false },
  { id: "MIS-VFR-GNONE", objective: "OBJ-WX-VFRMIN", label: "Class G airspace has no weather minimums", safetyCritical: true },
  { id: "MIS-ADM-NOPLAN", objective: "OBJ-ADM-GONOGO", label: "Weather decisions can wait until airborne", safetyCritical: true },
  { id: "MIS-DA-NOTEMP", objective: "OBJ-PERF-DA", label: "Density altitude equals field elevation", safetyCritical: false },
  { id: "MIS-DA-OAT", objective: "OBJ-PERF-DA", label: "The full temperature is used instead of its deviation from standard", safetyCritical: false },
  { id: "MIS-DA-SEAISA", objective: "OBJ-PERF-DA", label: "Sea-level standard temperature used at a high airport", safetyCritical: false },
  { id: "MIS-DA-BETTER", objective: "OBJ-PERF-DAEFFECT", label: "Hot, thin air improves performance", safetyCritical: true },
  { id: "MIS-DA-ELEVONLY", objective: "OBJ-PERF-DAEFFECT", label: "Only elevation matters, not temperature or humidity", safetyCritical: true },
  { id: "MIS-DA-ENGINEONLY", objective: "OBJ-PERF-DAEFFECT", label: "Only the engine is affected by thin air", safetyCritical: false },
  { id: "MIS-DA-HUMID", objective: "OBJ-PERF-DAEFFECT", label: "Humid air is denser than dry air", safetyCritical: false },
  { id: "MIS-ADM-SCUD", objective: "OBJ-ADM-MARGIN", label: "Staying beneath the clouds by itself keeps VFR flight safe", safetyCritical: true },
  { id: "MIS-ADM-HOPE", objective: "OBJ-ADM-MARGIN", label: "Continuing and hoping conditions improve (plan continuation)", safetyCritical: true },
  { id: "MIS-ADM-CLOUD", objective: "OBJ-ADM-MARGIN", label: "Flying into cloud without instrument training to continue", safetyCritical: true },
  { id: "MIS-ADM-FLAT", objective: "OBJ-ADM-MARGIN", label: "Flat terrain makes low flight under lowering clouds safe", safetyCritical: true }
];

const planned = (number: number, title: string, themes: string, blurb: string, art: Chapter["art"]): Chapter => ({
  id: `ch${String(number).padStart(2, "0")}`, number, title, themes, blurb, status: "planned",
  prerequisites: number > 1 ? [`ch${String(number - 1).padStart(2, "0")}`] : [], scenes: [], art
});

const day = (view: Chapter["art"]["view"], terrain: Chapter["art"]["terrain"], caption: string, extra: Partial<Chapter["art"]> = {}) =>
  ({ view, time: "day", terrain, caption, alt: caption, ...extra }) as Chapter["art"];

export const CHAPTERS: Chapter[] = [
  planned(1, "First lesson", "Flight controls, forces, instruments, basic systems, aircraft documents, the pilot's role.",
    "Take the controls and find out what an airplane asks of you.", day("ramp", "airport", "A training airplane on the ramp at sunrise", { time: "dusk" })),
  planned(2, "Preparing to fly", "Certificates, medical eligibility, airworthiness, inspections, limitations, preflight, human factors.",
    "What has to be true before you're allowed to go.", day("ramp", "airport", "The ramp in morning light")),
  planned(3, "First departure", "Airport diagrams, signs, markings, radio calls, clearances, runway safety, takeoff performance, airspace.",
    "From the ramp to the runway without a wrong turn.", day("ramp", "airport", "A taxiway at a towered airport")),
  planned(4, "Flight maneuvers", "Angle of attack, stalls, load factor, coordinated flight, stability, ground reference, energy management.",
    "How the wing really works, felt through your hands.", day("cockpit", "plains", "Farmland below a turning wing", { ceilingFt: 6000, visibilitySM: 10 })),
  planned(5, "First solo", "Endorsements, limitations, traffic patterns, landing and go-around judgment, runway incursions.",
    "Three takeoffs, three landings, an empty right seat.", day("ramp", "airport", "The airport at dusk", { time: "dusk" })),
  {
    id: "ch06", number: 6, title: "Cross-country",
    themes: "Weather products and interpretation, flight planning, fuel, performance, and weather decisions en route.",
    blurb: "Plan a long trip, read the sky, and make the call when the valley closes in.",
    status: "playable", prerequisites: ["ch05"],
    scenes: ["06.01", "06.02", "06.03", "06.04", "06.05"],
    art: { view: "cockpit", time: "day", terrain: "valley", ceilingFt: 3500, visibilitySM: 8, caption: "A river valley under a grey lid of cloud", alt: "Illustration: a river valley between ridges under a lowering cloud layer, seen over the glareshield." }
  },
  planned(7, "En route decisions", "Diversions, lost procedures, deteriorating weather, terrain, airspace changes, ADM, workload.",
    "Plans meet the real day.", day("map", "valley", "A route line with a diversion", { progress: 0.5 })),
  planned(8, "Abnormal situations", "Systems failures, emergencies, communications, survival planning, aircraft-specific procedures.",
    "When something stops working.", day("cockpit", "plains", "A quiet cockpit over fields", { ceilingFt: 5000, visibilitySM: 10 })),
  planned(9, "Night and instruments", "Night operations, illusions, physiology, basic instrument concepts, inadvertent IMC risk and prevention.",
    "The same airplane in a different world.", { view: "cockpit", time: "night", terrain: "plains", ceilingFt: 8000, visibilitySM: 10, caption: "Lights of a town at night", alt: "Lights of a town at night" }),
  planned(10, "Checkride and beyond", "Integrated oral practice, privileges and limitations, currency, passengers, post-certification judgment.",
    "Your first flight with a passenger who isn't an instructor.", day("ramp", "airport", "Two seats, one pilot", { time: "dusk" }))
];
