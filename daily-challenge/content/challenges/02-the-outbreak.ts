import type { ChallengeSeed } from "../types.ts";

export const theOutbreak: ChallengeSeed = {
  number: 2,
  slug: "the-outbreak",
  title: "The Outbreak",
  summary:
    "In ten days, more than forty people have died in three streets near the river. The workhouse on the worst of those streets has lost almost no one.",
  subjects: ["Epidemiology", "Statistics", "Governance"],
  challenge_type: "investigate",
  research_minutes: 30,
  scenario_kind: "fictionalized_historical",
  scenario_note:
    "A fictional English river town in the 1850s. The town, its people and its numbers are invented; the methods of investigation, and the history behind them, are real.",
  role: {
    title: "The Medical Officer",
    body:
      "The town council appointed you its first Medical Officer of Health a month ago. You have two clerks, a small budget, and tomorrow night, the council's full attention.",
  },
  situation:
    "A violent illness of diarrhoea and vomiting is killing people within days. Half the council blames the foul air from the open sewer and the tannery; the other half suspects the water. One councillor owns a water company. Your clerks have spent three days going door to door, and their figures are on your desk.",
  final_task:
    "Advise the council on what to do tonight, and explain what the evidence shows about the cause, including how you would make sure.",
  expectations: {
    easy: "Tell the council what to do tonight, and point to the piece of evidence that convinced you.",
    moderate: "Compare what bad air and bad water would each predict, show which fits the figures better, and say how you'd confirm it.",
    hard: "Work out what the figures can and can't prove, deal with the weaknesses in them, plan how to settle the question, and handle a councillor whose company is under suspicion.",
  },
  evidence: [
    {
      kind: "table",
      title: "Cases in the first ten days, by street and water supply",
      source: "Compiled by your clerks from house-to-house visits",
      body: "Some households drink from more than one source; the clerks recorded the main one. Twelve cases elsewhere in town are not shown.",
      table: {
        columns: ["Street", "Main water supply", "Households", "Cases", "Deaths"],
        rows: [
          ["Mill Lane", "Public pump, Mill Lane", "60", "52", "19"],
          ["River Street", "Riverside Water Co. (intake below the sewer outfall)", "85", "61", "17"],
          ["River Street", "Hilltop Water Co. (springs above the town)", "40", "5", "1"],
          ["Church Row", "Hilltop Water Co.", "50", "4", "1"],
          ["Mill Lane workhouse", "Its own well", "1 house, 210 inmates", "2", "1"],
        ],
      },
      is_fictional: true,
    },
    {
      kind: "letter",
      title: "A letter from Alderman Hobbs",
      source: "Councillor, and chairman of the Riverside Water Company",
      body:
        "Sir,\n\nOur water is drawn from the river as it has been for thirty years, and any man can see it is clear. The stench from the open sewer is plain to every nose on River Street. I trust you will not alarm the town, and ruin honest men, with talk of the water before the sewer has been dealt with.\n\nJ. Hobbs",
      is_fictional: true,
    },
    {
      kind: "note",
      title: "A note from the workhouse master",
      source: "Mill Lane workhouse",
      body:
        "Our inmates drink only from the workhouse well and are not permitted to leave. Of our two cases, both were admitted already sick, from outside.",
      is_fictional: true,
    },
  ],
  council: [
    {
      speaker: "The town clerk", is_true: false, subject: "Statistics", basis: "knowledge",
      claim: "To see which street is worse hit, count the cases on each. The street with more cases is the worse one.",
      explanation: "False. A street with more houses will usually have more cases. Compare rates: the share of households, or people, affected on each street and each supply.",
      source: null,
    },
    {
      speaker: "Alderman Hobbs", is_true: false, subject: "", basis: "case_file",
      claim: "I have no interest in this matter beyond the good of the town.",
      explanation: "False, or at least not the whole story. His letter is signed as chairman of the Riverside Water Company, so the council's verdict on the water bears directly on his business. That doesn't make him wrong, but it is a reason to check his claims.",
      source: null,
    },
    {
      speaker: "The medical officer", is_true: true, subject: "Epidemiology", basis: "knowledge",
      claim: "If cases fall after we act, that alone doesn't prove our action worked: outbreaks often die down on their own.",
      explanation: "True. Outbreaks rise and then fall as the people most exposed fall ill or move away. A fall after an intervention is weak evidence on its own; comparing groups, and the timing of new cases, is stronger.",
      source: null,
    },
  ],
  gut_call: {
    question: "Before you investigate: what's your instinct about the cause?",
    options: [
      { id: "air", label: "The foul air from the sewer" },
      { id: "water", label: "The water" },
      { id: "both", label: "Both, or something else" },
    ],
  },
  reply: {
    title: "Your advice to the council",
    to: "The town council",
    prompt:
      "Councillors will act on your first paragraph. Tell them what to do tonight and why, show them what the figures say, and say how you'd make sure. Remember Alderman Hobbs is in the room.",
  },
  reveal: {
    title: "London, 1854",
    body:
      "Your town is invented, but the shape of its evidence is borrowed from one of the most famous investigations in medicine.\n\nIn late summer 1854, cholera killed several hundred people in a few weeks around Broad Street in Soho, London. John Snow mapped the deaths and found them clustered around one public pump. A workhouse nearby, with its own well, had very few cases; the men of a nearby brewery, who were given beer and drank no water, had none. On 7 September Snow persuaded the local Board of Guardians, and the pump's handle was removed the next day.\n\nHere is the subtlety most accounts leave out: by then the outbreak was already fading, so removing the handle may not have saved many lives on its own. Snow's most powerful evidence was a comparison. Across south London, households in the same streets were supplied by two companies: Southwark & Vauxhall, which drew water from the Thames below the sewage outfalls, and Lambeth, which had moved its intake upstream in 1852. Deaths from cholera were many times higher among Southwark & Vauxhall's customers. Same streets, same air, different water.\n\nThe idea that disease came from foul air remained influential for years. If your advice compared River Street's two water companies, you found Snow's best argument.",
    further_reading: [
      { title: "UCLA Department of Epidemiology: the Broad Street outbreak", url: "https://epi-snow.ph.ucla.edu/Stream2_BSPoutbreak_c.html", note: "The workhouse and the brewery." },
      { title: "UCLA Department of Epidemiology: the 'Grand Experiment'", url: "https://epi-snow.ph.ucla.edu/Stream3_GrandExperiment_d.html", note: "Snow's comparison of two water companies." },
      { title: "London Museum: John Snow, cholera and the Broad Street pump", url: "https://www.londonmuseum.org.uk/collections/london-stories/john-snow-cholera-broad-street-pump/", note: "The story, with Snow's map." },
    ],
  },
  cards: [
    { kind: "role", image: { key: "ledger", alt: "An open case register with a quill pen and an oil lamp on a desk." }, direction: "A clerk's desk by lamplight: an open case register with tallies, a quill and an inkpot." },
    { kind: "situation", image: { key: "pump", alt: "A cast-iron public water pump on a cobbled street corner." }, direction: "A cast-iron public water pump on a cobbled corner of a 19th-century English town." },
    { kind: "evidence", image: null, direction: "No picture: the documents are the content." },
    { kind: "constraints", image: { key: "street-map", alt: "A hand-drawn street map of a river town with small marks clustered around one street." }, direction: "A hand-drawn town plan with small marks clustered around one street and a dashed outline of a workhouse." },
    { kind: "investigation", image: null, direction: "No picture: the questions are the content." },
    { kind: "decision", image: { key: "pump", alt: "A cast-iron public water pump on a cobbled street corner." }, direction: "The same street pump, seen closer, at night." },
  ],
  constraints: [
    { label: "Every day costs lives", detail: "Waiting for certainty is not free.", icon: "heart-pulse" },
    { label: "A divided council", detail: "Respected people hold opposite views, and one of them sells water.", icon: "scale" },
    { label: "Imperfect figures", detail: "Small numbers, mixed water sources, a few days' records.", icon: "notebook-pen" },
    { label: "Action has costs", detail: "Closing a pump or warning against a company's water hurts real people.", icon: "landmark" },
  ],
  investigation: [
    {
      title: "How Illness Spreads",
      questions: [
        { text: "How do illnesses like this spread, and what pattern would bad air leave compared with bad water?", priority: "essential" },
      ],
    },
    {
      title: "Reading the Figures",
      questions: [
        { text: "How can you compare streets and water supplies fairly when they serve different numbers of households?", priority: "essential" },
        { text: "What could make these figures mislead you?", priority: "exploratory" },
      ],
    },
    {
      title: "The Exceptions",
      questions: [
        { text: "What do the people who escaped the illness, and the people who caught it far from the river, tell you?", priority: "essential" },
      ],
    },
    {
      title: "Persuasion and Power",
      questions: [
        { text: "How do you persuade a divided council when one of its members has a stake in the answer?", priority: "exploratory" },
      ],
    },
  ],
  reference: {
    background: `Scenario facts (invented): cases per household by supply are roughly Mill Lane pump 52/60, River Street Riverside 61/85, River Street Hilltop 5/40, Church Row Hilltop 4/50; the Mill Lane workhouse (210 inmates, own well) had 2 cases, both admitted sick from outside; 12 cases elsewhere in town. River Street is the key comparison: the same street (same air, same sewer) split between a company drawing below the sewer outfall and one drawing from springs above town, with very different case rates. Alderman Hobbs chairs the Riverside Water Company. Rates per household are the right comparison, not raw counts.

Verified background:
- Cholera is caused by Vibrio cholerae and spreads mainly through water or food contaminated with faeces. The WHO gives 12 hours to 5 days between infection and symptoms. Severe watery diarrhoea can kill through dehydration within hours if fluids are not replaced.
- In the mid-19th century the miasma (foul air) theory was dominant. John Snow argued from evidence that cholera was waterborne.
- Broad Street, Soho, 1854: Snow mapped deaths clustered around a public pump; the nearby Poland Street workhouse, which had its own well, had very few cases; workers at a nearby brewery, who drank beer, had no deaths. Snow met the Board of Guardians on 7 September and the pump handle was removed on 8 September. The outbreak was already declining, so the removal's effect is debated. Death toll estimates for the outbreak range from about 500 to over 600.
- Snow compared households supplied by the Southwark & Vauxhall company (intake below London's sewage outfalls) and the Lambeth company (intake moved upstream to Thames Ditton in 1852), finding far higher cholera mortality among Southwark & Vauxhall customers in the same districts.
- Useful methods: compare rates not counts; compare groups alike in other respects (River Street's two companies control for air and poverty); attend to exceptions; consider timing and incubation; be wary of small numbers and mixed sources; a fall in cases after an intervention is weak evidence because outbreaks decline on their own.`,
    core_knowledge:
      "Waterborne versus airborne explanations and the patterns each predicts; rates versus counts; confounding and natural experiments; incubation and timing; acting under uncertainty; conflicts of interest in public decisions.",
    uncertainties:
      "The figures are small and a few days old; households may use more than one source; the 'elsewhere' cases are unexplained in the scenario. Closing the Mill Lane pump alone cannot prove anything quickly, because outbreaks also fade by themselves.",
    investigation_map:
      "Essential: how cholera-like illness spreads; rates by water source; the exceptions (the workhouse, cases elsewhere). Exploratory: weaknesses in the figures; persuading a conflicted council. Statistics meets governance because the River Street comparison is both the strongest evidence and the most politically awkward, since it implicates Hobbs's company.",
    approaches: [
      { title: "Act on the water tonight", summary: "Disable the Mill Lane pump, warn Riverside customers to boil water or use Hilltop supplies, and supply clean water; keep counting.", strengths: "Acts on the strongest evidence (River Street's two companies; the workhouse) at low cost relative to lives.", weaknesses: "Confronts Hobbs directly; a later fall in cases won't prove it alone.", conditions: "Works if clean water can be provided meanwhile and the council can be persuaded." },
      { title: "Precaution now, proof by comparison", summary: "Free measures tonight (boil water, advice) while finishing the River Street comparison and following up the 'elsewhere' cases.", strengths: "Builds an argument Hobbs can't easily dismiss.", weaknesses: "Slower on the strongest measures.", conditions: "Works if the delay is short." },
      { title: "Both explanations, staged to test", summary: "Clear the sewer and act on the water, but in a sequence or places that let the effects be told apart.", strengths: "Politically easier; can still teach something.", weaknesses: "Spends scarce resources; staging can cost lives.", conditions: "Works if the staging is genuinely informative." },
    ],
    critical_reasoning:
      "A weak answer picks a cause and asserts it, or compares raw case counts. A strong answer computes or reasons about rates, notices that River Street's two companies share the same air but not the same water, uses the workhouse as an exception that tests the air theory, separates tonight's protective action from proof, and handles Hobbs's conflict of interest openly.",
    misconceptions: [
      "Comparing raw numbers of cases between groups of different sizes instead of rates.",
      "Assuming clustering near the sewer proves the air is to blame (nearness to the sewer goes with both air and water).",
      "That nothing should be done until the cause is certain.",
      "That a fall in cases after closing a pump proves the pump was the cause.",
      "That clear-looking water is safe.",
    ],
    evidence_expectations:
      "Use of the table (ideally rates), the workhouse note and Hobbs's letter; reference to how such outbreaks were investigated (Snow) or to basic epidemiology; awareness of incubation and timing.",
    difficulty_guide: {
      easy: "A clear action for tonight backed by one piece of evidence from the case file.",
      moderate: "Compares what each theory predicts against the figures (preferably using rates) and proposes how to confirm.",
      hard: "Uses the River Street comparison as a natural experiment, deals with the figures' weaknesses and the 'elsewhere' cases, separates action from proof, and handles the conflict of interest.",
    },
    fairness_notes:
      "Naming John Snow is not required. Advice that takes precautions against both causes can score well if it shows which evidence favours which. Modern knowledge of cholera is acceptable.",
    evaluator_notes: "",
    sources: [
      { title: "UCLA Department of Epidemiology, John Snow site: the Broad Street outbreak", note: "The workhouse with its own well and the brewery workers.", url: "https://epi-snow.ph.ucla.edu/Stream2_BSPoutbreak_c.html", verified: true, critical: true },
      { title: "UCLA Department of Epidemiology, John Snow site: the 'Grand Experiment'", note: "Southwark & Vauxhall versus Lambeth (intake moved upstream in 1852).", url: "https://epi-snow.ph.ucla.edu/Stream3_GrandExperiment_d.html", verified: true, critical: true },
      { title: "London Museum: John Snow, cholera and the Broad Street pump", note: "The outbreak and the pump; about 500 died in ten days.", url: "https://www.londonmuseum.org.uk/collections/london-stories/john-snow-cholera-broad-street-pump/", verified: true, critical: true },
      { title: "Science History Institute, Distillations: John Snow hunts the blue death", note: "The outbreak was already ending when the handle was removed.", url: "https://www.sciencehistory.org/stories/magazine/john-snow-hunts-the-blue-death/", verified: true, critical: true },
      { title: "World Health Organization, cholera fact sheet No. 107", note: "Symptoms 12 hours to 5 days after infection (checked in the Chinese-language edition).", url: "https://www.who.int/mediacentre/factsheets/fs107/zh/", verified: true, critical: false },
    ],
  },
  quality: {
    scores: { intrigue: 5, responsibility: 5, research_depth: 5, integration: 5, reasoning: 5, researchability: 5, clarity: 5, articulation: 4 },
    weaknesses:
      "Closely modelled on Broad Street, so well-read users may recognise it; the case file means they still have to reason from the figures. Scored by the AI that wrote it, not yet by a human editor.",
    recommendation: "approved",
    assessed_by: "ai",
  },
  editorial_status: "approved",
  samples: [
    {
      display_name: "Sample",
      title: "Same street, different water",
      selected_label: "Act on the Water",
      body: `Gentlemen,

Tonight I ask you to take the handle off the Mill Lane pump, to warn everyone who takes water from the Riverside Company to boil it or use the Hilltop Company's supply, and to send water carts to Mill Lane and River Street at the town's expense.

Look at River Street. Its households breathe the same air from the same sewer, yet those drinking Riverside water fell ill at nearly six times the rate of those drinking Hilltop water (61 cases in 85 households against 5 in 40). If the air were to blame, the two halves of the street would suffer alike. The workhouse on Mill Lane says the same: 210 people beside the worst-hit pump, drinking from their own well, and only two cases, both brought in from outside.

Alderman Hobbs, I do not accuse your company of anything but the position of its intake, below the sewer outfall. If I am wrong, the comparison my clerks are finishing will show it within the week, and I will say so in this chamber. But I will not ask the town to wait for certainty while people die.`,
    },
    {
      display_name: "Sample",
      title: "Precautions tonight, proof by Friday",
      selected_label: "Precaution, Then Proof",
      body: `Councillors,

My advice tonight costs little: tell every household near the river to boil its drinking water, keep the sick apart from the kitchen, and supply clean water by cart to Mill Lane. By Friday I will bring you figures that settle the cause.

The figures so far point to the water. Counting households rather than cases, the Mill Lane pump and the Riverside Company are far worse than the Hilltop Company, even on the same street. But the numbers are small, many families use more than one source, and twelve cases elsewhere in town are unexplained. My clerks will trace those twelve: if they drank from Mill Lane or Riverside water, the case is strong.

I ask the council to agree now that, if the figures hold, it will close the pump and require the Riverside Company to move its intake above the sewer. I would rather you decide on evidence than on which of us shouts loudest about the smell.`,
    },
    {
      display_name: "Sample",
      title: "Clear the sewer and the pump, in an order that teaches us something",
      selected_label: "Test Both",
      body: `Councillors,

You are divided, and I cannot settle the argument in one night. So I propose acting against both suspected causes, in an order that will tell us which matters.

Tonight: the Mill Lane pump is closed and clean water carted in, because the workhouse, drinking its own well beside that pump, has almost escaped. Tomorrow: the open sewer by River Street is cleared, as Alderman Hobbs asks.

The test is River Street itself. Its two halves share the sewer but not the water company. If the sewer is to blame, clearing it should help both halves equally. If the water is to blame, the Riverside half will keep falling ill until its water changes.

I will report the new cases street by street every morning. Whatever the figures show, I ask the council to agree tonight that it will act on them, including against a member's own company.`,
    },
  ],
};
