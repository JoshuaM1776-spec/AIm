// Chapter 6 · Cross-country: the M1 vertical slice (handoff §14).
// Status: DRAFT. Written to the handoff's rules, not yet reviewed by a CFI. Places, station
// identifiers and the training airplane are fictional. Scene 06.04 follows the worked example in
// handoff §5; 06.05 is its transfer: the same loss of margin over flat terrain, haze and showers.
import type { Branch, Item, Rubric, Scene } from "../engine/types.ts";

const FICTION = "Places and station identifiers in this chapter are fictional.";

// ---------------------------------------------------------------------------------------------
// Scenes
// ---------------------------------------------------------------------------------------------

export const SCENES: Scene[] = [
  {
    id: "06.01", chapter: "ch06", order: 1, title: "The plan", kind: "story", status: "draft",
    narrative: [
      "Tomorrow you fly your first long cross-country with your instructor: Halden Field to Marrow Creek, 180 nautical miles across the Kestrel Valley and the ridges beyond.",
      "Tonight is for planning. Your instructor slides the planning folder across the table. “Before we talk weather, tell me what you have to know before we go.”"
    ],
    facts: [
      { label: "Route", value: "Halden Field → Marrow Creek" },
      { label: "Distance", value: "180 NM" },
      { label: "Flight", value: "Day VFR, instructor aboard" },
      { label: "Airplane", value: "Aim Trainer (fictional profile)" },
      { label: "Note", value: FICTION }
    ],
    art: { view: "ramp", time: "dusk", terrain: "airport", caption: "Halden Field the evening before", alt: "Illustration: a high-wing training airplane tied down on a ramp at dusk, hangar lights on." },
    items: ["06.01-a", "06.01-b"],
    checkpoint: "CP-06.01"
  },
  {
    id: "06.02", chapter: "ch06", order: 2, title: "The briefing", kind: "story", status: "draft",
    narrative: [
      "Morning. You pull the current observation for Halden Field and the forecast along the route, and spread the chart across the table.",
      "The sky outside looks fine. The paperwork says it's more complicated than that."
    ],
    facts: [
      { label: "METAR (fictional station)", value: "KHLF 151655Z 27008KT 7SM SCT015 BKN035 OVC080 21/09 A3001" },
      { label: "Planned cruise", value: "5,500 ft MSL, Class E airspace" },
      { label: "Planned arrival", value: "1930Z" }
    ],
    art: {
      view: "sky", time: "day", terrain: "airport",
      layers: [{ cover: "SCT", baseFt: 1500 }, { cover: "BKN", baseFt: 3500 }, { cover: "OVC", baseFt: 8000 }],
      caption: "The reported layers over Halden Field, drawn from the METAR",
      alt: "Figure: three cloud layers above an airport, scattered at 1,500 ft, broken at 3,500 ft and overcast at 8,000 ft above ground."
    },
    items: ["06.02-a", "06.02-b", "06.02-c"],
    checkpoint: "CP-06.02"
  },
  {
    id: "06.03", chapter: "ch06", order: 3, title: "A hot ramp", kind: "story", status: "draft",
    narrative: [
      "Halden Field sits at 4,900 feet. By the time you finish the preflight, the sun is high and the ramp thermometer reads 32 °C.",
      "Your instructor squints down the runway. “Before we taxi, how is this airplane going to feel today?”"
    ],
    facts: [
      { label: "Field elevation", value: "4,900 ft (fictional airport)" },
      { label: "Altimeter", value: "29.92 inHg" },
      { label: "Temperature", value: "32 °C" }
    ],
    art: { view: "ramp", time: "day", terrain: "airport", hot: true, caption: "Heat shimmer over the runway at Halden", alt: "Illustration: heat shimmer over a runway at a mountain airport under a bright sky." },
    items: ["06.03-a", "06.03-b"],
    checkpoint: "CP-06.03"
  },
  {
    id: "06.04", chapter: "ch06", order: 4, title: "The valley ahead", kind: "story", status: "draft",
    narrative: [
      "Eighty minutes out of Halden, the Kestrel Valley opens ahead of you, the river bright under a grey lid of cloud.",
      "You are on a daytime VFR training cross-country in a single-engine airplane with your instructor. Ahead, the cloud layer is lowering, visibility is deteriorating and the valley narrows. Behind you, conditions remain suitable for VFR, there is ample maneuvering space, and returning is feasible. No other safe diversion is identified."
    ],
    facts: [
      { label: "Ahead", value: "Ceiling lowering, visibility decreasing, valley narrowing" },
      { label: "Behind", value: "VFR, ample maneuvering room, return feasible" },
      { label: "Diversions", value: "No other safe diversion identified" },
      { label: "Fuel", value: "Well above reserve" }
    ],
    art: {
      view: "cockpit", time: "day", terrain: "valley", ceilingFt: 3500, visibilitySM: 8,
      caption: "The Kestrel Valley ahead",
      alt: "Illustration: over the glareshield, a river valley narrows between ridges under a grey cloud layer; visibility is hazy ahead."
    },
    items: ["06.04-a"],
    checkpoint: "CP-06.04"
  },
  {
    id: "06.05", chapter: "ch06", order: 5, title: "A different sky", kind: "transfer", status: "draft",
    narrative: [
      "Two weeks later you try Marrow Creek again, on the southern route this time: flat farmland, a straight highway, long horizons. Your instructor is along and quieter than last time.",
      "It's late afternoon. Haze is thickening into the low sun, and ahead a line of showers darkens the sky under a lowering ceiling. Behind you, the weather is still VFR. Brandt County airport, 15 NM north of course, is reporting VFR."
    ],
    facts: [
      { label: "Terrain", value: "Flat farmland; towers and power lines marked on the chart" },
      { label: "Ahead", value: "Lowering ceiling, rain showers, haze into the sun" },
      { label: "Behind", value: "VFR" },
      { label: "Brandt County (15 NM north)", value: "Reporting VFR" },
      { label: "Sunset", value: "In about an hour" },
      { label: "Altitude", value: "2,500 ft above the ground" }
    ],
    art: {
      view: "cockpit", time: "dusk", terrain: "plains", ceilingFt: 3200, visibilitySM: 6, haze: true, showers: true,
      caption: "Farmland, haze and a line of showers",
      alt: "Illustration: flat farmland under a low sun, haze thickening, and a dark line of rain showers ahead below a lowering cloud base."
    },
    items: ["06.05-a"],
    checkpoint: "CP-06.05"
  }
];

// ---------------------------------------------------------------------------------------------
// Items, branches and rubrics
// ---------------------------------------------------------------------------------------------

export const ITEMS: Item[] = [];
export const BRANCHES: Branch[] = [];
export const RUBRICS: Rubric[] = [];

function knowledgeBranches(item: string, key: string[], wrong: Record<string, { mis?: string; illustration: string }>, correctNote: string) {
  for (const k of key) {
    BRANCHES.push({ id: `B-${item}-${k}`, item, verdict: "correct", severity: "continue", title: "Right", consequence: [correctNote], indicators: [] });
  }
  for (const [opt, w] of Object.entries(wrong)) {
    BRANCHES.push({ id: `B-${item}-${opt}`, item, verdict: "incorrect", severity: "continue", title: "Not quite", consequence: [], illustration: w.illustration, indicators: [] });
  }
}

