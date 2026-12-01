import type { ChallengeSeed } from "../types.ts";

export const waterDecision: ChallengeSeed = {
  number: 1,
  slug: "the-water-decision",
  title: "The Water Decision",
  summary:
    "The city's richest man has offered to pay for your aqueduct, on one condition. Meanwhile people in the lower districts keep falling ill.",
  subjects: ["Engineering", "Economics", "Public Health"],
  challenge_type: "decide",
  research_minutes: 30,
  scenario_kind: "fictionalized_historical",
  scenario_note:
    "A fictional city in a Roman province, around the 2nd century AD. The people and their letters are invented; the engineering, customs and sources behind them are real.",
  role: {
    title: "The Governor",
    body:
      "You govern a growing provincial city. Its council has given you the final word on its water, and everyone, from the forum to the poorest street, will live with your answer.",
  },
  situation:
    "Two dry summers have left the city's wells low, and illness is spreading through the crowded lower districts. A spring in the hills could supply the city for generations, but an aqueduct would cost far more than the treasury holds. This morning a letter arrived from the city's richest citizen. The council meets in three days and expects your answer.",
  final_task:
    "Decide how to answer Valerius, and what you will do about the sickness now. Defend your decision with what you learn.",
  expectations: {
    easy: "Make your call and give Valerius your main reason. Name one risk you are accepting.",
    moderate: "Weigh at least two ways of answering him, explain why yours is better for the city, and deal with the sickness as well as the supply.",
    hard: "Work out who gains and who loses under each possible deal, what could go wrong over the years, and answer the strongest objection your council will raise.",
  },
  evidence: [
    {
      kind: "letter",
      title: "A letter from Gaius Valerius Celer",
      source: "Merchant, and the richest citizen of the city",
      body:
        "Governor,\n\nI will pay for the aqueduct from the hill spring: every arch, every channel, every mason's wage. I ask two things in return.\n\nMy family's name will be cut into the arches where the road crosses the valley, so that the city remembers who gave it water.\n\nAnd the first water to reach the city will run to my new baths beside the forum. What remains is yours to share as you see fit.\n\nI await your answer before the council meets.\n\nValerius",
      is_fictional: true,
    },
    {
      kind: "note",
      title: "The surveyor's report on the hill spring",
      source: "Marcus, city surveyor",
      body:
        "The spring stands higher than the forum, but not by much. A channel taken straight across the valley would need tall bridges we cannot afford. A channel that follows the hillsides can keep a gentle fall the whole way, but it is nearly twice as long. Either way it is years of work, and someone must keep it clear and mended for as long as the city wants water.",
      is_fictional: true,
    },
    {
      kind: "report",
      title: "The physician's count",
      source: "Demetrius, physician to the lower districts",
      body:
        "Of the forty-one sick I have seen this month, thirty-three drink from the three wells on Tanners' Row, beside the great drain. The wells by the temple, higher up the hill, are low, but I have seen little sickness there.",
      is_fictional: true,
    },
  ],
  council: [
    {
      speaker: "Marcus, the city surveyor", is_true: true, subject: "Engineering", basis: "knowledge",
      claim: "Most of an aqueduct runs at or below ground level. The great arches are needed only where a valley has to be crossed.",
      explanation: "True. Aqueducts carried water by gravity in channels with a steady, gentle fall, mostly buried or at ground level. Arches were built only where a valley had to be crossed, and some very deep valleys were crossed instead with siphons of lead pipe, as on the aqueducts of Lyon.",
      source: { title: "Aqueduct of the Gier (Lugdunum / Lyon)", url: "https://en.wikipedia.org/wiki/Aqueduct_of_the_Gier" },
    },
    {
      speaker: "Your treasurer", is_true: true, subject: "Economics", basis: "knowledge",
      claim: "Householders who pipe the water to their homes pay for it, and their payments help keep the aqueduct in repair.",
      explanation: "True. Vitruvius, the Roman architect, writes that the payments of householders who take water to their houses help maintain the supply. An aqueduct needs repair for as long as the city wants water.",
      source: { title: "Vitruvius, On Architecture, Book VIII, chapter 6", url: "https://cts.perseids.org/read/latinLit/phi1056/phi001/perseus-eng1/8.6.1-8.6.3" },
    },
    {
      speaker: "Demetrius, physician to the lower districts", is_true: false, subject: "Public Health", basis: "knowledge",
      claim: "Water that runs clear and tastes sweet is safe to drink.",
      explanation: "False. Water can look clear and taste sweet and still carry sickness from a nearby drain or cesspit. Roman writers judged water by its look and taste, but also by the health of the people who drank it.",
      source: { title: "Vitruvius, On Architecture, Book VIII" },
    },
    {
      speaker: "Your steward", is_true: false, subject: "", basis: "case_file",
      claim: "The sickness is as bad by the temple wells, up the hill, as it is on Tanners' Row.",
      explanation: "False. The physician's count says 33 of the 41 sick drink from the three wells on Tanners' Row, beside the great drain, and that he has seen little sickness by the temple wells.",
      source: null,
    },
  ],
  gut_call: {
    question: "Before you investigate: what's your instinct?",
    options: [
      { id: "accept", label: "Accept Valerius's offer" },
      { id: "counter", label: "Make a counter-offer" },
      { id: "refuse", label: "Refuse it" },
    ],
  },
  reply: {
    title: "Your reply to Valerius",
    to: "Gaius Valerius Celer",
    prompt:
      "He will read your first few sentences closely. Accept, refuse or counter-offer, and give him your reasons. Tell him, too, what you mean to do about the sickness on Tanners' Row.",
  },
  reveal: {
    title: "What Roman cities actually did",
    body:
      "Deals like Valerius's were real. Across the Roman world, wealthy citizens paid for baths, fountains, aqueducts and other public works, and were honoured for it, often with their names carved on what they had given. Historians call this euergetism; building was among its most prestigious forms, and many such projects ran over budget or were left unfinished.\n\nThe terms of a deal mattered. Vitruvius describes a distribution tank in three compartments: one feeding public basins and fountains, one the baths, and one private houses, whose owners paid for their water and so helped maintain the supply. In Rome, the water commissioner Frontinus complained of water being fraudulently diverted to private users. A benefactor's first claim on the water was exactly the kind of thing a governor needed to get right.\n\nThe sickness is the twist: it may not have needed an aqueduct at all. Wells close to drains and cesspits are easily contaminated, and closing them, or moving waste away from them, is fast and cheap. Many of the strongest answers deal with the sickness this week and with the water supply over years, and treat Valerius's money as a negotiation, not a yes-or-no.",
    further_reading: [
      { title: "Vitruvius, On Architecture, Book VIII, chapter 6", url: "https://cts.perseids.org/read/latinLit/phi1056/phi001/perseus-eng1/8.6.1-8.6.3", note: "The three-way distribution tank." },
      { title: "Frontinus on the water supply of Rome (Rodgers edition, Cambridge)", url: "https://assets.cambridge.org/97805218/32519/excerpt/9780521832519_excerpt.htm", note: "A water commissioner's report, including fraud." },
      { title: "Aqueduct of the Gier, Lyon", url: "https://en.wikipedia.org/wiki/Aqueduct_of_the_Gier", note: "How Roman engineers crossed deep valleys." },
    ],
  },
  cards: [
    { kind: "role", image: { key: "forum", alt: "The forum of a Roman provincial city: a temple front with columns above a paved square." }, direction: "The forum of a Roman provincial city at dusk: a temple front with columns, colonnades either side, a few citizens." },
    { kind: "situation", image: { key: "well", alt: "An old stone well with a wooden windlass and bucket in a crowded street." }, direction: "A stone well with a windlass and bucket in a crowded lower street." },
    { kind: "evidence", image: null, direction: "No picture: the documents are the content." },
    { kind: "constraints", image: { key: "aqueduct-sketch", alt: "An architect's pen sketch of an arched aqueduct crossing a valley." }, direction: "A surveyor's pen sketch of an aqueduct crossing a valley, with a dashed line showing a gentle fall." },
    { kind: "investigation", image: null, direction: "No picture: the questions are the content." },
    { kind: "decision", image: { key: "aqueduct", alt: "A stone aqueduct of tall arches crossing a river valley at sunset." }, direction: "A long stone aqueduct of arches crossing a river valley at sunset." },
  ],
  constraints: [
    { label: "An empty treasury", detail: "The city cannot pay for an aqueduct on its own.", icon: "coins" },
    { label: "A powerful benefactor", detail: "Valerius's money comes with terms, and refusing him has costs too.", icon: "landmark" },
    { label: "Time", detail: "An aqueduct takes years. People are falling ill now.", icon: "hourglass" },
    { label: "A long, difficult route", detail: "The valley must be bridged or the channel must wind around it.", icon: "mountain" },
  ],
  investigation: [
    {
      title: "Roman Water Systems",
      questions: [
        { text: "How did Roman engineers carry water over long distances and across valleys?", priority: "essential" },
        { text: "Once the water arrived, how was it shared out, and who decided?", priority: "essential" },
      ],
    },
    {
      title: "The Sickness",
      questions: [
        { text: "What could explain why the sickness is concentrated on Tanners' Row?", priority: "essential" },
      ],
    },
    {
      title: "Paying for Public Works",
      questions: [
        { text: "How did Roman cities pay for great public works, and what did benefactors expect in return?", priority: "essential" },
        { text: "What goes wrong when a city depends on one rich patron?", priority: "exploratory" },
      ],
    },
    {
      title: "Who Gets the Water",
      questions: [
        { text: "Under each possible answer to Valerius, what happens to the poorest districts?", priority: "exploratory" },
      ],
    },
  ],
  reference: {
    background: `Scenario facts (invented): the wells are low after two dry summers; 33 of 41 sick people drink from three wells on Tanners' Row beside the great drain; wells by the temple, uphill, are low but have little sickness; Valerius offers to fund the whole aqueduct if his name is on the arches and the first water runs to his new baths by the forum; the surveyor says a channel following the hillsides keeps a gentle fall but is nearly twice as long as one crossing the valley on tall bridges.

Verified background:
- Roman towns relied on wells and rainwater cisterns as well as aqueducts. Shallow wells near cesspits, latrines and drains are easily contaminated; closing or protecting them, or moving waste away, reduces illness quickly and cheaply. Roman writers judged water by its source, clarity, taste and the health of those who drank it (Vitruvius, Book VIII); they had no germ theory.
- Aqueducts carried water by gravity in channels that needed a continuous gentle fall; most of a route ran at or below ground level, with arched bridges only where valleys required them. Deep valleys could also be crossed with inverted siphons of pressurised lead pipe (as on the Gier aqueduct to Lyon), at great cost. Following the contours avoids bridges but lengthens the route.
- Vitruvius (Book VIII, ch. 6) describes a distribution tank in three compartments: one for public basins and fountains, one for the baths, one for private houses; householders' payments helped maintain the supply.
- Frontinus, appointed curator of Rome's water by Nerva in AD 97, wrote De aquaeductu, which documents fraudulent diversion of public water to private users and the upkeep the system needed.
- Euergetism: wealthy citizens funded public buildings (including baths, fountains and aqueducts) and spectacles in exchange for honour, commemorated with inscriptions. Building projects were prestigious but often ran over cost or were left unfinished. Its economic scale is debated.
- Roman baths were often public amenities, though some were private; whether Valerius's baths would serve the public is a legitimate question for the response to raise.`,
    core_knowledge:
      "Gravity-fed water supply and the need for continuous fall; contamination of shallow wells near waste; distribution and priorities once water arrives; benefaction as a way of funding public works, and its strings; maintenance as a lasting cost.",
    uncertainties:
      "No costs, flow rates or terrain profile are given, so answers must reason about conditions rather than figures. Whether Valerius's baths are public is not stated. Whether he would accept a counter-offer is unknown.",
    investigation_map:
      "Essential: how water crosses distance and valleys; how it was shared out; why Tanners' Row is sick; how benefaction worked. Exploratory: dependence on one patron; effects on the poorest districts. Economics meets engineering because whoever pays shapes who gets the water; public health meets both because the sickness may have a fix that needs no aqueduct.",
    approaches: [
      { title: "Counter-offer", summary: "Accept his money and his name on the arches, but route the first water to public fountains (as in Vitruvius's distribution tank), with the baths second; close the Tanners' Row wells now.", strengths: "Gets the aqueduct funded while protecting the public supply; uses real Roman practice as leverage.", weaknesses: "He may refuse; negotiations take time.", conditions: "Works if Valerius values honour enough to accept terms." },
      { title: "Accept, and act on the wells", summary: "Accept as offered, arguing his baths serve the public, and deal with the sickness separately.", strengths: "Secures funding fast; baths can be a public good.", weaknesses: "Hands a private citizen first claim on the city's water; sets a precedent.", conditions: "Works if the baths are genuinely public and supply is ample." },
      { title: "Refuse, fix the wells, fund later", summary: "Close contaminated wells, build cisterns and drains now, and fund an aqueduct over time from public money and several donors.", strengths: "Keeps the water under public control; deals with the immediate cause of illness.", weaknesses: "The aqueduct may take many years or never come; may offend the city's most powerful man.", conditions: "Works if demand grows slowly and other funding can be found." },
    ],
    critical_reasoning:
      "A superficial reply says yes or no to Valerius without dealing with the sickness, or treats the aqueduct as the cure for illness. A strong reply separates the urgent problem (contaminated wells on Tanners' Row) from the long-term supply, uses what the city can offer (honour, inscriptions, terms on distribution) to negotiate, and thinks about who controls the water for decades.",
    misconceptions: [
      "That an aqueduct would cure the sickness by itself; the physician's count points at wells beside the drain.",
      "That aqueducts were mostly tall arched bridges; most of a route ran at or below ground.",
      "That a benefactor's gift costs the city nothing; terms, maintenance and precedent all have costs.",
      "That water can run uphill in an open channel.",
    ],
    evidence_expectations:
      "Use of the case file (the physician's count; the surveyor's two routes; the terms of the letter), accurate reference to how Roman water was carried and distributed, and to how public works were funded. Citations welcome, not required.",
    difficulty_guide: {
      easy: "A clear answer to Valerius with a reason, and some step on the sickness or one named risk.",
      moderate: "Compares at least two ways of answering, connects the sickness to the wells, and explains the main trade-off.",
      hard: "Integrates engineering, health and money; considers who controls the water long term, maintenance and precedent; answers the council's strongest objection.",
    },
    fairness_notes:
      "Accepting, refusing and counter-offering can all score highly. Do not reward the counter-offer for being clever if its reasoning is thin, or penalise acceptance if it is well argued. The in-character form of a letter is expected.",
    evaluator_notes: "",
    sources: [
      { title: "Vitruvius, On Architecture, Book VIII, chapter 6 (Morgan translation, Perseus)", note: "Distribution tank in three compartments; household payments help maintain the supply.", url: "https://cts.perseids.org/read/latinLit/phi1056/phi001/perseus-eng1/8.6.1-8.6.3", verified: true, critical: true },
      { title: "R. H. Rodgers (ed.), Frontinus: De Aquaeductu Urbis Romae (Cambridge University Press, 2004)", note: "Frontinus appointed curator aquarum by Nerva in AD 97.", url: "https://assets.cambridge.org/97805218/32519/excerpt/9780521832519_excerpt.htm", verified: true, critical: false },
      { title: "Frontinus, De aquaeductu (Rodgers translation, LacusCurtius)", note: "Water fraudulently diverted by private individuals; water taken secretly.", url: "https://penelope.uchicago.edu/Thayer/E/Roman/Texts/Frontinus/De_Aquis/Rodgers/2**.html", verified: true, critical: true },
      { title: "Citizen-sponsored public works in the Roman East (Binghamton University study guide)", note: "Euergetism: donors funded baths, fountains, aqueducts and more in exchange for honour.", url: "https://bingdev.binghamton.edu/ascholtz/ams365/study_guides/citizen-sponsored_public_works.html", verified: true, critical: true },
      { title: "Aqueduct of the Gier (Lugdunum / Lyon)", note: "Inverted siphons in pressurised lead pipes crossed deep valleys.", url: "https://en.wikipedia.org/wiki/Aqueduct_of_the_Gier", verified: true, critical: false },
    ],
  },
  quality: {
    scores: { intrigue: 5, responsibility: 5, research_depth: 4, integration: 5, reasoning: 5, researchability: 5, clarity: 5, articulation: 5 },
    weaknesses:
      "Still a Roman governor and a water shortage, settings the standard says not to overuse; the challenges that follow should range further. Scored by the AI that wrote it, not yet by a human editor.",
    recommendation: "approved",
    assessed_by: "ai",
  },
  editorial_status: "approved",
  samples: [
    {
      display_name: "Sample",
      title: "Yes to your gift, with the fountains first",
      selected_label: "The Counter-Offer",
      body: `Valerius,

The city accepts your gift gladly, and your family's name will stand on the arches where the road crosses the valley. I ask one change: the water will reach a distribution tank first, as Vitruvius describes, with the public fountains served before the baths and the houses. Your baths will have their share every day. But if a dry summer leaves too little for everyone, the fountains must come first, or the arches that bear your name will be remembered for the wrong reasons.

I also need to tell you that the aqueduct will not end the sickness. Demetrius finds most of the sick drink from the three wells beside the drain on Tanners' Row. I am closing those wells this week and moving the people there onto the temple wells and carts of water, at the city's cost.

The survey says the channel must follow the hillsides to keep its fall, which means years of work. I would rather it were built well than quickly. I hope you will accept these terms. If you will not, the city will build more slowly, but it will build.`,
    },
    {
      display_name: "Sample",
      title: "Thank you, but the water must stay the city's",
      selected_label: "The Refusal",
      body: `Valerius,

Your offer is generous, and I am grateful for it. I must still decline it as written, because I cannot give any citizen the first claim on the city's water. In a dry year, whoever drinks first decides who goes thirsty.

The sickness tells me something else: it is not mainly a shortage. Almost all the sick drink from the wells beside the drain on Tanners' Row. Closing those wells, digging a new drain away from the houses and building cisterns under the public buildings will cost a fraction of an aqueduct and can start this week.

For the aqueduct itself, I will ask the council to fund a survey and the first stretch of channel, and I will invite every family of means, yours first, to give towards it, each to be honoured on the work. If you will give on those terms, your name will be first on the arches. The risk is that it takes longer. I believe it is the smaller risk.`,
    },
    {
      display_name: "Sample",
      title: "Yes, and the baths open to all",
      selected_label: "The Acceptance",
      body: `Valerius,

I accept, and I thank you. The city cannot build this aqueduct without you, and waiting for public money could mean waiting a generation.

Baths are not a luxury for a growing city: they are where most people wash. So I ask only that your baths be open to every citizen at a price the poorest can pay, and that the city's own fountains take what remains, as you offered. On those terms, your water serves the whole city.

The aqueduct will take years, and Demetrius's count shows the sickness cannot wait that long: most of the sick drink from the wells beside the drain on Tanners' Row. Those wells close this week, and the city will carry water to that street until the aqueduct arrives.

I know some on the council will say we are giving a merchant power over the city's water. I will answer that a signed agreement, published in the forum, binds him as much as it honours him.`,
    },
  ],
};
