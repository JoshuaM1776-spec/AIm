import type { ChallengeSeed } from "../types.ts";

export const failingExpedition: ChallengeSeed = {
  number: 4,
  slug: "the-failing-expedition",
  title: "The Failing Expedition",
  summary:
    "Seventy miles ahead is a supply depot that may no longer be there. A hundred and eighty miles behind is the hut you started from. You have fuel for fourteen days.",
  subjects: ["Physiology", "Resource Management", "Leadership"],
  challenge_type: "decide",
  research_minutes: 25,
  scenario_kind: "fictionalized_historical",
  scenario_note:
    "A fictional polar expedition in the early 20th century. The party, its people and its stores are invented; the physiology, and the history it echoes, are real.",
  role: {
    title: "The Expedition Leader",
    body:
      "You lead a party of eight hauling sledges across a polar ice sheet. The weather has cleared tonight, and in the morning seven people will do what you tell them.",
  },
  situation:
    "A storm has pinned your party in its tents for six days. One man, Pike, has a badly sprained ankle and cannot pull. Two others show the first signs of frostbite. The weather is turning colder week by week, and every day you wait uses food and fuel. You have counted the stores, and the men have had their say.",
  final_task:
    "Decide what the party does in the morning, and explain how you will manage food, fuel, the injured man and the group, including what you will do if your plan starts to fail.",
  expectations: {
    easy: "Make your decision and tell the party the main reason, and what happens if it goes wrong.",
    moderate: "Work through the distances, pace, food and fuel for at least two options, and show why yours gives the best chance.",
    hard: "Plan for what you can't know (the depot, the weather, your pace), use what cold and hunger do to the body, and face the human questions: the injured man, splitting up, keeping the group together.",
  },
  evidence: [
    {
      kind: "table",
      title: "Stores, counted this morning",
      source: "Your own tally",
      body: "Fuel is paraffin for the stove: one hot meal a day, and melting snow for drinking water.",
      table: {
        columns: ["Item", "How long it lasts the eight of you"],
        rows: [
          ["Food, at full rations", "18 days"],
          ["Paraffin, at the usual rate", "14 days"],
          ["Your pace before the storm", "about 11 miles a day"],
          ["Distance to the supply depot", "70 miles ahead"],
          ["Distance back to the hut", "180 miles"],
        ],
      },
      is_fictional: true,
    },
    {
      kind: "excerpt",
      title: "From the diary of the man who laid the depot",
      source: "A copy carried by your party; written last season",
      body:
        "Depot laid on the moraine below the ice-fall, under a cairn, with a flag on a bamboo pole. Food for eight men for twenty days and fuel for sixteen. The wind here is ferocious. I fear for the flag.",
      is_fictional: true,
    },
    {
      kind: "testimony",
      title: "What the party said tonight",
      source: "In the tent, after supper",
      body:
        "Harlow, the strongest of you: \"Let me take two men and run for the depot. We'd be there in five days, and back to you with fuel.\"\n\nPike, the injured man: \"Leave me the tent and some food. I won't be the reason you all die.\"\n\nDr Lindqvist: \"Two men already have frostbite. On short rations every one of us will be weaker within a fortnight, and slower.\"",
      is_fictional: true,
    },
  ],
  council: [
    {
      speaker: "Dr Lindqvist", is_true: true, subject: "Physiology", basis: "knowledge",
      claim: "Hauling a heavy sledge all day in deep cold can burn well over 6,000 calories, more than twice what a man doing ordinary work needs.",
      explanation: "True. Measurements of a modern team hauling sledges of up to 80 kg found about 6,461 kcal a day. Polar rations of the past often fell far short, so men grew weaker by the week.",
      source: null,
    },
    {
      speaker: "Harlow", is_true: false, subject: "Physiology", basis: "knowledge",
      claim: "If the paraffin runs out we can still drink: we'll just eat snow.",
      explanation: "False. On the ice, drinking water comes from melting snow over a stove, and that takes fuel. Eating snow chills the body and gives little water, so running out of fuel means thirst and weakness even with food left.",
      source: null,
    },
    {
      speaker: "Pike", is_true: false, subject: "", basis: "case_file",
      claim: "At our usual pace, the fuel we have will get us back to the hut.",
      explanation: "False. The hut is 180 miles back. At about 11 miles a day that is more than 16 days, and the paraffin lasts 14 at the usual rate, before counting anything that slows you down.",
      source: null,
    },
  ],
  gut_call: {
    question: "Before you investigate: what's your instinct?",
    options: [
      { id: "depot", label: "Press on to the depot together" },
      { id: "back", label: "Turn back for the hut" },
      { id: "split", label: "Split the party" },
      { id: "wait", label: "Wait for better weather" },
    ],
  },
  reply: {
    title: "Your plan, as you tell the party",
    to: "The seven people in your care",
    prompt:
      "You'll tell them tonight, in the tent. Say what you've decided and why, what you'll do if it starts to go wrong, and what happens to Pike.",
  },
  reveal: {
    title: "What polar parties learned the hard way",
    body:
      "The numbers you were juggling were real problems. Hauling a sledge in extreme cold is among the hardest sustained work people do: a modern team hauling sledges of up to 80 kg used about 6,500 kcal a day, and on one unsupported crossing the hardest climb took more than 40 megajoules a day, around 9,500 kcal. Historical rations often gave far less. And fuel was often the real limit, because without it there is no water.\n\nRobert Falcon Scott's polar party reached the South Pole in January 1912 and died on the way back, short of food and fuel and weakened by cold, injury and exhaustion, a few days' march from a supply depot.\n\nErnest Shackleton faced the decision you just made, in its starkest form. After his ship, Endurance, was crushed in the ice, he split his party: in April 1916 he and five men sailed a small open boat, the James Caird, to South Georgia to fetch help, while twenty-two men waited on Elephant Island. Rescue took more than three months and three failed attempts, but every member of the ship's party came home.\n\nSplitting up saved Shackleton's men and was a grave risk at the same time. There was no safe option, only a choice of risks, and a leader who could explain it.",
    further_reading: [
      { title: "Energy expenditure on the Spear-17 and Ice Maiden expeditions (Scientific Reports, 2020)", url: "https://doi.org/10.1038/s41598-020-70296-4", note: "Measured energy use while hauling sledges." },
      { title: "Voyage of the James Caird", url: "https://en.wikipedia.org/wiki/Voyage_of_the_James_Caird", note: "Shackleton's open-boat journey for help." },
      { title: "PBS NOVA: Quest for the South Pole", url: "https://www.pbs.org/wgbh/nova/article/quest-south-pole", note: "Scott's polar party." },
    ],
  },
  cards: [
    { kind: "role", image: { key: "polar-camp", alt: "Two canvas tents and a loaded sledge on an ice sheet under a low sun." }, direction: "Two canvas tents and a loaded sledge on an ice sheet under a low sun with a halo." },
    { kind: "situation", image: { key: "ice-field", alt: "A field of jagged pressure ridges and drifting snow stretching to the horizon." }, direction: "Pressure ridges, drifting snow and dark leads of open water to the horizon." },
    { kind: "evidence", image: null, direction: "No picture: the documents are the content." },
    { kind: "constraints", image: { key: "rations", alt: "Wooden supply boxes, a paraffin tin and a ration tally on a sledge." }, direction: "Expedition stores on a sledge: ration crates, a paraffin tin and a tally card." },
    { kind: "investigation", image: null, direction: "No picture: the questions are the content." },
    { kind: "decision", image: { key: "polar-camp", alt: "Two canvas tents and a loaded sledge on an ice sheet under a low sun." }, direction: "The camp again as the party prepares to move." },
  ],
  constraints: [
    { label: "Fuel for 14 days", detail: "Without fuel there is no water to drink.", icon: "flame" },
    { label: "A man who can't pull", detail: "Pike must be helped or carried, and he knows it.", icon: "heart-pulse" },
    { label: "Colder every week", detail: "Shorter days, lower temperatures, slower going.", icon: "thermometer-snowflake" },
    { label: "An uncertain depot", detail: "Laid last season, in a place of ferocious wind.", icon: "map" },
  ],
  investigation: [
    {
      title: "The Body in Extreme Cold",
      questions: [
        { text: "How much energy does hauling a sledge in polar cold demand, and what happens when people eat less than they burn?", priority: "essential" },
        { text: "How do cold, dehydration and injury change what a party can do each day?", priority: "exploratory" },
      ],
    },
    {
      title: "The Arithmetic",
      questions: [
        { text: "For each option, do the food and fuel last the distance at a realistic pace, and what happens if the depot isn't there?", priority: "essential" },
      ],
    },
    {
      title: "Leading People",
      questions: [
        { text: "How have expedition leaders kept frightened groups together, and when has splitting up saved or doomed a party?", priority: "essential" },
        { text: "How should a leader decide, and explain, a plan that puts some people at greater risk than others?", priority: "exploratory" },
      ],
    },
  ],
  reference: {
    background: `Scenario facts (invented): eight people; food 18 days at full ration; paraffin 14 days at the usual rate (one hot meal a day plus melting snow for water); pace before the storm about 11 miles a day; depot 70 miles ahead, laid last season under a cairn with a flag, with food for eight for 20 days and fuel for 16, in a place of ferocious wind; the hut is 180 miles back; one man cannot pull; two have early frostbite; weather colder each week.

Arithmetic: at 11 miles a day, the depot is about 6.5 days away, well within the fuel, but if it is missing the party is then about 250 miles from the hut with roughly half its fuel gone. Returning 180 miles at 11 miles a day takes about 16.5 days, beyond the 14 days of fuel unless fuel is rationed or pace improves; with Pike slowing the party it is worse. A fast party of three might reach the depot in about 5 days (Harlow's claim implies about 14 miles a day).

Verified background:
- Measured energy expenditure for the Spear-17 team hauling sledges of up to 80 kg was about 6,461 kcal per day; an unsupported crossing exceeded 40 MJ per day on its hardest climb. Historical rations often fell far short, producing weight loss and weakness.
- On ice, drinking water comes from melting snow, which needs fuel; running out of fuel causes dehydration even with food left. Cold injuries and dehydration slow a party.
- Scott's polar party reached the South Pole in January 1912 and died on the return; contributing factors included short rations and fuel, cold, injury and exhaustion.
- Shackleton's Endurance expedition (1914 to 1917): after the ship was lost, Shackleton and five men sailed the James Caird from Elephant Island on 24 April 1916, reaching South Georgia on 10 May; the 22 men left on Elephant Island were rescued at the end of August 1916 after three failed attempts. The whole ship's party survived (the separate Ross Sea party lost three men).
- Commonly identified survival factors: clear decisions, honest communication, fair sharing of hardship, explicit decision points, routine and morale.`,
    core_knowledge:
      "Energy demand of hauling and the effects of underfeeding; fuel as the source of water; cold injury and dehydration; daily distance under load; decision rules under uncertainty; group cohesion.",
    uncertainties:
      "Whether the depot survived; the weather; the party's pace with Pike and with reduced rations. These should shape a plan with explicit turnaround or decision points.",
    investigation_map:
      "Essential: energy demand; the arithmetic of distance, pace, food and fuel; leadership in crisis. Exploratory: how cold and injury change pace; the ethics of unequal risk. Physiology meets resource management because rationing stretches supplies but slows the party; leadership meets both because a plan only works if the group follows it.",
    approaches: [
      { title: "Depot together, with a turnaround point", summary: "Go for the depot as one party, ration fuel from now, and agree in advance when to turn back.", strengths: "Shortest route to resupply; keeps the group together.", weaknesses: "Disastrous if the depot is gone and the rule is ignored; Pike slows everyone.", conditions: "Works with a firm decision point and fuel rationing." },
      { title: "Split: a fast party to the depot", summary: "Harlow and two others go ahead light and return with fuel; the rest follow slowly.", strengths: "Finds out about the depot fast and can bring fuel back.", weaknesses: "Both groups more vulnerable; meeting again is not guaranteed; ethically fraught.", conditions: "Works with full equipment for both groups, a fixed route, markers and a meeting rule." },
      { title: "Turn back for the hut", summary: "Head for a certain destination with strict fuel rationing and lightened sledges.", strengths: "No dependence on the depot.", weaknesses: "Fuel arithmetic fails at current pace; colder weeks ahead.", conditions: "Only if fuel use can be cut substantially and pace kept up." },
      { title: "Wait", summary: "Rest a few days for Pike and the frostbite.", strengths: "Some recovery.", weaknesses: "Burns supplies while the season worsens.", conditions: "Rarely sensible without expected rescue." },
    ],
    critical_reasoning:
      "A weak answer chooses by feeling (or by abandoning Pike) without doing the arithmetic. A strong answer works through days of food and fuel for each option, sees fuel as the binding constraint, uses the depot diary to judge the risk that it is lost or hard to find, sets explicit decision points, and deals honestly with Pike's offer, the doctor's warning and Harlow's proposal.",
    misconceptions: [
      "Treating food as the only limit and ignoring fuel for water.",
      "Assuming normal pace with an injured man and short rations.",
      "Assuming the depot is certainly there and easy to find.",
      "Accepting Pike's offer to be left behind without weighing it.",
    ],
    evidence_expectations:
      "Calculations from the case file; reference to measured energy costs or historical expeditions (Scott, Shackleton); awareness of dehydration and cold injury.",
    difficulty_guide: {
      easy: "A plan with a clear reason and a fallback.",
      moderate: "Arithmetic for at least two options and a reasoned choice.",
      hard: "Decision points under uncertainty, physiology, leadership and the ethics of splitting up or leaving someone.",
    },
    fairness_notes:
      "Pressing on, splitting and turning back can all be defended. Leaving Pike behind is not automatically wrong to discuss, but a response that does so must face it honestly. Knowledge of specific expeditions is not required.",
    evaluator_notes: "",
    sources: [
      { title: "Energy expenditure of the Spear-17 and Ice Maiden Antarctic expeditions (Scientific Reports, 2020)", note: "About 6,461 kcal per day hauling sledges of up to 80 kg; over 40 MJ per day on the hardest stretch of an unsupported crossing.", url: "https://doi.org/10.1038/s41598-020-70296-4", verified: true, critical: true },
      { title: "Voyage of the James Caird", note: "Shackleton and five men sailed from Elephant Island in April 1916; 22 waited and were rescued in August.", url: "https://en.wikipedia.org/wiki/Voyage_of_the_James_Caird", verified: true, critical: true },
      { title: "American Museum of Natural History: The Shackleton Expedition", note: "The ship's party survived.", url: "https://www.amnh.org/exhibitions/shackleton/the-expedition", verified: true, critical: false },
      { title: "PBS NOVA: Quest for the South Pole", note: "Scott's polar party died on the return from the Pole in 1912.", url: "https://www.pbs.org/wgbh/nova/article/quest-south-pole", verified: true, critical: true },
    ],
  },
  quality: {
    scores: { intrigue: 5, responsibility: 5, research_depth: 4, integration: 4, reasoning: 5, researchability: 4, clarity: 5, articulation: 5 },
    weaknesses:
      "A survival emergency and an expedition, both of which the standard warns against overusing. The arithmetic can be done from the case file, so research mainly deepens the answer. Scored by the AI that wrote it, not yet by a human editor.",
    recommendation: "approved",
    assessed_by: "ai",
  },
  editorial_status: "approved",
  samples: [
    {
      display_name: "Sample",
      title: "To the depot, all of us, with a line in the snow",
      selected_label: "Together, With a Limit",
      body: `Listen, all of you. In the morning we go for the depot, together.

Here is why. Seventy miles at our old pace is a week, and we have fuel for fourteen days and food for eighteen. The hut is a hundred and eighty miles back: at the same pace that is sixteen or seventeen days, and our fuel runs out first. Waiting only burns fuel while the cold gets worse.

From tonight we use less fuel: one hot meal a day, and we melt snow only for drinking. Pike rides on the lighter sledge and we take turns pulling him. Pike, I'm not leaving you here. Don't ask again.

Now the hard part. The depot may be buried, or its flag torn away. So we agree tonight: if we haven't found it by the end of the ninth day, we turn for the hut on whatever we have left, and nobody argues about it then. That is the line in the snow. I'd rather we all heard it now, when we're warm and fed.`,
    },
    {
      display_name: "Sample",
      title: "Harlow runs for the depot",
      selected_label: "Split the Party",
      body: `In the morning, Harlow takes two men and the light sledge and goes for the depot. The rest of us follow at Pike's pace.

Fuel is what will kill us, not food. A fast party can reach the depot in five days. If it's there, they come back to meet us with fuel, and by then we'll be halfway. If it's gone, they find out quickly, and we all turn for the hut days sooner than if we had all walked there to discover it.

I know what splitting up costs. Parties have separated and never met again. So: Harlow's group takes a full tent, a stove and its own fuel, and builds a cairn every five miles so we can follow their track. If we haven't met by day eight, we both turn for the hut by the same route.

I'll stay with the slower group and with Pike. The person asking others to take a risk shouldn't take the easier one.`,
    },
    {
      display_name: "Sample",
      title: "Back to the hut we know",
      selected_label: "Turn Back",
      body: `We're going back to the hut.

The depot was laid a year ago, on a moraine where the man who laid it feared for his flag. If we march seventy miles and can't find it, we'll be two hundred and fifty miles from safety with half our fuel gone. That is the disaster I'm most afraid of.

I'll be honest: the arithmetic for going back is tight. At our old pace the hut is sixteen or seventeen days away and our fuel lasts fourteen. So we change it. One hot meal a day from tomorrow, snow melted only for drinking, and everything we don't need left here to lighten the sledges. Pike rides; we pull him in turns.

Doctor, you're right that we'll weaken. So we start now, while we're strongest. If the weather holds and we're making better than twelve miles a day by the end of the week, I'll think again. If anyone believes I'm wrong, tell me tonight, not on day ten.`,
    },
  ],
};