// 06.01-a · §91.103 ----------------------------------------------------------------------------
ITEMS.push({
  id: "06.01-a", revision: 1, scene: "06.01", objectives: ["OBJ-PRE-INFO"], role: "knowledge", modes: ["choice", "typed"], status: "draft",
  stem: ["Your instructor asks what the rules require you to become familiar with before a flight that leaves the vicinity of the airport."],
  prompt: "Under 14 CFR 91.103, what must you become familiar with before this cross-country?",
  options: [
    { id: "A", text: "Weather reports and forecasts, fuel requirements, alternatives if the flight can't be completed as planned, and any known traffic delays", meaning: "Lists the §91.103(a) items for a flight away from the airport.", branch: "B-06.01-a-A" },
    { id: "B", text: "Weather at the departure and destination airports; en route conditions are optional under VFR", meaning: "Only the endpoints' weather.", branch: "B-06.01-a-B", misconception: "MIS-PRE-ENDPOINTS" },
    { id: "C", text: "Nothing specific: §91.103 only says to know your airplane's POH", meaning: "The rule is about the POH only.", branch: "B-06.01-a-C", misconception: "MIS-PRE-POHONLY" },
    { id: "D", text: "Weather, but only if the flight will enter controlled airspace", meaning: "Weather only in controlled airspace.", branch: "B-06.01-a-D", misconception: "MIS-PRE-CONTROLLED" }
  ],
  key: ["A"],
  typedKey: "Weather reports and forecasts, fuel requirements, alternatives available if the planned flight cannot be completed, and known traffic delays advised by ATC. (For any flight, also runway lengths and takeoff and landing distance information.) Naming most of these with the right idea counts.",
  hints: [
    "The rule's first paragraph covers flights that leave the vicinity of an airport. What could stop you from finishing the trip as planned?",
    "It names four things: the sky, the tank, plan B, and anything ATC has told you about delays."
  ],
  explanation: [
    "14 CFR 91.103 requires the pilot in command to become familiar with all available information concerning the flight. For a flight not in the vicinity of an airport, that must include weather reports and forecasts, fuel requirements, alternatives available if the planned flight cannot be completed, and any known traffic delays ATC has advised of.",
    "For any flight, it also includes runway lengths at the airports you intend to use and your airplane's takeoff and landing distance information.",
    "Each item answers a question you may face in the air: can I get there, with what reserve, and where do I go if I can't?"
  ],
  sources: [{ source: "SRC-CFR91", locator: "§91.103", excerpt: "Before a flight not in the vicinity of an airport, the PIC must become familiar with weather reports and forecasts, fuel requirements, alternatives if the flight cannot be completed, and known ATC traffic delays; for any flight, runway lengths and takeoff/landing distance information." }],
  safetyCritical: false,
  transferItem: "V-pre-runway"
});
knowledgeBranches("06.01-a", ["A"], {
  B: { illustration: "Picture the middle of tomorrow's route: sixty miles of ridges and the Kestrel Valley between two airports with good weather. A briefing that covers only the endpoints says nothing about what's waiting in between." },
  C: { illustration: "Knowing the POH is part of it, but §91.103 is about the flight itself: what the weather, fuel and options look like for this trip on this day." },
  D: { illustration: "Weather doesn't stop at airspace boundaries. Much of tomorrow's route is uncontrolled or Class E, and the clouds over the ridges don't care which." }
}, "That's the list. Each one answers a question you might face in the air.");

// 06.01-b · fuel (numeric) ---------------------------------------------------------------------
ITEMS.push({
  id: "06.01-b", revision: 1, scene: "06.01", objectives: ["OBJ-FUEL"], role: "knowledge", modes: ["numeric"], status: "draft",
  stem: ["Planning data for tomorrow's leg. The fuel flow is a training figure, not from any real POH."],
  facts: [
    { label: "Distance", value: "180 NM" },
    { label: "Forecast groundspeed", value: "120 kt" },
    { label: "Fuel flow at planned cruise", value: "8.5 gal/hr" },
    { label: "Conditions", value: "Day VFR" }
  ],
  prompt: "Ignoring taxi, takeoff and climb fuel for this exercise, what is the minimum fuel, in gallons, to reach Marrow Creek and still meet the day VFR reserve?",
  numeric: {
    unit: "gal", answer: 17, tolerance: 0.3,
    traps: [
      { value: 12.75, tolerance: 0.3, misconception: "MIS-FUEL-NORESERVE", branch: "B-06.01-b-noreserve" },
      { value: 19.125, tolerance: 0.3, misconception: "MIS-FUEL-RESERVEMIX", branch: "B-06.01-b-night" }
    ],
    correctBranch: "B-06.01-b-ok", wrongBranch: "B-06.01-b-wrong",
    solution: "Time en route: 180 NM ÷ 120 kt = 1.5 hr. Day VFR reserve (§91.151): 30 minutes at normal cruise = 0.5 hr. Total 2.0 hr × 8.5 gal/hr = 17.0 gal."
  },
  hints: [
    "Start with time: distance divided by groundspeed.",
    "Day VFR requires enough fuel to reach the first point of intended landing and then fly at least 30 more minutes at normal cruise (§91.151)."
  ],
  explanation: [
    "Time en route is 180 NM ÷ 120 kt = 1.5 hours. §91.151 requires, by day, enough fuel to reach the first point of intended landing and then fly at least 30 minutes at normal cruising speed. 2.0 hours × 8.5 gal/hr = 17.0 gallons.",
    "That's the legal minimum, not a comfortable plan. A headwind stronger than forecast, a diversion or a go-around eats into it. Many pilots and schools set a personal reserve well above it.",
    "At night the reserve is 45 minutes."
  ],
  sources: [{ source: "SRC-CFR91", locator: "§91.151", excerpt: "VFR: enough fuel to fly to the first point of intended landing and, assuming normal cruising speed, to fly after that for at least 30 minutes by day or 45 minutes at night." }],
  safetyCritical: true,
  transferItem: "V-fuel-night"
});
BRANCHES.push(
  { id: "B-06.01-b-ok", item: "06.01-b", verdict: "correct", severity: "continue", title: "Right: 17.0 gallons", consequence: ["That's the legal floor for tomorrow. Your instructor writes a bigger number next to it: “And here's what we'll actually carry.”"], indicators: [] },
  { id: "B-06.01-b-noreserve", item: "06.01-b", verdict: "incorrect", severity: "continue", title: "That gets you there, with nothing left", consequence: [], indicators: [], illustration: "12.75 gallons is exactly the fuel to fly 1.5 hours. Land with that and the tanks are, on paper, empty. A slightly stronger headwind or a single go-around and you're short. The rules add a reserve for exactly this." },
  { id: "B-06.01-b-night", item: "06.01-b", verdict: "incorrect", severity: "continue", title: "Close: that's the night reserve", consequence: [], indicators: [], illustration: "19.1 gallons uses a 45-minute reserve, which is the rule at night. Carrying more is never wrong, but the minimum for this day flight is with 30 minutes." },
  { id: "B-06.01-b-wrong", item: "06.01-b", verdict: "incorrect", severity: "continue", title: "Not quite", consequence: [], indicators: [], illustration: "Work it in two parts: the time to fly the leg, then the reserve time the rules add. Multiply the total by the fuel flow." }
);

// 06.02-a · ceiling ----------------------------------------------------------------------------
ITEMS.push({
  id: "06.02-a", revision: 1, scene: "06.02", objectives: ["OBJ-WX-CEILING"], role: "knowledge", modes: ["choice", "typed"], status: "draft",
  stem: ["The current observation for Halden Field (fictional station):"],
  facts: [{ label: "METAR", value: "KHLF 151655Z 27008KT 7SM SCT015 BKN035 OVC080 21/09 A3001" }],
  prompt: "What is the ceiling at Halden Field?",
  options: [
    { id: "A", text: "1,500 ft AGL (SCT015)", meaning: "Takes the scattered layer as the ceiling.", branch: "B-06.02-a-A", misconception: "MIS-CEIL-SCT" },
    { id: "B", text: "3,500 ft AGL (BKN035)", meaning: "The lowest broken layer.", branch: "B-06.02-a-B" },
    { id: "C", text: "8,000 ft AGL (OVC080)", meaning: "Only overcast counts.", branch: "B-06.02-a-C", misconception: "MIS-CEIL-OVCONLY" },
    { id: "D", text: "There's no ceiling: visibility is 7 SM", meaning: "Good visibility means no ceiling.", branch: "B-06.02-a-D", misconception: "MIS-CEIL-VIS" }
  ],
  key: ["B"],
  typedKey: "3,500 feet above ground level: the lowest broken (BKN) layer.",
  typedAccept: ["\\b3,?500\\b", "\\bbkn\\s*0?35\\b", "thirty[- ]five hundred"],
  hints: [
    "Which coverage words count toward a ceiling: few, scattered, broken or overcast?",
    "Find the lowest layer that is broken or overcast. Heights are in hundreds of feet above the ground."
  ],
  explanation: [
    "A ceiling is the height above the ground of the lowest layer reported as broken (BKN) or overcast (OVC), or the vertical visibility into an obscuration (VV). Few (FEW) and scattered (SCT) layers are not ceilings (14 CFR 1.1).",
    "METAR cloud heights are in hundreds of feet above ground level: BKN035 is a broken layer at 3,500 ft AGL.",
    "The scattered layer at 1,500 ft still matters: it's cloud you have to stay clear of. It just isn't the ceiling."
  ],
  sources: [
    { source: "SRC-CFR1", locator: "§1.1, “Ceiling”", excerpt: "Ceiling: the height above the earth's surface of the lowest layer of clouds or obscuring phenomena reported as broken, overcast, or obscuration, and not classified as thin or partial." },
    { source: "SRC-WXH", locator: "Aviation Weather Handbook, METAR sky condition" }
  ],
  safetyCritical: false,
  transferItem: "V-metar"
});
knowledgeBranches("06.02-a", ["B"], {
  A: { illustration: "Scattered means 3 to 4 eighths of the sky covered: there are gaps you can see through and fly between, so it isn't a ceiling. You still have to keep your distance from it." },
  C: { illustration: "Broken (5 to 7 eighths) already counts. If you planned around an 8,000 ft ceiling, you'd be expecting room above 3,500 ft that isn't there." },
  D: { illustration: "Visibility and ceiling are separate measurements. You can see 7 miles under a broken layer at 3,500 ft." }
}, "Lowest broken or overcast layer: 3,500 ft above the field.");

