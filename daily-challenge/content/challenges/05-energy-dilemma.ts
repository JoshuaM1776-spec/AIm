import type { ChallengeSeed } from "../types.ts";

export const energyDilemma: ChallengeSeed = {
  number: 5,
  slug: "the-energy-dilemma",
  title: "The Energy Dilemma",
  summary:
    "The island's coal power station closes in six years. On the coldest, stillest evening of last winter, it was the only thing keeping the lights on.",
  subjects: ["Physics", "Economics", "Environmental Science"],
  challenge_type: "design",
  research_minutes: 35,
  scenario_kind: "contemporary",
  scenario_note:
    "An invented island in the present day. Its people, figures and proposals are invented; the technologies, costs and trade-offs are real.",
  role: {
    title: "Head of the Energy Authority",
    body:
      "You run the island's energy authority. Its 400,000 people will live with your recommendation: their bills, their air and their winter evenings.",
  },
  situation:
    "The coal station supplies most of the island's electricity and must close in six years: it is old, costly to repair, and the island has promised to cut its emissions. Demand peaks on cold, still winter evenings, and it is rising as homes switch to heat pumps and electric cars. Three proposals are on your desk. So is the record of last winter's worst week.",
  final_task:
    "Design what replaces the power station by the time it closes. Show how your plan keeps the lights on through a week like last winter's worst, what it costs and who pays, and what it does to emissions.",
  expectations: {
    easy: "Recommend a plan and show the First Minister how it would get through a week like last winter's.",
    moderate: "Compare at least two of the proposals on reliability, cost and emissions, and explain why your plan's weakness is worth accepting.",
    hard: "Design a mix, test it against last winter's data, handle what you can't know (prices, demand, delays), and deal with jobs, bills and the strongest objection.",
  },
  evidence: [
    {
      kind: "table",
      title: "Last winter's worst week",
      source: "Energy Authority operations log",
      body: "The island's existing wind farm has a capacity of 60 MW. Peak demand is the highest hourly demand that day.",
      table: {
        columns: ["Day", "Wind output (% of capacity)", "Peak demand (MW)", "Coal station output at peak (MW)"],
        rows: [
          ["Monday", "45%", "290", "263"],
          ["Tuesday", "12%", "302", "295"],
          ["Wednesday", "3%", "315", "313"],
          ["Thursday", "2%", "318", "317"],
          ["Friday", "4%", "309", "307"],
          ["Saturday", "21%", "287", "274"],
          ["Sunday", "52%", "271", "240"],
        ],
      },
      is_fictional: true,
    },
    {
      kind: "report",
      title: "The three proposals",
      source: "Submitted to the Energy Authority",
      body:
        "A. Offshore wind and batteries: 600 MW of offshore wind with 200 MW of batteries that can discharge for four hours. Five years to build. Cost: high, mostly up front. Almost no emissions.\n\nB. A cable to the mainland: a 300 MW subsea cable over 60 miles, plus modest new wind. Six to eight years. Cost: high. Emissions depend on the mainland's power.\n\nC. A gas power station: 300 MW, to run whenever needed. Three years. Cost: moderate to build, then fuel bought from abroad. Emissions roughly half of coal's.",
      is_fictional: true,
    },
    {
      kind: "letter",
      title: "A letter from the Islanders' Energy Group",
      source: "A residents' association",
      body:
        "Our bills are already a third higher than on the mainland, and many older people heat one room in winter. Whatever you build, it is our bills that will pay for it. And the station employs 240 people in a town with little other work.",
      is_fictional: true,
    },
  ],
  council: [
    {
      speaker: "The wind developer's engineer", is_true: false, subject: "Physics", basis: "knowledge",
      claim: "Over a year, a 600-megawatt wind farm produces on average about 600 megawatts.",
      explanation: "False. Wind farms produce well below their capacity on average, because the wind varies: US wind farms averaged roughly a third of capacity over 2014 to 2017. Offshore sites are windier, but still far below full output.",
      source: { title: "EIA, Electric Power Annual, Table 4.8.B: capacity factors", url: "https://www.eia.gov/electricity/annual/html/epa_04_08_b.html" },
    },
    {
      speaker: "The gas company's representative", is_true: true, subject: "Environmental Science", basis: "knowledge",
      claim: "For each unit of electricity, a gas power station releases less than half the carbon dioxide of a coal one.",
      explanation: "True, although it comes from someone with something to sell. In the US in 2019, coal generation emitted about 2,257 lb of CO2 per megawatt-hour and gas about 976 lb.",
      source: { title: "EIA, Today in Energy: CO2 per MWh from coal and gas", url: "https://www.eia.gov/todayinenergy/detail.php?id=48296" },
    },
    {
      speaker: "Your deputy", is_true: false, subject: "", basis: "case_file",
      claim: "All three proposals could be working within five years.",
      explanation: "False. The cable to the mainland is expected to take six to eight years: it could miss the station's closure.",
      source: null,
    },
    {
      speaker: "A Treasury official", is_true: true, subject: "Economics", basis: "knowledge",
      claim: "A wind farm's fuel costs nothing, so most of what it costs is paid before it produces anything.",
      explanation: "True. Most of a wind farm's cost is building it, then maintenance. A gas plant is cheaper to build but buys fuel for its whole life, which ties bills to the price of gas.",
      source: null,
    },
  ],
  gut_call: {
    question: "Before you investigate: what's your instinct?",
    options: [
      { id: "wind", label: "Wind and batteries" },
      { id: "cable", label: "A cable to the mainland" },
      { id: "gas", label: "A gas power station" },
      { id: "mix", label: "A mix" },
    ],
  },
  reply: {
    title: "Your recommendation to the First Minister",
    to: "The First Minister",
    prompt:
      "She has asked for a page she can defend in parliament. Lead with your plan, show how it gets through a week like last winter's worst, and be honest about cost, bills and emissions.",
  },
  reveal: {
    title: "What the week in the table was telling you",
    body:
      "Look again at Wednesday to Friday: three days with almost no wind, at the year's highest demand. Planners call stretches like this, cold and dark and still, the hardest test of a low-carbon grid.\n\nBatteries are superb at moving energy by hours. In the United States, grid batteries average about three hours of discharge, and four-hour systems are common. Proposal A's batteries could carry the island for about four hours at full output, not three days. A plan built only on wind and batteries needed something else for that week: firm generation, a connection to a bigger grid, or demand that can wait.\n\nCapacity is not output. American wind farms produced on average roughly a third of their capacity over 2014 to 2017, and utility-scale solar about a quarter, much less in a northern winter. That is why Proposal A asks for 600 MW of wind to replace a 300 MW coal station.\n\nAnd gas is not coal: in the US in 2019, gas-fired power emitted less than half the CO2 per unit of electricity that coal did. A gas plant that runs only in the stillest weeks can cut emissions far more than its fuel suggests.\n\nMany of the strongest answers combined things: wind for most of the year, a cable or a rarely used backup for the still weeks, help with bills, and a plan for the 240 jobs.",
    further_reading: [
      { title: "EIA: battery storage duration in the United States", url: "https://www.eia.gov/todayinenergy/detail.php?id=51798", note: "Typical battery durations." },
      { title: "EIA: CO2 per MWh from coal and natural gas", url: "https://www.eia.gov/todayinenergy/detail.php?id=48296", note: "Gas emits less than half as much." },
      { title: "EIA: utility-scale solar capacity factors", url: "https://www.eia.gov/todayinenergy/detail.php?id=39832", note: "Why capacity isn't output." },
    ],
  },
  cards: [
    { kind: "role", image: { key: "pylons", alt: "Electricity pylons and cables crossing open country." }, direction: "Pylons and cables crossing open country towards a small town at dusk." },
    { kind: "situation", image: { key: "power-station", alt: "An old power station with tall chimneys and cooling towers beside the sea." }, direction: "An old coal power station with chimneys and cooling towers beside the sea." },
    { kind: "evidence", image: null, direction: "No picture: the documents are the content." },
    { kind: "constraints", image: { key: "wind-coast", alt: "Wind turbines along a rocky coastline under a wide sky." }, direction: "Wind turbines on a rocky headland and offshore." },
    { kind: "investigation", image: null, direction: "No picture: the questions are the content." },
    { kind: "decision", image: { key: "wind-coast", alt: "Wind turbines along a rocky coastline under a wide sky." }, direction: "The turbines from the water, on a still evening." },
  ],
  constraints: [
    { label: "Six years", detail: "Whatever you choose must be working when the station closes.", icon: "hourglass" },
    { label: "Still winter evenings", detail: "The highest demand comes when it is cold, dark and often windless.", icon: "zap" },
    { label: "Bills already high", detail: "Islanders pay a third more than the mainland.", icon: "coins" },
    { label: "A promise on emissions", detail: "The island has committed to cutting them steeply.", icon: "leaf" },
  ],
  investigation: [
    {
      title: "Wind, Sun and Storage",
      questions: [
        { text: "How much electricity do wind and solar really produce compared with their capacity, and how does that change in winter?", priority: "essential" },
        { text: "What can batteries do, and for how long?", priority: "essential" },
      ],
    },
    {
      title: "Keeping the Lights On",
      questions: [
        { text: "What could carry the island through three still days at peak demand?", priority: "essential" },
      ],
    },
    {
      title: "Cost and Fairness",
      questions: [
        { text: "How do the proposals compare on building costs, running costs and fuel price risk, and who ends up paying?", priority: "essential" },
        { text: "What happens to the 240 people who work at the station?", priority: "exploratory" },
      ],
    },
    {
      title: "Emissions",
      questions: [
        { text: "How do the emissions of each proposal compare, and what does a backup that rarely runs actually emit?", priority: "exploratory" },
      ],
    },
  ],
  reference: {
    background: `Scenario facts (invented): peak demand about 271 to 318 MW during the worst week; the existing 60 MW wind farm produced 2 to 4% of capacity Wednesday to Friday; the coal station covered nearly all of the peak those days. Proposal A: 600 MW offshore wind plus 200 MW / 4-hour batteries (about 800 MWh, enough for about 4 hours at 200 MW), five years. Proposal B: 300 MW subsea cable plus modest wind, six to eight years (may miss the deadline). Proposal C: 300 MW gas, three years, roughly half coal's emissions per unit, fuel price exposure. Bills are a third above the mainland's; the station employs 240 people.

Verified background:
- US utility-scale solar averaged about 25% capacity factor and wind roughly 32 to 35% over 2014 to 2017 (EIA). Solar output is much lower at high latitudes and in winter; offshore sites are generally windier.
- US grid batteries averaged about 3 hours of discharge; 4-hour systems are common (EIA, NREL). Batteries shift energy by hours, not days.
- In the US in 2019, coal generation emitted about 2,257 lb CO2/MWh and natural gas about 976 lb/MWh (EIA): less than half.
- Recent large nuclear reactors averaged about 10 years of construction (2014 to 2023), and most ran late; first-of-a-kind small modular reactors have often overrun.
- Multi-day cold, still periods are a key reliability challenge for wind-heavy systems; firm backup, interconnection, long-duration storage and demand flexibility are the main answers.
- Electrification of heat and transport raises winter peaks. Whole-system cost includes backup, storage and grid, not just generation.`,
    core_knowledge:
      "Capacity versus output; variability by hour and season; what batteries, cables and dispatchable plants each provide; building versus running costs and fuel price risk; who pays; emissions of a rarely used backup; rising winter demand; a just transition for workers.",
    uncertainties:
      "Fuel and equipment prices, interest rates, demand growth, construction delays (especially the cable), and how often weeks like last winter's occur.",
    investigation_map:
      "Essential: real output of wind and solar; battery duration; surviving three still days; costs and who pays. Exploratory: jobs; emissions of rarely used backup. Physics meets economics because the still week drives most of the cost; environmental goals limit which backup is acceptable.",
    approaches: [
      { title: "Wind and batteries plus firm backup", summary: "Proposal A for most of the year, with a smaller gas plant (or a cable) kept for still weeks.", strengths: "Steep emissions cuts; survives the still week.", weaknesses: "Some gas use; high up-front cost reaches bills.", conditions: "Works if backup runs rarely and costs are spread fairly." },
      { title: "Cable-led", summary: "Proposal B plus local wind, with a bridge plan if the cable is late.", strengths: "Shares weather and backup across a larger grid.", weaknesses: "May miss the six-year deadline; depends on mainland supply and prices.", conditions: "Works with a temporary backup until it is finished." },
      { title: "Gas now, decarbonise later", summary: "Proposal C to meet the deadline cheaply, with wind added over time.", strengths: "Reliable and fastest; halves emissions immediately.", weaknesses: "Fuel price exposure; risk of locking in gas; weaker on the emissions promise.", conditions: "Works if wind follows and gas use falls." },
      { title: "Demand first, then supply", summary: "Shrink and shift the peak (insulation, smart heating, time-of-use prices) to reduce what must be built.", strengths: "Cheapest megawatt is one not needed; helps bills.", weaknesses: "Uncertain uptake; can't replace the station alone.", conditions: "Alongside new supply, tracked yearly." },
    ],
    critical_reasoning:
      "A weak answer chooses the greenest or cheapest option without testing it against the still week, or treats 600 MW of wind as 600 MW of supply. A strong answer uses the table to show what happens on Wednesday to Friday, distinguishes capacity from output and hours from days of storage, deals with the deadline and with who pays, and is honest about the emissions of any backup.",
    misconceptions: [
      "Treating installed capacity as average output.",
      "Assuming batteries can cover a multi-day still period.",
      "Ignoring the deadline risk of the cable.",
      "Ignoring rising winter demand from electrification.",
      "Treating gas as no better than coal, or as clean.",
    ],
    evidence_expectations:
      "Use of the worst-week table and the proposals' figures; realistic capacity factors and battery durations; reasoning about costs, bills and jobs; acknowledgement of uncertainty.",
    difficulty_guide: {
      easy: "A plan with a clear reason it survives a week like last winter's.",
      moderate: "Compares at least two proposals on reliability, cost and emissions and explains the trade-off.",
      hard: "Designs a mix tested against the table, handles uncertainty, bills and jobs, and answers the strongest objection.",
    },
    fairness_notes:
      "Several plans can be well defended, including ones with a role for gas. Do not reward agreement with any policy position; reward reasoning about physics, cost, reliability and fairness.",
    evaluator_notes: "",
    sources: [
      { title: "EIA, Today in Energy: utility-scale solar capacity factors", note: "US utility-scale solar PV averaged about 25% over 2014 to 2017.", url: "https://www.eia.gov/todayinenergy/detail.php?id=39832", verified: true, critical: true },
      { title: "EIA, Electric Power Annual, Table 4.8.B: capacity factors", note: "US wind roughly 32 to 35% in 2014 to 2017.", url: "https://www.eia.gov/electricity/annual/html/epa_04_08_b.html", verified: true, critical: true },
      { title: "EIA, Today in Energy: battery storage duration", note: "US batteries averaged about 3 hours; 4-hour systems common.", url: "https://www.eia.gov/todayinenergy/detail.php?id=51798", verified: true, critical: true },
      { title: "EIA, Today in Energy: CO2 per MWh from coal and gas", note: "2019: coal about 2,257 lb CO2/MWh; gas about 976 lb.", url: "https://www.eia.gov/todayinenergy/detail.php?id=48296", verified: true, critical: true },
      { title: "How long does it take to build a nuclear reactor? (Sustainability by Numbers)", note: "About 10 years on average for 2014 to 2023.", url: "https://www.sustainabilitybynumbers.com/p/nuclear-construction-time", verified: true, critical: false },
    ],
  },
  quality: {
    scores: { intrigue: 4, responsibility: 5, research_depth: 5, integration: 5, reasoning: 5, researchability: 5, clarity: 5, articulation: 5 },
    weaknesses:
      "A familiar policy topic; people with strong views may argue a position instead of reasoning from the table. The evaluation guide guards against rewarding either side. Scored by the AI that wrote it, not yet by a human editor.",
    recommendation: "approved",
    assessed_by: "ai",
  },
  editorial_status: "approved",
  samples: [
    {
      display_name: "Sample",
      title: "Wind for the year, gas for the still week",
      selected_label: "Wind With Backup",
      body: `First Minister,

I recommend Proposal A's offshore wind and batteries, with a smaller gas plant of about 150 MW kept for weeks like last winter's worst and run as little as possible.

Last winter's log is the test any plan must pass. From Wednesday to Friday our wind farm produced 2 to 4% of its capacity while demand peaked above 300 MW. Proposal A's batteries hold about four hours at full output: they cover an evening, not three days. Without something firm, the lights go out that week.

Gas is not clean, but a plant that runs only a few weeks a year emits a fraction of what the coal station does, and gas emits less than half as much as coal for each unit it produces. Most of the year the island would run on wind.

Building it will raise bills in the early years, so I propose fixed-price contracts, a winter support payment for households that heat one room, and retraining and first refusal on the new jobs for the station's 240 workers.`,
    },
    {
      display_name: "Sample",
      title: "Join the mainland, and bridge the gap",
      selected_label: "The Cable",
      body: `First Minister,

I recommend the cable to the mainland, with new wind on the island, and a temporary backup in case the cable is late.

Our problem is that we must survive the stillest week of the year alone. Last winter, Wednesday to Friday, the wind gave us almost nothing at peak demand. A larger grid has more weather: when our wind is still, someone else's may not be. A 300 MW cable covers our worst peak on its own.

The honest risk is time. Six to eight years means it may arrive after the station closes. So I recommend we start the cable this year, and contract for temporary generation for up to two years as insurance.

During a mainland shortage we would pay mainland prices, and our emissions would depend on theirs. But in exchange we can sell our surplus wind on stormy days, which helps our bills, and we never again depend on one old station.`,
    },
    {
      display_name: "Sample",
      title: "Shrink the peak first",
      selected_label: "Demand First",
      body: `First Minister,

Every option on my desk is expensive because it is sized for one number: our peak on a still winter evening. My first recommendation is to make that number smaller.

Insulating the worst homes, smart heat pumps that warm houses in the afternoon, and cheaper overnight prices for charging cars can move demand away from the evening peak. Every megawatt we don't need at six o'clock on a January evening is a megawatt we never have to build, and the Islanders' Energy Group is right that bills will pay for whatever we do build.

That will not replace the station. Alongside it I recommend new wind for most of the year and a firm backup, gas or a cable, sized for the smaller peak. Last winter's worst week, with almost no wind for three days, means we cannot rely on batteries alone.

The risk is that demand measures depend on thousands of households and may deliver less than planned, so I would measure them every winter and adjust the backup accordingly.`,
    },
  ],
};
