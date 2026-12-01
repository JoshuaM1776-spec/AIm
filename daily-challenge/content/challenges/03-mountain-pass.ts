import type { ChallengeSeed } from "../types.ts";

export const mountainPass: ChallengeSeed = {
  number: 3,
  slug: "the-mountain-pass",
  title: "The Mountain Pass",
  summary:
    "Three surveyors have each sent you a route for the railway over the mountains. Each one says the other two will ruin the company.",
  subjects: ["Engineering", "Geography", "Logistics"],
  challenge_type: "decide",
  research_minutes: 30,
  scenario_kind: "fictionalized_historical",
  scenario_note:
    "A fictional Alpine-style region in the 1870s. The valleys, company, people and figures are invented; the engineering choices, and the history they echo, are real.",
  role: {
    title: "The Chief Engineer",
    body:
      "A new railway company has hired you to join two prosperous valleys divided by a mountain range. The investors meet in a week, and they want one route, with your name behind it.",
  },
  situation:
    "Today, goods cross the range by mule over a high pass that snow closes for months each winter. Your three surveyors have spent the summer on the mountain. Their estimates are on your desk, along with a letter from the chairman of the investors, and the logbook of the man who keeps the pass.",
  final_task:
    "Recommend one route to the investors and defend it against the other two, including how it copes with winter, gradient, cost and time.",
  expectations: {
    easy: "Pick a route and give the investors your main reason, plus the biggest risk.",
    moderate: "Compare all three routes on what matters most to a railway, and explain why yours wins despite its weakness.",
    hard: "Test the surveyors' claims against how real mountain railways work, plan for what nobody knows (the rock, the snow, the traffic), and answer the chairman's demands directly.",
  },
  evidence: [
    {
      kind: "table",
      title: "The three routes, as the surveyors estimate them",
      source: "From the surveyors' reports",
      body: "Costs are relative to the High Line. Every surveyor admits his figures could be wrong; the tunnel's could be wrong by the most.",
      table: {
        columns: ["Route", "Length", "Steepest gradient", "Highest point", "Years to build", "Cost"],
        rows: [
          ["The High Line, over the pass", "34 miles", "1 in 25", "5,100 ft", "3", "1"],
          ["The Base Tunnel, 9 miles under the pass", "31 miles", "1 in 70", "3,200 ft", "9 to 11", "about 4"],
          ["The Gorge Line, around the range", "72 miles", "1 in 100", "1,900 ft", "4", "about 1.6"],
        ],
      },
      is_fictional: true,
    },
    {
      kind: "letter",
      title: "A letter from the chairman",
      source: "Sir Arthur Penrose, chairman of the investors",
      body:
        "My dear sir,\n\nThe board will not wait a decade for its first dividend, nor will it build a railway that sleeps all winter. I trust your recommendation will spare us both.\n\nPenrose",
      is_fictional: true,
    },
    {
      kind: "log",
      title: "The pass-keeper's log",
      source: "Kept at the hospice at the top of the pass",
      body:
        "Days the pass road was closed by snow, by winter:\n1869–70: 118 days\n1870–71: 131 days\n1871–72: 97 days\n1872–73: 142 days\n1873–74: 125 days\n\nAvalanches crossed the road below the hospice in four of those five winters.",
      is_fictional: true,
    },
  ],
  council: [
    {
      speaker: "Your assistant engineer", is_true: true, subject: "Engineering", basis: "knowledge",
      claim: "On a climb as steep as 1 in 25, a heavy train needs extra engines and can carry far less than on gentler ground.",
      explanation: "True. Ordinary railways climb by the friction of wheel on rail. Freight lines are preferably kept below about 1 in 70, and a 1 in 25 climb is very steep for a main line: heavy trains need extra locomotives, and the line carries less.",
      source: null,
    },
    {
      speaker: "Sir Arthur Penrose, your chairman", is_true: false, subject: "Engineering", basis: "knowledge",
      claim: "Once the boring starts, a long tunnel advances at a steady pace. We can rely on the engineers' timetable.",
      explanation: "False. Long tunnels meet rock no survey can fully predict: water bursting in, heat, bad air and collapses. The first Gotthard tunnel took ten years, from 1872 to 1882, and cost the lives of roughly 170 to 200 workers.",
      source: null,
    },
    {
      speaker: "The district surveyor", is_true: true, subject: "Geography", basis: "knowledge",
      claim: "A line low in a gorge escapes the winter snow, but it has dangers of its own: spring floods and falling rock.",
      explanation: "True. High lines face snow and avalanches; gorge routes trade those for floods when the snow melts, and rockfall from the walls above.",
      source: null,
    },
    {
      speaker: "The pass-keeper", is_true: false, subject: "", basis: "case_file",
      claim: "In each of the last five winters, the pass road was closed for fewer than 100 days.",
      explanation: "False. The pass-keeper's log shows the road closed for between 97 and 142 days each winter.",
      source: null,
    },
  ],
  gut_call: {
    question: "Before you investigate: which route does your instinct favour?",
    options: [
      { id: "high-line", label: "The High Line" },
      { id: "tunnel", label: "The Base Tunnel" },
      { id: "gorge", label: "The Gorge Line" },
    ],
  },
  reply: {
    title: "Your recommendation to the investors",
    to: "Sir Arthur Penrose and the board",
    prompt:
      "The chairman stops reading if your first paragraph doesn't name a route and say why. Then show the board you've weighed the other two, and be straight about the risks. He has told you what he won't accept.",
  },
  reveal: {
    title: "How the Alps were actually crossed",
    body:
      "Your chairman wanted the impossible: a line open within a decade that never closes in winter. The real Alpine railways show why that was hard.\n\nThe Fréjus (Mont Cenis) tunnel, about 13.7 km, took from 1857 to 1871 to build. While it was dug, a temporary railway ran over the pass itself, from 1868 to 1871: the Mont Cenis Pass Railway, which used John Fell's centre-rail system to climb gradients as steep as 1 in 12. It closed the day before the tunnel line opened. In other words, the real answer was a phased one.\n\nThe Gotthard tunnel, about 15 km, was built from 1872 to 1882 and was then the world's longest rail tunnel; roughly 170 to 200 workers died building it. Its approaches gain height with spiral tunnels rather than steep gradients. That matters for your High Line: ordinary railways depend on the grip of wheel on rail, so main lines are usually kept far gentler than 1 in 25. Freight lines are preferably kept below about 1.5%, and only a handful of standard-gauge main lines go beyond about 4%. Steeper climbs need racks or a centre rail, and they are slow.\n\nA century later the problem was solved again, deeper: the Gotthard Base Tunnel, about 57 km long, opened in 2016.",
    further_reading: [
      { title: "Mont Cenis Pass Railway", url: "https://en.wikipedia.org/wiki/Mont_Cenis_Pass_Railway", note: "The temporary railway over the pass, 1868 to 1871." },
      { title: "Encyclopaedia Britannica: Saint Gotthard Tunnel", url: "https://www.britannica.com/place/Saint-Gotthard-Tunnel-railway-tunnel-Switzerland", note: "Built 1872 to 1882." },
      { title: "List of steepest gradients on adhesion railways", url: "https://en.wikipedia.org/wiki/List_of_steepest_gradients_on_adhesion_railways", note: "Why 1 in 25 is steep for a railway." },
    ],
  },
  cards: [
    { kind: "role", image: { key: "survey", alt: "A surveyor's theodolite on a tripod beside rolled maps." }, direction: "A surveyor's theodolite on a tripod with rolled maps, mountain slopes behind." },
    { kind: "situation", image: { key: "pass", alt: "A road zig-zagging up a steep mountainside to a high pass." }, direction: "A road zig-zagging up to a high pass, with a mule train at the bottom." },
    { kind: "evidence", image: null, direction: "No picture: the documents are the content." },
    { kind: "constraints", image: { key: "avalanche", alt: "Snow-covered slopes above a narrow track, with an avalanche path cut through the forest." }, direction: "Snowy slopes with an avalanche path cut through pine forest, and a snow shed over a track." },
    { kind: "investigation", image: null, direction: "No picture: the questions are the content." },
    { kind: "decision", image: { key: "pass", alt: "A road zig-zagging up a steep mountainside to a high pass." }, direction: "The pass road from further back, at dusk." },
  ],
  constraints: [
    { label: "Investors who won't wait", detail: "The chairman wants earnings within ten years, and a line that runs all winter.", icon: "coins" },
    { label: "Winter on the mountain", detail: "The pass road has closed for three to five months every year.", icon: "snowflake" },
    { label: "What the rock hides", detail: "Nobody knows what a tunnel would meet inside the mountain.", icon: "pickaxe" },
    { label: "How steep a train can climb", detail: "A railway is not a road; its locomotives have limits.", icon: "trending-up" },
  ],
  investigation: [
    {
      title: "Railways and Gradients",
      questions: [
        { text: "How steep can an ordinary railway climb, and how have engineers gained height in the mountains?", priority: "essential" },
        { text: "What happens to a railway's loads and costs on a 1 in 25 climb?", priority: "exploratory" },
      ],
    },
    {
      title: "Tunnels",
      questions: [
        { text: "What made long Alpine tunnels so slow, costly and dangerous to build?", priority: "essential" },
      ],
    },
    {
      title: "Winter and Water",
      questions: [
        { text: "How do snow, avalanches and spring floods threaten each route, and what can be done about them?", priority: "essential" },
      ],
    },
    {
      title: "The Investors' Problem",
      questions: [
        { text: "Is there a way to give the chairman most of what he wants, if not all of it?", priority: "exploratory" },
      ],
    },
  ],
  reference: {
    background: `Scenario facts (invented): High Line 34 miles, steepest 1 in 25 (4%), highest 5,100 ft, 3 years, cost 1; Base Tunnel 31 miles including a 9-mile tunnel, steepest 1 in 70, highest 3,200 ft, 9 to 11 years, cost about 4 (most uncertain); Gorge Line 72 miles, 1 in 100, highest 1,900 ft, 4 years, cost about 1.6. The pass road closed 97 to 142 days each winter over five winters, with avalanches below the hospice in four of five. The chairman wants earnings within ten years and a line that runs all winter: no single route clearly satisfies both, which invites phasing or a reasoned trade-off.

Verified background:
- Adhesion railways rely on friction between wheel and rail. Freight lines are preferably kept below about 1.5%; few standard-gauge main lines exceed about 4 to 6%; the steepest adhesion railways reach about 11%. Steeper climbs use rack railways (the Abt system was limited to about 25% in the 19th century; Pilatus reaches 48%) or Fell's centre rail. A 1 in 25 (4%) climb is very steep for a main line: heavier trains need extra locomotives, and capacity falls.
- Engineers gain height with longer routes along valley sides, horseshoe curves, spiral tunnels (as on the Gotthard approaches) and switchbacks.
- Fréjus (Mont Cenis) tunnel: about 13.7 km, built 1857 to 1871. The Mont Cenis Pass Railway ran over the pass from 1868 to 1871 as a temporary link, using the Fell centre-rail system on gradients up to 1 in 12, and closed when the tunnel line opened.
- Gotthard tunnel: about 15 km, built 1872 to 1882, then the world's longest rail tunnel; roughly 170 to 200 workers died. Long tunnels faced unknown geology, water inrushes, heat and ventilation problems.
- The Gotthard Base Tunnel, about 57 km, opened in 2016.
- Winter: high lines face snow and avalanches; snow sheds and barriers help but closures can still occur. Gorge routes face spring floods and rockfall.`,
    core_knowledge:
      "Adhesion limits and ruling gradients; ways of gaining height; why long tunnels were slow and risky; winter reliability; building cost versus operating cost; phasing.",
    uncertainties:
      "Tunnel geology, cost and time; future traffic; how much snow sheds would reduce winter closures; flood risk in the gorge. The surveyors' figures are estimates.",
    investigation_map:
      "Essential: real gradient limits; tunnel difficulties; winter and floods. Exploratory: what a 4% climb does to loads and costs; satisfying the chairman partly. Engineering meets logistics because the steepest route is cheapest to build but costliest to run; geography constrains both.",
    approaches: [
      { title: "Gorge Line", summary: "Gentle, quick and predictable to build; defend it against floods and rockfall.", strengths: "Meets the ten-year limit and runs in winter; ordinary locomotives.", weaknesses: "Twice as long forever; flood defences needed.", conditions: "Works if flood protection is affordable." },
      { title: "Phased: a line now, the tunnel later", summary: "Open the Gorge or High Line first to earn revenue, and plan the base tunnel when traffic justifies it (as with Mont Cenis).", strengths: "Earns early; proves demand; mirrors real history.", weaknesses: "Duplication; the tunnel may never be funded.", conditions: "Works if profits are set aside for the later stage." },
      { title: "Base Tunnel", summary: "Accept the long build for the best line, raising more patient capital.", strengths: "Gentle, short, all-winter; lowest running costs.", weaknesses: "Fails the chairman's ten-year demand; huge cost and geology risk.", conditions: "Only if investors can be persuaded or replaced." },
      { title: "High Line with snow sheds", summary: "Cheapest and fastest; protect the worst slopes.", strengths: "Opens in three years.", weaknesses: "1 in 25 is beyond normal main-line practice; winter closures likely; low capacity.", conditions: "Works only for light traffic, with extra locomotives." },
    ],
    critical_reasoning:
      "A weak answer compares the routes by length or cost alone, or accepts the surveyors' figures uncritically. A strong answer recognises that 1 in 25 is steep for a railway, uses the pass-keeper's log to judge winter risk, treats the tunnel's figures as the most uncertain, distinguishes building from running costs, and responds to the chairman's two demands, perhaps by phasing.",
    misconceptions: [
      "That trains can climb gradients like roads.",
      "That a tunnel's cost and time can be known before the rock is.",
      "Comparing routes only by length or building cost.",
      "That snow sheds make a high line fully reliable.",
    ],
    evidence_expectations:
      "Use of the table, the chairman's letter and the pass-keeper's log; reference to real railway practice (ruling gradients, rack or Fell systems, spiral tunnels, snow sheds) and Alpine tunnels.",
    difficulty_guide: {
      easy: "A route and a clear reason, with its main risk.",
      moderate: "Compares all three on gradient, winter, cost and time, and explains the trade-off.",
      hard: "Tests the surveyors' claims against real practice, handles uncertainty, considers phasing, and answers the chairman's demands.",
    },
    fairness_notes:
      "Any route, or a phased plan, can be well defended. Exact historical figures are not required; correct clear physical errors such as ordinary trains climbing very steep grades easily.",
    evaluator_notes: "",
    sources: [
      { title: "List of steepest gradients on adhesion railways", note: "Freight lines preferably below 1.5%; steepest adhesion railways around 11%.", url: "https://en.wikipedia.org/wiki/List_of_steepest_gradients_on_adhesion_railways", verified: true, critical: true },
      { title: "Mont Cenis Pass Railway", note: "Temporary railway over the pass 1868 to 1871, Fell centre rail, 1 in 12.", url: "https://en.wikipedia.org/wiki/Mont_Cenis_Pass_Railway", verified: true, critical: true },
      { title: "Encyclopaedia Britannica: Saint Gotthard Tunnel", note: "Built 1872 to 1882, about 15 km.", url: "https://www.britannica.com/place/Saint-Gotthard-Tunnel-railway-tunnel-Switzerland", verified: true, critical: true },
      { title: "Encyclopaedia Britannica: Mount Cenis Tunnel", note: "Fréjus / Mont Cenis tunnel, about 13.7 km, 1857 to 1871.", url: "https://www.britannica.com/topic/Mount-Cenis-Tunnel", verified: true, critical: false },
      { title: "Pilatus Railway: technical details", note: "Rack railway, 48%; Abt rack limited to 25% at the time.", url: "https://pilatus.ch/en/discover/cogwheel-railway/technical-details", verified: true, critical: false },
      { title: "UIC: the Gotthard Base Tunnel inaugurated", note: "Opened 1 June 2016, about 57 km.", url: "https://uic.org/com/enews/nr/502/article/the-world-s-longest-and-deepest-railway-tunnel-officially-inaugurated-in", verified: true, critical: false },
    ],
  },
  quality: {
    scores: { intrigue: 5, responsibility: 5, research_depth: 5, integration: 4, reasoning: 5, researchability: 5, clarity: 5, articulation: 4 },
    weaknesses:
      "Another infrastructure decision; the next challenges should vary the type of work. Scored by the AI that wrote it, not yet by a human editor.",
    recommendation: "approved",
    assessed_by: "ai",
  },
  editorial_status: "approved",
  samples: [
    {
      display_name: "Sample",
      title: "The Gorge Line, and a railway that never sleeps",
      selected_label: "The Gorge",
      body: `Sir Arthur, gentlemen,

I recommend the Gorge Line. It is the only route that meets both of your conditions: earnings within ten years, and trains that run all winter.

It is twice as long as the others, and I will not pretend otherwise. But its gentlest gradient, 1 in 100, lets ordinary locomotives haul full trains, and its highest point is below the snows that closed the pass for 97 to 142 days in each of the last five winters. Spring floods are a known enemy with known answers: embankments above the highest flood marks and bridges built for them.

The High Line opens sooner but climbs at 1 in 25, steeper than almost any main line in Europe; every heavy train would need a second engine, and the pass-keeper's log says the snow would close it too. The tunnel is the finest line on paper, but it would take a decade before the rock is even known.

If traffic grows as we hope, the Gorge Line's earnings can pay for a tunnel later.`,
    },
    {
      display_name: "Sample",
      title: "Climb now, tunnel later, as Mont Cenis did",
      selected_label: "Phased",
      body: `Gentlemen,

I recommend we open the High Line within three years and begin the base tunnel as soon as its earnings allow.

No single route gives you everything. The tunnel is the railway you want, but not within ten years. The Gorge Line runs in winter but doubles every journey forever. The High Line is cheap and quick, but its 1 in 25 climb will need extra engines, and snow will close it for part of every winter, perhaps less with snow sheds over the worst avalanche paths.

This is how the Mont Cenis crossing was made: a temporary railway ran over the pass while the tunnel was dug beneath it. I propose we set aside a fixed share of every year's profit for the tunnel from the first day, so it is not a promise that quietly disappears.

The risk I am asking you to accept is a railway that pauses in the worst weeks of winter for its first decade. In exchange you have earnings in three years and a proven traffic to borrow against.`,
    },
    {
      display_name: "Sample",
      title: "Build the tunnel, and find patient money",
      selected_label: "The Tunnel",
      body: `Sir Arthur,

I recommend the Base Tunnel, knowing it breaks your first condition, and I will show why I think the board should change it.

The other two lines are cheaper because they move their costs into the future. The High Line's 1 in 25 climb means two engines on every heavy train and a pass that has closed for three to five months every winter; snow sheds will help but will not end it. The Gorge Line adds forty miles to every ton we carry, for as long as the railway exists. A tunnel's gentle 1 in 70 gradient and a summit below the snow give the cheapest railway to run and one that never sleeps.

The danger is real. Nobody knows the rock, and the Gotthard took ten years and the lives of many workers. I would bore test holes from both ends before any money is committed, and raise part of the capital from governments on both sides of the range, who will gain most from a line that never closes.`,
    },
  ],
};