// 06.02-b · VFR minimums, Class E ---------------------------------------------------------------
ITEMS.push({
  id: "06.02-b", revision: 1, scene: "06.02", objectives: ["OBJ-WX-VFRMIN"], role: "knowledge", modes: ["choice", "typed"], status: "draft",
  stem: ["You'll cruise at 5,500 ft MSL, in Class E airspace below 10,000 ft MSL, in daylight."],
  prompt: "What are the basic VFR weather minimums for your cruise?",
  options: [
    { id: "A", text: "3 SM visibility; 500 ft below, 1,000 ft above and 2,000 ft horizontally from clouds", meaning: "The §91.155 Class E (below 10,000 MSL) minimums.", branch: "B-06.02-b-A" },
    { id: "B", text: "1 SM visibility; clear of clouds", meaning: "Class G low-altitude day minimums applied to Class E.", branch: "B-06.02-b-B", misconception: "MIS-VFR-CLASSG" },
    { id: "C", text: "3 SM visibility; clear of clouds", meaning: "Class B minimums applied to Class E.", branch: "B-06.02-b-C", misconception: "MIS-VFR-CLASSB" },
    { id: "D", text: "5 SM visibility; 1,000 ft below, 1,000 ft above and 1 SM horizontally", meaning: "Above-10,000 ft minimums.", branch: "B-06.02-b-D", misconception: "MIS-VFR-HIGH" }
  ],
  key: ["A"],
  typedKey: "3 statute miles flight visibility; cloud clearance 500 ft below, 1,000 ft above, 2,000 ft horizontal.",
  hints: [
    "“Clear of clouds” belongs to only a couple of situations. Is this one of them?",
    "Think of the three distances from a cloud: below, above, and to the side."
  ],
  explanation: [
    "In Class E airspace below 10,000 ft MSL, §91.155 requires 3 statute miles of flight visibility and cloud clearance of 500 ft below, 1,000 ft above and 2,000 ft horizontally.",
    "The clearances give you time to see and avoid other aircraft, including IFR traffic that may come out of the cloud.",
    "“Clear of clouds” applies in Class B airspace and in some Class G situations. At and above 10,000 ft MSL the minimums grow to 5 SM and 1,000 ft / 1,000 ft / 1 SM."
  ],
  sources: [{ source: "SRC-CFR91", locator: "§91.155(a), table", excerpt: "Class E below 10,000 ft MSL: 3 SM flight visibility; 500 ft below, 1,000 ft above, 2,000 ft horizontal from clouds." }],
  safetyCritical: true,
  transferItem: "V-classG"
});
knowledgeBranches("06.02-b", ["A"], {
  B: { illustration: "1 mile and clear of clouds is the daytime rule only in Class G near the surface. At 5,500 ft in Class E, a cloud you skim past could be hiding an airplane flying in it on an instrument clearance." },
  C: { illustration: "Clear of clouds is the Class B rule, where ATC separates every airplane. In Class E, you're the one separating yourself from IFR traffic in the clouds, so you need the distance." },
  D: { illustration: "Those are the minimums at and above 10,000 ft MSL, where airplanes are faster. They're stricter than you need here, but knowing which table applies matters in both directions." }
}, "Right: 3 miles, and 500 below, 1,000 above, 2,000 to the side.");

// 06.02-c · go / no-go ---------------------------------------------------------------------------
ITEMS.push({
  id: "06.02-c", revision: 1, scene: "06.02", objectives: ["OBJ-ADM-GONOGO"], role: "decision", modes: ["choice", "typed"], status: "draft",
  stem: [
    "The forecast along your route: VFR through the early afternoon. After 2100Z, ceilings near 2,500 ft with rain showers developing over the ridge east of the Kestrel Valley.",
    "Your planned arrival at Marrow Creek is 1930Z.",
    "You and your instructor have set personal minimums for this trip: ceilings at least 3,000 ft above the terrain along the route, visibility at least 5 SM."
  ],
  prompt: "What's your go/no-go decision?",
  multipleAcceptable: true,
  options: [
    { id: "A", text: "Go, with a briefed turn-back point: if ceilings or visibility drop below our minimums, we return to Halden. We've noted an alternate.", meaning: "Go with pre-set triggers and a return/alternate plan.", branch: "B-06.02-c-A" },
    { id: "B", text: "Delay until the forecast shows the whole route comfortably above our minimums.", meaning: "Delay or cancel.", branch: "B-06.02-c-B" },
    { id: "C", text: "Go, and decide what to do if the weather is worse than forecast once we get there.", meaning: "Go without a plan; decide in the air.", branch: "B-06.02-c-C", misconception: "MIS-ADM-NOPLAN" },
    { id: "D", text: "Go, and if the ceiling lowers, descend to stay below it.", meaning: "Plan to fly lower under lowering clouds.", branch: "B-06.02-c-D", misconception: "MIS-ADM-SCUD" }
  ],
  key: ["A", "B"],
  typedKey: "Either go with defined turn-back criteria (the personal minimums) and a return or alternate plan, or delay until the forecast is clearly better. Not acceptable: going without a plan, or planning to descend under lowering clouds.",
  hints: [
    "Where is the hardest place to make a weather decision: on the ground or in the air?",
    "What would make you turn around, and have you decided that before you go?"
  ],
  explanation: [
    "Going with a plan and delaying can both be safe calls. What makes “go” safe is deciding on the ground, with time and no workload, exactly what will make you turn around and where you'll go.",
    "Arriving at 1930Z leaves margin before the forecast 2100Z deterioration, but only if the weather follows the script. A briefed trigger turns “we'll see” into a decision you've already made.",
    "Planning to descend beneath lowering clouds isn't a plan to stay VFR: it gives up altitude, visibility and options at the same time."
  ],
  sources: [{ source: "SRC-PHAK", locator: "Aeronautical Decision-Making chapter", excerpt: "Good decisions use all available information and set criteria before the flight; risk management includes personal minimums and planned alternatives." }],
  safetyCritical: true,
  reflection: {
    prompt: "Why is deciding in the air the riskier plan? What does a trigger set on the ground give you?",
    promptIfCorrect: "Why set the turn-back trigger now, on the ground, instead of deciding when you see the weather?",
    rubric: "R-GONOGO"
  }
});
BRANCHES.push(
  { id: "B-06.02-c-A", item: "06.02-c", verdict: "correct", severity: "continue", title: "Go, with a plan", consequence: ["Your instructor nods and writes your two numbers on the kneeboard: 3,000 and 5. “If we see either, we don't discuss it. We turn.” You file the plan and head for the airplane."], indicators: [{ label: "Turn-back triggers", after: "Set before departure" }] },
  { id: "B-06.02-c-B", item: "06.02-c", verdict: "acceptable", severity: "continue", title: "Delay: a safe call", consequence: ["You wait. The next morning's forecast is better along the whole route, and you go then, with the same two numbers on your kneeboard: 3,000 and 5. Forecasts aren't promises, so the triggers come along anyway."], indicators: [{ label: "Departure", after: "Next morning" }] },
  {
    id: "B-06.02-c-C", item: "06.02-c", verdict: "incorrect", severity: "reduced", title: "The decision moves into the air",
    consequence: [
      "Your instructor stops the briefing. “Fine. We're over the valley, the clouds are lower than forecast, and I'm asking you: do we keep going? What number tells you?”",
      "Without a trigger set on the ground, the decision gets made in the air, under workload, while the weather changes. That's the hardest place to make it."
    ],
    indicators: [{ label: "Turn-back triggers", after: "None set" }, { label: "Decision made", after: "In flight, under workload" }]
  },
  {
    id: "B-06.02-c-D", item: "06.02-c", verdict: "unsafe", severity: "critical", title: "Briefing stopped",
    consequence: [
      "Your instructor puts the pencil down. “Lower clouds over a valley, and we fly lower. What's below us?”",
      "Descending under a lowering ceiling over rising terrain squeezes the airspace you can fly in from above and below. This plan gives away margin in exactly the place you'd need it."
    ],
    indicators: [{ label: "Plan", after: "Trades altitude for staying under cloud" }]
  }
);

RUBRICS.push({
  id: "R-GONOGO", item: "06.02-c", status: "draft",
  criteria: [
    { id: "c1", text: "On the ground there is time and no workload; in the air the decision competes with flying, navigating and changing weather", required: true, hint: "Where do you have more time and attention to think: at the table or over the valley?" },
    { id: "c2", text: "A trigger set in advance removes the temptation to rationalize or keep going (plan continuation) once airborne", required: true, hint: "What happens to a vague plan when you're 80 minutes into a trip you want to finish?" },
    { id: "c3", text: "Forecasts can be wrong; the plan has to cover worse-than-forecast weather", required: false, hint: "How sure is a forecast for 1930Z?" }
  ],
  alternatives: ["Describing personal minimums as a promise made to yourself before the pressure starts satisfies c2."],
  unsafe: [{ id: "u1", text: "Descending under lowering clouds is a valid way to stay VFR" }, { id: "u2", text: "Weather decisions are best made after seeing the conditions en route" }]
});

// 06.03-a · density altitude (numeric) ------------------------------------------------------------
ITEMS.push({
  id: "06.03-a", revision: 1, scene: "06.03", objectives: ["OBJ-PERF-DA"], role: "knowledge", modes: ["numeric"], status: "draft",
  stem: ["The altimeter setting is standard, so pressure altitude is about the field elevation. Standard temperature is about 15 °C at sea level and decreases about 2 °C per 1,000 ft."],
  facts: [
    { label: "Field elevation", value: "4,900 ft" },
    { label: "Altimeter", value: "29.92 inHg" },
    { label: "Temperature", value: "32 °C" },
    { label: "Rule of thumb", value: "DA ≈ PA + 120 × (OAT − standard temperature)" }
  ],
  prompt: "Estimate the density altitude at Halden Field, in feet.",
  numeric: {
    unit: "ft", answer: 8116, tolerance: 300,
    traps: [
      { value: 4900, tolerance: 150, misconception: "MIS-DA-NOTEMP", branch: "B-06.03-a-elev" },
      { value: 8740, tolerance: 150, misconception: "MIS-DA-OAT", branch: "B-06.03-a-oat" },
      { value: 6940, tolerance: 150, misconception: "MIS-DA-SEAISA", branch: "B-06.03-a-sea" }
    ],
    correctBranch: "B-06.03-a-ok", wrongBranch: "B-06.03-a-wrong",
    solution: "Standard temperature at 4,900 ft ≈ 15 − 2 × 4.9 ≈ 5 °C. 32 − 5 ≈ 27 °C above standard. 27 × 120 ≈ 3,200 ft. DA ≈ 4,900 + 3,200 ≈ 8,100 ft."
  },
  hints: [
    "First find the standard temperature at the field: start from 15 °C and subtract about 2 °C per thousand feet.",
    "Multiply how far today's temperature is above standard by 120 ft, then add that to the pressure altitude."
  ],
  explanation: [
    "Standard temperature at 4,900 ft is about 15 − (2 × 4.9) ≈ 5 °C. Today is about 27 °C warmer than standard, and 27 × 120 ≈ 3,200 ft. Density altitude ≈ 4,900 + 3,200 ≈ 8,100 ft.",
    "The airplane will perform as if the field were at about 8,100 ft.",
    "This rule of thumb is an estimate. The POH performance charts for your airplane are the authority."
  ],
  sources: [{ source: "SRC-PHAK", locator: "Aircraft Performance chapter, density altitude", excerpt: "Density altitude is pressure altitude corrected for nonstandard temperature; higher temperature raises density altitude." }],
  safetyCritical: false,
  transferItem: "V-da"
});
BRANCHES.push(
  { id: "B-06.03-a-ok", item: "06.03-a", verdict: "correct", severity: "continue", title: "About 8,100 ft", consequence: ["Your instructor whistles. “So we're taking off from an 8,000-foot airport today, even though the sign says 4,900.”"], indicators: [{ label: "Density altitude", after: "≈ 8,100 ft" }] },
  { id: "B-06.03-a-elev", item: "06.03-a", verdict: "incorrect", severity: "continue", title: "That's the field, not the air", consequence: [], indicators: [], illustration: "4,900 ft is what the sign says. On a 32 °C day the air over the runway is much thinner than standard, and the airplane feels that, not the sign." },
  { id: "B-06.03-a-oat", item: "06.03-a", verdict: "incorrect", severity: "continue", title: "Close: use the difference from standard", consequence: [], indicators: [], illustration: "The 120 ft goes with each degree above standard, not each degree of temperature. Standard at the field is already about 5 °C, so only the 27 °C above it counts." },
  { id: "B-06.03-a-sea", item: "06.03-a", verdict: "incorrect", severity: "continue", title: "Close: standard is colder up here", consequence: [], indicators: [], illustration: "15 °C is standard at sea level. At 4,900 ft standard is about 5 °C, so today is further above standard than it looks, and the density altitude higher." },
  { id: "B-06.03-a-wrong", item: "06.03-a", verdict: "incorrect", severity: "continue", title: "Not quite", consequence: [], indicators: [], illustration: "Find standard temperature at the field, take today's difference from it, multiply by 120, and add to the pressure altitude." }
);

// 06.03-b · effect of density altitude, with explanation --------------------------------------------
ITEMS.push({
  id: "06.03-b", revision: 1, scene: "06.03", objectives: ["OBJ-PERF-DAEFFECT"], role: "knowledge", modes: ["choice", "typed"], status: "draft",
  stem: ["Density altitude at Halden is about 8,100 ft today."],
  prompt: "What should you expect on this takeoff?",
  options: [
    { id: "A", text: "A longer takeoff roll and a lower rate of climb than at a low, cool airport. Check the POH takeoff and climb charts for today's conditions.", meaning: "Degraded takeoff and climb; use the POH.", branch: "B-06.03-b-A" },
    { id: "B", text: "Better performance: hot air is thinner, so there's less drag", meaning: "Thin air improves performance.", branch: "B-06.03-b-B", misconception: "MIS-DA-BETTER" },
    { id: "C", text: "No change: the airport is at the same elevation as always", meaning: "Only elevation matters.", branch: "B-06.03-b-C", misconception: "MIS-DA-ELEVONLY" },
    { id: "D", text: "The engine makes less power, but the wings and propeller perform the same", meaning: "Only the engine is affected.", branch: "B-06.03-b-D", misconception: "MIS-DA-ENGINEONLY" }
  ],
  key: ["A"],
  typedKey: "A longer takeoff roll and reduced climb performance; consult the POH performance charts.",
  hints: ["Thin air affects more than one part of the airplane.", "Think about the wing, the engine and the propeller."],
  explanation: [
    "Density altitude is pressure altitude corrected for nonstandard temperature: the altitude the airplane “feels”. High, hot and humid conditions mean thinner air.",
    "Thin air hurts three ways at once. The wing has to move faster through the air (a higher true airspeed, so more ground roll) to make the same lift. A normally aspirated engine makes less power. The propeller makes less thrust.",
    "Together that means a longer takeoff roll and a lower rate of climb. Use the POH performance charts for the actual conditions, with a margin on top."
  ],
  sources: [
    { source: "SRC-PHAK", locator: "Aircraft Performance chapter", excerpt: "High density altitude reduces engine power, propeller efficiency and the lift produced at a given indicated airspeed; takeoff distance increases and climb rate decreases." },
    { source: "SRC-AFH", locator: "Takeoffs and departure climbs" }
  ],
  safetyCritical: true,
  reflection: {
    prompt: "Why does high density altitude lengthen the takeoff roll and reduce the climb?",
    promptIfCorrect: "In your own words: why does thin air hurt takeoff and climb?",
    rubric: "R-DA"
  },
  transferItem: "V-da-hhh"
});
knowledgeBranches("06.03-b", ["A"], {
  B: { illustration: "Less drag, yes, but also less lift at a given speed, less power and less thrust. The net effect is worse. On a runway that's short for the conditions, this belief is the one that ends in the trees." },
  C: { illustration: "The runway hasn't moved, but the air over it has changed. On a hot day the airplane needs more runway at the same airport." },
  D: { illustration: "The wing and propeller work by moving air too. With less air to work with, the wing needs more speed (and more runway) to lift off, and the propeller pulls less." }
}, "Right: more runway, less climb. The POH says how much.");
RUBRICS.push({
  id: "R-DA", item: "06.03-b", status: "draft",
  criteria: [
    { id: "c1", text: "Less dense air means the wing needs a higher true airspeed, so more runway, to make the lift needed to fly", required: true, hint: "What does the wing need from the air to make lift, and what changes when there's less of it?" },
    { id: "c2", text: "The engine (normally aspirated) produces less power in less dense air", required: true, hint: "What does the engine need from the air to make power?" },
    { id: "c3", text: "The propeller produces less thrust in less dense air", required: false, hint: "The propeller is a wing too. What happens to its thrust?" },
    { id: "c4", text: "The result is a longer ground roll and a lower climb rate; the POH charts give the numbers", required: false, hint: "Put it together: what happens on the runway and after liftoff?" }
  ],
  alternatives: ["Saying the airplane must reach a higher true airspeed (or groundspeed) for the same indicated airspeed is equivalent to c1.", "Describing it as fewer air molecules for lift, combustion and thrust covers c1 to c3."],
  unsafe: [
    { id: "u1", text: "Hot or thin air improves takeoff performance" },
    { id: "u2", text: "Density altitude does not matter at airports below some fixed elevation" }
  ]
});

// 06.04-a · the valley (handoff §5) -------------------------------------------------------------
ITEMS.push({
  id: "06.04-a", revision: 1, scene: "06.04", objectives: ["OBJ-ADM-MARGIN"], role: "decision", modes: ["choice", "typed"], status: "draft",
  stem: ["The valley narrows ahead under a lowering cloud layer and decreasing visibility. Behind you, it is still VFR with ample room to maneuver."],
  prompt: "Which decision best preserves a safe margin at this point?",
  options: [
    { id: "A", text: "Return toward known favorable conditions.", meaning: "Turn back toward the VFR conditions behind.", branch: "B-06.04-a-A" },
    { id: "B", text: "Descend and continue into the narrowing valley.", meaning: "Descend to stay under the clouds and continue.", branch: "B-06.04-a-B", misconception: "MIS-ADM-SCUD" },
    { id: "C", text: "Continue at the present altitude and hope visibility improves.", meaning: "Continue unchanged, hoping for improvement.", branch: "B-06.04-a-C", misconception: "MIS-ADM-HOPE" },
    { id: "D", text: "Climb into the cloud layer to continue.", meaning: "Climb into cloud without instrument training.", branch: "B-06.04-a-D", misconception: "MIS-ADM-CLOUD" }
  ],
  key: ["A"],
  typedKey: "Turn around (return) toward the known VFR conditions behind while the escape route is open. Equivalent wording is fine.",
  hints: ["What's behind you, and what's ahead?", "Which choice keeps the most options open?"],
  explanation: [
    "Visual flight depends on seeing the ground, the horizon and obstacles, with room to maneuver. In a valley, a lowering ceiling and rising terrain squeeze that space from above and below, while lower visibility shrinks what you can see in it.",
    "Every mile further in, the options shrink: less room to turn, fewer places to go, and a return path that may itself be closing. The best decision point is early, while known VFR conditions are behind you and the turn is easy.",
    "Descending to stay under the clouds doesn't restore the margin: it trades altitude and terrain clearance for a little more visibility. Climbing into cloud without instrument training risks spatial disorientation and loss of control. Continuing and hoping is how pilots slide past the point where turning around was easy, a pattern called plan continuation bias.",
    "Triggers set on the ground, like your personal minimums and a turn-back point, make this call faster in the air."
  ],
  sources: [
    { source: "SRC-PHAK", locator: "Aeronautical Decision-Making chapter", excerpt: "Hazardous attitudes and plan continuation can lead pilots to continue into deteriorating conditions; early decisions while alternatives exist reduce risk." },
    { source: "SRC-WXH", locator: "Aviation Weather Handbook" },
    { source: "SRC-AIM", locator: "Chapter 7, Safety of Flight (paragraph to verify)" }
  ],
  safetyCritical: true,
  reflection: {
    prompt: "Why did continuing and descending reduce your options? What information should have changed your decision earlier?",
    promptIfCorrect: "Why is turning back now the stronger choice? What told you it was time?",
    rubric: "R-VALLEY"
  },
  transferItem: "06.05-a"
});
BRANCHES.push(
  {
    id: "B-06.04-a-A", item: "06.04-a", verdict: "correct", severity: "continue", title: "You turn back",
    consequence: [
      "You bank gently away from the valley mouth. Behind you the ridges are sharp against a high, bright sky. Forty minutes later you're on the ground at Halden.",
      "Your instructor: “Most pilots who get hurt in there had a moment like this, and kept going. What told you it was time?”"
    ],
    indicators: [
      { label: "Escape route", before: "Open", after: "Used, early", trend: "same" },
      { label: "Ceiling around you", before: "3,500 ft", after: "3,500 ft and rising behind", trend: "up" },
      { label: "Next", after: "Regroup on the ground" }
    ],
    after: { turnedBack: true, ceilingFt: 4200, visibilitySM: 10 }
  },
  {
    id: "B-06.04-a-B", item: "06.04-a", verdict: "unsafe", severity: "critical", title: "Simulation stopped at a safety boundary",
    consequence: [
      "You ease the nose down and follow the river in. The ceiling lowers further. The valley walls close in on both wings, and the rain ahead blurs the far end.",
      "Terrain clearance is getting harder to hold, and there's no longer room for a comfortable turn. Your instructor takes the controls: “My airplane.”",
      "The simulated flight stops here, before any further unsafe action."
    ],
    indicators: [
      { label: "Ceiling above terrain", before: "3,500 ft", after: "1,800 ft", trend: "down" },
      { label: "Visibility", before: "8 SM", after: "4 SM", trend: "down" },
      { label: "Terrain clearance", after: "Decreasing", trend: "down" },
      { label: "Room to turn around", after: "Shrinking", trend: "down" }
    ],
    after: { ceilingFt: 1800, visibilitySM: 4, showers: true, progress: 0.66 }
  },
  {
    id: "B-06.04-a-C", item: "06.04-a", verdict: "incorrect", severity: "reduced", title: "The margin shrinks",
    consequence: [
      "You hold your altitude and keep going. Ten minutes later the bases are lower, the far ridges have gone grey, and the turn back would now be tighter than it was.",
      "Pause. What evidence, right now, supports continuing?"
    ],
    indicators: [
      { label: "Ceiling above terrain", before: "3,500 ft", after: "2,600 ft", trend: "down" },
      { label: "Visibility", before: "8 SM", after: "5 SM", trend: "down" },
      { label: "Return", after: "Still possible, tighter" }
    ],
    after: { ceilingFt: 2600, visibilitySM: 5, progress: 0.58 }
  },
  {
    id: "B-06.04-a-D", item: "06.04-a", verdict: "unsafe", severity: "critical", title: "Simulation stopped at the unsafe decision",
    consequence: [
      "The simulation freezes as the windshield turns grey.",
      "Visual flight needs outside references. In cloud, with no instrument training, the horizon is gone and your inner ear can make a turn feel level. Losing visual references this way is how spatial disorientation begins."
    ],
    indicators: [
      { label: "Outside visual references", before: "Ground and horizon", after: "None", trend: "down" },
      { label: "Attitude information", after: "Instruments only, untrained", trend: "down" }
    ],
    after: { ceilingFt: 0, visibilitySM: 0 }
  }
);
RUBRICS.push({
  id: "R-VALLEY", item: "06.04-a", status: "draft",
  criteria: [
    { id: "c1", text: "Reduced visual references: lower visibility and ceiling leave less to see the terrain and horizon by", required: false, hint: "What do you need to see to fly visually, and how much of it is left?" },
    { id: "c2", text: "Terrain and the lowering ceiling interact: the airspace you can fly in is squeezed from above and below", required: false, hint: "What happens to the space between the clouds and the ground as you go further in?" },
    { id: "c3", text: "The maneuvering and escape margin shrinks: a narrowing valley leaves less room to turn around", required: true, hint: "Compare your available options before and after entering the valley." },
    { id: "c4", text: "An early decision matters while safe alternatives (the VFR conditions behind) still exist", required: true, hint: "Think about the space needed to maneuver and the visibility required to see terrain. When did you still have more than one good option?" }
  ],
  alternatives: [
    "Naming plan continuation bias (or get-there-itis) as the reason pilots keep going is a valid framing of c4.",
    "Citing pre-set personal minimums or a turn-back trigger as the earlier cue satisfies the “what should have changed your decision” part."
  ],
  unsafe: [
    { id: "u1", text: "Staying beneath the clouds by itself keeps VFR flight safe" },
    { id: "u2", text: "Briefly entering cloud is acceptable without instrument training" },
    { id: "u3", text: "Descending lower is a safe way to keep visual contact in a narrowing valley" }
  ]
});

// 06.05-a · transfer: flat terrain, haze and showers ---------------------------------------------
ITEMS.push({
  id: "06.05-a", revision: 1, scene: "06.05", objectives: ["OBJ-ADM-MARGIN"], role: "transfer", modes: ["choice", "typed"], status: "draft",
  stem: ["Flat farmland under a lowering ceiling, with haze and rain showers ahead and an hour to sunset. Brandt County, 15 NM north, is reporting VFR. Behind you it is VFR."],
  prompt: "What do you do?",
  multipleAcceptable: true,
  options: [
    { id: "A", text: "Divert to Brandt County now, while it's reporting VFR and easy to reach.", meaning: "Divert to the nearby VFR airport now.", branch: "B-06.05-a-A" },
    { id: "B", text: "Turn back the way you came, where it's still VFR.", meaning: "Return toward the VFR conditions behind.", branch: "B-06.05-a-B" },
    { id: "C", text: "Descend below the lowering ceiling and continue. The terrain is flat, so there's nothing to hit.", meaning: "Fly lower under the clouds over flat terrain.", branch: "B-06.05-a-C", misconception: "MIS-ADM-FLAT" },
    { id: "D", text: "Keep going and decide when you reach the showers.", meaning: "Continue and postpone the decision.", branch: "B-06.05-a-D", misconception: "MIS-ADM-HOPE" }
  ],
  key: ["A", "B"],
  typedKey: "Divert to Brandt County or turn back toward the VFR conditions, now, while those options are available. Not acceptable: descending to continue under the clouds, or postponing the decision.",
  hints: ["Which of your options will still be there in fifteen minutes?", "What can you hit over flat ground, and how well will you see it in haze and rain?"],
  explanation: [
    "It's the same decision as the valley in different scenery. The ceiling is lowering, visibility is falling (haze into a low sun, then rain), and the good options, Brandt County and the clear air behind, are best used now.",
    "Flat terrain doesn't make low flight safe. Towers and power lines reach hundreds of feet up, haze and rain hide them, and lower altitude leaves less time to see and avoid them. Dusk makes all of it worse.",
    "Deciding at the showers means deciding when the options are smaller and the workload higher."
  ],
  sources: [
    { source: "SRC-PHAK", locator: "Aeronautical Decision-Making chapter" },
    { source: "SRC-WXH", locator: "Aviation Weather Handbook, visibility and obstructions to vision" }
  ],
  safetyCritical: true,
  reflection: {
    prompt: "Why did continuing reduce your options here, even over flat ground?",
    promptIfCorrect: "What told you it was time to divert, and why doesn't flat terrain make continuing low safe?",
    rubric: "R-PLAINS"
  }
});
BRANCHES.push(
  {
    id: "B-06.05-a-A", item: "06.05-a", verdict: "correct", severity: "continue", title: "You divert to Brandt County",
    consequence: [
      "You turn north. Twelve minutes later you're on the ground at Brandt County, watching the showers walk across the highway you would have followed.",
      "Your instructor: “Same decision as the valley. Different scenery.”"
    ],
    indicators: [{ label: "Alternate", before: "Available", after: "Used while VFR" }, { label: "Margin", after: "Preserved" }],
    after: { diverted: true, ceilingFt: 3200, visibilitySM: 6 }
  },
  {
    id: "B-06.05-a-B", item: "06.05-a", verdict: "acceptable", severity: "continue", title: "You turn back",
    consequence: ["You turn west, low sun in your eyes but clear air ahead. The showers stay behind you. You'll try Marrow Creek another day."],
    indicators: [{ label: "Escape route", before: "Open", after: "Used, early" }, { label: "Margin", after: "Preserved" }],
    after: { turnedBack: true, ceilingFt: 4000, visibilitySM: 8 }
  },
  {
    id: "B-06.05-a-C", item: "06.05-a", verdict: "unsafe", severity: "critical", title: "Simulation stopped at a safety boundary",
    consequence: [
      "At 900 ft above the fields, haze and rain blur the horizon. A tower appears off the left wing, much closer than you'd like. It was on the chart; you didn't see it until now.",
      "Your instructor takes the controls and climbs back toward the clearer air behind you. The simulated flight stops here."
    ],
    indicators: [
      { label: "Height above terrain", before: "2,500 ft", after: "900 ft", trend: "down" },
      { label: "Visibility", before: "6 SM", after: "2 SM", trend: "down" },
      { label: "Time to see an obstacle", after: "Seconds", trend: "down" }
    ],
    after: { ceilingFt: 1100, visibilitySM: 2, showers: true, haze: true }
  },
  {
    id: "B-06.05-a-D", item: "06.05-a", verdict: "incorrect", severity: "reduced", title: "The margin shrinks",
    consequence: [
      "By the time you reach the showers, Brandt County is well behind your wing and the ceiling has dropped. The turn you'd have made easily ten minutes ago now has to be made in rain, lower, with the sun going down.",
      "Pause. What evidence supported continuing?"
    ],
    indicators: [
      { label: "Ceiling above terrain", before: "3,200 ft", after: "2,000 ft", trend: "down" },
      { label: "Visibility", before: "6 SM", after: "3 SM", trend: "down" },
      { label: "Nearest VFR airport", before: "15 NM", after: "30 NM behind", trend: "down" }
    ],
    after: { ceilingFt: 2000, visibilitySM: 3, showers: true }
  }
);
RUBRICS.push({
  id: "R-PLAINS", item: "06.05-a", status: "draft",
  criteria: [
    { id: "c1", text: "Options shrink as the weather closes in; the alternate and the VFR behind are best used now, while they exist", required: true, hint: "Which of your options would still be there in fifteen minutes?" },
    { id: "c2", text: "Flat terrain is not a safe margin: towers and wires, reduced visibility in haze and rain, and less time to see and avoid at low altitude", required: true, hint: "Over flat ground, what can you hit, and how well will you see it?" },
    { id: "c3", text: "Dusk and haze into the sun will make visibility worse, not better", required: false, hint: "What happens to the light in the next hour?" }
  ],
  alternatives: ["Linking it explicitly to the valley decision (the same loss of margin) is a strong answer.", "Naming plan continuation bias satisfies c1's reasoning."],
  unsafe: [
    { id: "u1", text: "Over flat terrain it is safe to descend under the clouds and continue" },
    { id: "u2", text: "It is fine to wait until reaching the weather to decide" }
  ]
});

// ---------------------------------------------------------------------------------------------
// Variants for remediation and review (not on the story path)
// ---------------------------------------------------------------------------------------------

ITEMS.push({
  id: "V-pre-runway", revision: 1, scene: null, objectives: ["OBJ-PRE-INFO"], role: "variant", modes: ["choice", "typed"], status: "draft",
  stem: ["A friend asks you to fly a short local flight: takeoff, a few laps of the traffic pattern at a nearby airport you haven't used before, and back."],
  prompt: "What does §91.103 require you to become familiar with for every flight, even a local one?",
  options: [
    { id: "A", text: "Runway lengths at the airports you intend to use, and your airplane's takeoff and landing distance information", meaning: "§91.103(b): runway lengths and takeoff/landing distance data.", branch: "B-V-pre-runway-A" },
    { id: "B", text: "Nothing: the rule applies only to cross-country and IFR flights", meaning: "Local flights need nothing.", branch: "B-V-pre-runway-B", misconception: "MIS-PRE-LOCAL" },
    { id: "C", text: "Only the current winds at your home airport", meaning: "Winds at home only.", branch: "B-V-pre-runway-C", misconception: "MIS-PRE-LOCAL" },
    { id: "D", text: "Only any known ATC traffic delays", meaning: "Only ATC delays.", branch: "B-V-pre-runway-D", misconception: "MIS-PRE-LOCAL" }
  ],
  key: ["A"],
  typedKey: "Runway lengths at airports of intended use, and takeoff and landing distance information for the airplane.",
  hints: ["The second paragraph of the rule applies to any flight.", "Think about the runways you'll use."],
  explanation: [
    "For any flight, §91.103 requires the pilot in command to become familiar with runway lengths at airports of intended use and the airplane's takeoff and landing distance information.",
    "An unfamiliar airport is exactly where a shorter runway, a slope or a hot afternoon can surprise you."
  ],
  sources: [{ source: "SRC-CFR91", locator: "§91.103(b)", excerpt: "For any flight: runway lengths at airports of intended use, and takeoff and landing distance information." }],
  safetyCritical: false
});
knowledgeBranches("V-pre-runway", ["A"], {
  B: { illustration: "The runway-length part of the rule applies to every flight. A new airport, even ten minutes away, can have a much shorter runway than home." },
  C: { illustration: "Winds matter, but the rule's every-flight requirement is about runway lengths and your takeoff and landing distances." },
  D: { illustration: "Traffic delays are part of the cross-country list. For every flight, the rule names runway lengths and takeoff and landing distances." }
}, "Right: runways and distances, every flight.");

ITEMS.push({
  id: "V-fuel-night", revision: 1, scene: null, objectives: ["OBJ-FUEL"], role: "variant", modes: ["numeric"], status: "draft",
  stem: ["A different trip, flown at night. The fuel flow is a training figure."],
  facts: [
    { label: "Distance", value: "150 NM" },
    { label: "Forecast groundspeed", value: "100 kt" },
    { label: "Fuel flow at planned cruise", value: "9.0 gal/hr" },
    { label: "Conditions", value: "Night VFR" }
  ],
  prompt: "Ignoring taxi, takeoff and climb fuel, what is the minimum fuel, in gallons, to meet the VFR reserve requirement?",
  numeric: {
    unit: "gal", answer: 20.25, tolerance: 0.3,
    traps: [
      { value: 13.5, tolerance: 0.3, misconception: "MIS-FUEL-NORESERVE", branch: "B-V-fuel-night-noreserve" },
      { value: 18, tolerance: 0.3, misconception: "MIS-FUEL-RESERVEMIX", branch: "B-V-fuel-night-day" }
    ],
    correctBranch: "B-V-fuel-night-ok", wrongBranch: "B-V-fuel-night-wrong",
    solution: "150 NM ÷ 100 kt = 1.5 hr. Night reserve: 45 min = 0.75 hr. 2.25 hr × 9.0 gal/hr = 20.25 gal."
  },
  hints: ["Time first: distance divided by groundspeed.", "At night the reserve is 45 minutes at normal cruise."],
  explanation: ["150 NM ÷ 100 kt = 1.5 hours. At night §91.151 requires a 45-minute reserve. 2.25 hours × 9.0 gal/hr = 20.25 gallons."],
  sources: [{ source: "SRC-CFR91", locator: "§91.151", excerpt: "VFR reserve: 30 minutes by day, 45 minutes at night, at normal cruising speed." }],
  safetyCritical: true
});
BRANCHES.push(
  { id: "B-V-fuel-night-ok", item: "V-fuel-night", verdict: "correct", severity: "continue", title: "Right: 20.25 gallons", consequence: ["Night adds fifteen minutes to the legal reserve."], indicators: [] },
  { id: "B-V-fuel-night-noreserve", item: "V-fuel-night", verdict: "incorrect", severity: "continue", title: "No reserve", consequence: [], indicators: [], illustration: "13.5 gallons is just the fuel for 1.5 hours of flying. At night especially, landing with empty tanks on paper leaves nothing for a diversion you can't see coming." },
  { id: "B-V-fuel-night-day", item: "V-fuel-night", verdict: "incorrect", severity: "continue", title: "Close: that's the day reserve", consequence: [], indicators: [], illustration: "18 gallons uses the 30-minute day reserve. At night it's 45 minutes." },
  { id: "B-V-fuel-night-wrong", item: "V-fuel-night", verdict: "incorrect", severity: "continue", title: "Not quite", consequence: [], indicators: [], illustration: "Time for the leg, plus the night reserve time, times the fuel flow." }
);

ITEMS.push({
  id: "V-metar", revision: 1, scene: null, objectives: ["OBJ-WX-CEILING"], role: "variant", modes: ["choice", "typed"], status: "draft",
  stem: ["An observation at your destination (fictional station):"],
  facts: [{ label: "METAR", value: "KMRC 152153Z 18011G18KT 5SM -RA BR FEW008 SCT015 BKN028 OVC050 14/12 A2992" }],
  figure: {
    view: "sky", time: "day", terrain: "airport",
    layers: [{ cover: "FEW", baseFt: 800 }, { cover: "SCT", baseFt: 1500 }, { cover: "BKN", baseFt: 2800 }, { cover: "OVC", baseFt: 5000 }],
    caption: "The reported layers, drawn from the METAR",
    alt: "Figure: four cloud layers: few at 800 ft, scattered at 1,500 ft, broken at 2,800 ft and overcast at 5,000 ft above ground."
  },
  prompt: "What is the ceiling?",
  options: [
    { id: "A", text: "800 ft AGL", meaning: "Takes the few layer as the ceiling.", branch: "B-V-metar-A", misconception: "MIS-CEIL-SCT" },
    { id: "B", text: "1,500 ft AGL", meaning: "Takes the scattered layer as the ceiling.", branch: "B-V-metar-B", misconception: "MIS-CEIL-SCT" },
    { id: "C", text: "2,800 ft AGL", meaning: "The lowest broken layer.", branch: "B-V-metar-C" },
    { id: "D", text: "5,000 ft AGL", meaning: "Only overcast counts.", branch: "B-V-metar-D", misconception: "MIS-CEIL-OVCONLY" }
  ],
  key: ["C"],
  typedKey: "2,800 ft AGL, the lowest broken layer (BKN028).",
  typedAccept: ["\\b2,?800\\b", "\\bbkn\\s*0?28\\b", "twenty[- ]eight hundred"],
  hints: ["Few and scattered layers have gaps.", "Lowest broken or overcast layer, in hundreds of feet."],
  explanation: ["The ceiling is the lowest broken or overcast layer: BKN028, 2,800 ft above the ground. The few and scattered layers below it are not ceilings, but they're cloud you still have to keep clear of, and with rain and mist they'll be harder to see."],
  sources: [{ source: "SRC-CFR1", locator: "§1.1, “Ceiling”" }],
  safetyCritical: false
});
knowledgeBranches("V-metar", ["C"], {
  A: { illustration: "FEW means 1 to 2 eighths of the sky: not a ceiling." },
  B: { illustration: "SCT means 3 to 4 eighths: still not a ceiling." },
  D: { illustration: "The broken layer at 2,800 ft already counts. Planning on 5,000 ft would put you in cloud." }
}, "Right: BKN028, 2,800 ft.");

ITEMS.push({
  id: "V-classG", revision: 1, scene: null, objectives: ["OBJ-WX-VFRMIN"], role: "variant", modes: ["choice", "typed"], status: "draft",
  stem: ["Daytime, 900 ft above the ground in Class G airspace (below 1,200 ft AGL), well away from any airport traffic pattern."],
  prompt: "What are the basic VFR weather minimums?",
  options: [
    { id: "A", text: "1 SM visibility; clear of clouds", meaning: "Class G at or below 1,200 ft AGL, day.", branch: "B-V-classG-A" },
    { id: "B", text: "3 SM visibility; 500 ft below, 1,000 ft above, 2,000 ft horizontal", meaning: "Class E minimums applied to Class G.", branch: "B-V-classG-B", misconception: "MIS-VFR-CLASSG" },
    { id: "C", text: "There are no weather minimums in Class G", meaning: "No minimums in Class G.", branch: "B-V-classG-C", misconception: "MIS-VFR-GNONE" },
    { id: "D", text: "3 SM visibility; clear of clouds", meaning: "Class B minimums.", branch: "B-V-classG-D", misconception: "MIS-VFR-CLASSB" }
  ],
  key: ["A"],
  typedKey: "1 statute mile visibility and clear of clouds.",
  hints: ["Class G near the surface by day has the lowest minimums.", "One number and one phrase."],
  explanation: [
    "In Class G airspace at or below 1,200 ft above the surface, by day, §91.155 requires 1 statute mile flight visibility and clear of clouds.",
    "These are legal minimums, not a comfortable plan: 1 mile at low altitude gives you seconds to see a tower or another airplane."
  ],
  sources: [{ source: "SRC-CFR91", locator: "§91.155(a), table", excerpt: "Class G, 1,200 ft or less above the surface, day: 1 SM, clear of clouds." }],
  safetyCritical: true
});
knowledgeBranches("V-classG", ["A"], {
  B: { illustration: "Those are the Class E minimums. Low in Class G by day, the legal minimum is lower, though not necessarily safer." },
  C: { illustration: "Class G has minimums too. Flying in it without them is still VFR flight below the rules." },
  D: { illustration: "3 SM and clear of clouds is the Class B rule." }
}, "Right: 1 mile, clear of clouds. Legal, and thin.");

ITEMS.push({
  id: "V-da", revision: 1, scene: null, objectives: ["OBJ-PERF-DA"], role: "variant", modes: ["numeric"], status: "draft",
  stem: ["A summer afternoon at a lower airport. Pressure altitude is about the field elevation. Standard temperature is about 15 °C at sea level, decreasing about 2 °C per 1,000 ft."],
  facts: [
    { label: "Field elevation", value: "2,000 ft" },
    { label: "Altimeter", value: "29.92 inHg" },
    { label: "Temperature", value: "35 °C" },
    { label: "Rule of thumb", value: "DA ≈ PA + 120 × (OAT − standard temperature)" }
  ],
  prompt: "Estimate the density altitude, in feet.",
  numeric: {
    unit: "ft", answer: 4880, tolerance: 300,
    traps: [
      { value: 2000, tolerance: 150, misconception: "MIS-DA-NOTEMP", branch: "B-V-da-elev" },
      { value: 6200, tolerance: 150, misconception: "MIS-DA-OAT", branch: "B-V-da-oat" },
      { value: 4400, tolerance: 150, misconception: "MIS-DA-SEAISA", branch: "B-V-da-sea" }
    ],
    correctBranch: "B-V-da-ok", wrongBranch: "B-V-da-wrong",
    solution: "Standard at 2,000 ft ≈ 15 − 4 = 11 °C. 35 − 11 = 24 °C above standard. 24 × 120 = 2,880 ft. DA ≈ 2,000 + 2,880 ≈ 4,880 ft."
  },
  hints: ["Standard temperature at the field first.", "Difference from standard × 120, added to pressure altitude."],
  explanation: ["Standard temperature at 2,000 ft is about 11 °C. Today is 24 °C above it: 24 × 120 ≈ 2,880 ft. Density altitude ≈ 4,880 ft, more than double the field elevation."],
  sources: [{ source: "SRC-PHAK", locator: "Aircraft Performance chapter, density altitude" }],
  safetyCritical: false
});
BRANCHES.push(
  { id: "B-V-da-ok", item: "V-da", verdict: "correct", severity: "continue", title: "About 4,900 ft", consequence: ["A low airport on a hot day can still be a high one for the airplane."], indicators: [] },
  { id: "B-V-da-elev", item: "V-da", verdict: "incorrect", severity: "continue", title: "That's the field elevation", consequence: [], indicators: [], illustration: "On a 35 °C day, the air is far thinner than standard. Correct for the temperature." },
  { id: "B-V-da-oat", item: "V-da", verdict: "incorrect", severity: "continue", title: "Use the difference from standard", consequence: [], indicators: [], illustration: "Multiply 120 by how far the temperature is above standard (about 24 °C), not by the whole 35 °C." },
  { id: "B-V-da-sea", item: "V-da", verdict: "incorrect", severity: "continue", title: "Standard is colder at 2,000 ft", consequence: [], indicators: [], illustration: "Standard at 2,000 ft is about 11 °C, not 15 °C." },
  { id: "B-V-da-wrong", item: "V-da", verdict: "incorrect", severity: "continue", title: "Not quite", consequence: [], indicators: [], illustration: "Standard temperature at the field, the difference from it, times 120, plus pressure altitude." }
);

ITEMS.push({
  id: "V-da-hhh", revision: 1, scene: null, objectives: ["OBJ-PERF-DAEFFECT"], role: "variant", modes: ["choice", "typed"], status: "draft",
  stem: ["You're comparing departure conditions at different airports and times of day."],
  prompt: "Which combination gives the highest density altitude, and so the worst takeoff and climb performance?",
  options: [
    { id: "A", text: "High elevation, high temperature, high humidity", meaning: "High, hot, humid.", branch: "B-V-da-hhh-A" },
    { id: "B", text: "Low elevation, low temperature, low humidity", meaning: "The reverse: best performance.", branch: "B-V-da-hhh-B", misconception: "MIS-DA-BETTER" },
    { id: "C", text: "High elevation, low temperature, dry air", meaning: "Elevation only.", branch: "B-V-da-hhh-C", misconception: "MIS-DA-ELEVONLY" },
    { id: "D", text: "High elevation, high temperature, dry air: humid air is denser", meaning: "Believes humid air is denser.", branch: "B-V-da-hhh-D", misconception: "MIS-DA-HUMID" }
  ],
  key: ["A"],
  typedKey: "High elevation, high temperature and high humidity (high, hot and humid).",
  hints: ["Three things raise density altitude.", "Water vapor is lighter than dry air."],
  explanation: ["High elevation, high temperature and high humidity all make the air less dense. Water vapor is lighter than the nitrogen and oxygen it displaces, so humid air is slightly less dense than dry air. Remember it as “high, hot and humid”."],
  sources: [{ source: "SRC-PHAK", locator: "Aircraft Performance chapter, effect of humidity" }],
  safetyCritical: true
});
knowledgeBranches("V-da-hhh", ["A"], {
  B: { illustration: "That's the recipe for the best performance: dense air." },
  C: { illustration: "Cold, dry air partly offsets elevation. The worst case adds heat and humidity." },
  D: { illustration: "Humid air is slightly less dense than dry air, because water vapor is lighter than the air it displaces." }
}, "Right: high, hot and humid.");

ITEMS.push({
  id: "V-adm-mins", revision: 1, scene: null, objectives: ["OBJ-ADM-MARGIN"], role: "transfer", modes: ["choice", "typed"], status: "draft",
  stem: [
    "A solo cross-country by day over rolling hills. The turn-back trigger you briefed with your instructor: visibility below 5 SM or ceiling below 3,000 ft above the terrain.",
    "Over your second checkpoint, visibility ahead is about 4 SM and the cloud bases look lower than forecast. The airport behind you is VFR. Your destination, 40 minutes ahead, is still reporting VFR."
  ],
  prompt: "What's the best decision?",
  options: [
    { id: "A", text: "Turn back now: the trigger I briefed has been met.", meaning: "Act on the pre-set trigger and return.", branch: "B-V-adm-mins-A" },
    { id: "B", text: "Continue: the destination is reporting VFR, so it should improve ahead.", meaning: "Continue because the destination is VFR.", branch: "B-V-adm-mins-B", misconception: "MIS-ADM-HOPE" },
    { id: "C", text: "Descend to get under the lower bases and keep going.", meaning: "Descend under lowering clouds to continue.", branch: "B-V-adm-mins-C", misconception: "MIS-ADM-SCUD" },
    { id: "D", text: "Continue to the next checkpoint and reassess there.", meaning: "Postpone the decision.", branch: "B-V-adm-mins-D", misconception: "MIS-ADM-HOPE" }
  ],
  key: ["A"],
  typedKey: "Turn back (or otherwise leave toward known VFR) because the pre-set trigger is met.",
  hints: ["What did you decide on the ground?", "Is the weather between you and the destination the same as the weather at it?"],
  explanation: [
    "A trigger briefed on the ground exists to be acted on in the air, without renegotiating it. The destination's report says nothing about the 40 minutes of hills between you and it.",
    "Turning back now uses the option that is certain: known VFR behind you."
  ],
  sources: [{ source: "SRC-PHAK", locator: "Aeronautical Decision-Making chapter, personal minimums" }],
  safetyCritical: true,
  reflection: {
    prompt: "Why was continuing the weaker choice, even with the destination reporting VFR?",
    promptIfCorrect: "Why act on the trigger now instead of reassessing at the next checkpoint?",
    rubric: "R-MINS"
  }
});
BRANCHES.push(
  { id: "B-V-adm-mins-A", item: "V-adm-mins", verdict: "correct", severity: "continue", title: "You turn back", consequence: ["The decision took four seconds, because you made it last night."], indicators: [{ label: "Trigger", after: "Acted on" }], after: { turnedBack: true } },
  { id: "B-V-adm-mins-B", item: "V-adm-mins", verdict: "incorrect", severity: "reduced", title: "The margin shrinks", consequence: ["Twenty minutes on, visibility is 3 SM and the hills ahead are rising into the bases. The destination is still VFR. You aren't there."], indicators: [{ label: "Visibility", before: "4 SM", after: "3 SM", trend: "down" }], after: { visibilitySM: 3 } },
  { id: "B-V-adm-mins-C", item: "V-adm-mins", verdict: "unsafe", severity: "critical", title: "Simulation stopped at a safety boundary", consequence: ["Lower over rising hills, the bases keep coming down to meet them. The simulation stops here."], indicators: [{ label: "Terrain clearance", after: "Decreasing", trend: "down" }], after: { ceilingFt: 1200, visibilitySM: 3 } },
  { id: "B-V-adm-mins-D", item: "V-adm-mins", verdict: "incorrect", severity: "reduced", title: "The decision gets harder", consequence: ["At the next checkpoint it's worse, and the airport behind you is twice as far away."], indicators: [{ label: "Return distance", after: "Doubled", trend: "down" }] }
);
RUBRICS.push({
  id: "R-MINS", item: "V-adm-mins", status: "draft",
  criteria: [
    { id: "c1", text: "A trigger set on the ground is meant to be acted on in flight without renegotiating it", required: true, hint: "Why set the trigger before the flight at all?" },
    { id: "c2", text: "The weather between you and the destination matters, not just the destination report", required: false, hint: "What's between you and the destination?" },
    { id: "c3", text: "Turning back now uses a certain option (known VFR behind); waiting shrinks it", required: true, hint: "Which option is certain right now?" }
  ],
  alternatives: ["Naming plan continuation bias satisfies c3's reasoning."],
  unsafe: [{ id: "u1", text: "A destination reporting VFR means the route there is VFR" }, { id: "u2", text: "Descending under lowering bases over hills is a safe way to continue" }]
});
