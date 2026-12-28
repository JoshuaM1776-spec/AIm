// Aim Daily: the days, autumn and winter. (The shape of a day is described in days-1.js.)
(self.AimDays ||= []).push(
{
  id: "count", season: "autumn", title: "Counting the harvest", who: "bridie", subject: "Estimating", slot: "stores",
  teaser: "The harvest is in. Now somebody has to work out if it's enough.",
  scene: [
    "The last cart is in. The barn doors are open and the grain is in a heap taller than Kit, who has been told to stop climbing it.",
    "“So,” says Bridie. “Nobody's coming through that pass until spring. 212 of us, six months. Is that enough or isn't it?” She's asking lightly, and nobody else in the barn is saying anything."
  ],
  echo: [
    { if: "fields=rotation", text: "It isn't the tallest heap of wheat she's ever had, but there's barley and a mountain of turnips beside it, and the clover field is ready for next year." },
    { if: "fields=wheat", text: "The wheat came up thin and pale in two of the four fields. She said it would come up. She didn't say how far.", effects: { food: -2 } },
    { if: "fields=fallow", text: "Two fields' worth is a small heap. But the rested ground is dark and soft, and she keeps mentioning next year." },
    { if: "bridge=rope", text: "It all came over the rope bridge in sacks, on backs, and some of it was left standing in the fields.", effects: { food: -1 } }
  ],
  topics: [
    { name: "Working it out roughly", q: "How do you estimate something big?",
      primer: "Break it into parts you can guess well, then multiply. People × food per day × days. You don't need to be exact. If each guess is close, the answer will usually be close enough to act on, and writing the steps down lets someone else spot a bad one.",
      search: "Fermi estimation explained examples", read: ["Fermi problem", "Fermi_problem"] },
    { name: "What a person eats", q: "How much grain keeps one person going for a day?",
      primer: "Dry grain carries about 3,400 kilocalories a kilogram. An adult doing ordinary work needs something like 2,000 to 2,500 a day. Half a kilo of grain is about 1,700, so it's the bulk of a day's food, with vegetables, milk and cheese making up the rest.",
      search: "how many calories does a person need per day staple grain", read: ["Food energy", "Food_energy"] },
    { name: "Rationing", q: "Why start saving before you're short?",
      primer: "A small cut early does the same work as a big one late. If you're 10% short over six months, eating 10% less from the first day covers it. Wait until halfway and you'd have to cut by 20%; wait until the last month and it's 60%.",
      search: "how rationing worked in world war 2 britain", read: ["Rationing", "Rationing"] }
  ],
  test: { kind: "number", q: "How many kilograms of grain does the valley need?", givens: ["212 people", "Half a kilogram each a day", "180 days until the pass opens"], answer: 19080, unit: "kg", tol: 0.02,
    method: "212 × 0.5 = 106 kg a day. 106 × 180 = 19,080 kg, about nineteen tonnes. Bridie measures the heap: it's a little under that.", gain: { food: 1 },
    vary: pick => { const d = pick([150, 160, 170, 200]); return { givens: ["212 people", "Half a kilogram each a day", `${d} days until the pass opens`], answer: 106 * d,
      method: `212 × 0.5 = 106 kg a day. 106 × ${d} = ${(106 * d).toLocaleString("en-US")} kg. Bridie measures the heap: it's a little under that.` }; } },
  decide: { q: "It's close, and a little short. What now?", options: [
    { id: "ration", label: "Everyone eats slightly less, from today", detail: "One spoonful in ten. Easy now, and you'd have to explain why.", effects: { food: 2, people: -1 },
      outcome: "You stand on a cart and do the sum out loud. There's grumbling, but nobody can find a mistake in it. June has the children check." },
    { id: "flock", label: "Bring some of the flock to the table", detail: "Meat now, and fewer mouths eating hay. Fewer lambs in spring.", effects: { food: 1, people: 1 },
      outcome: "Forty sheep fewer. There's a feast, then a great deal of salting. The herders are quiet about it for a week.",
      alts: [{ if: "meadow=open", text: "With the meadow worn out, there wasn't hay for those sheep anyway.", effects: { food: 1 } }] },
    { id: "pool", label: "Ask every house what it has", detail: "Put it all on one list. You'll find more than you think, if people trust you.", effects: { food: 2, people: 1, power: -1 },
      outcome: "It takes a week. Behind various flours, under various beds, there turns out to be another half tonne. The list goes up in the hall, and everybody reads everybody else's line.",
      alts: [{ if: "people<4", text: "Two houses say they have nothing, and everyone knows they do.", effects: { food: -1 } }] }
  ] },
  lesson: "People × amount × days is enough to run a valley on. The other half of it is time: the earlier you notice you're short, the smaller the cut has to be."
},
{
  id: "granary", season: "autumn", title: "Something in the barn", who: "tomas", subject: "Storage", slot: "granary",
  teaser: "Nineteen tonnes of grain, one leaky barn, and a noise at night.",
  scene: [
    "The grain is counted. Now it has to still be there in March. Tomas has been sleeping in the barn, and he's heard scratching.",
    "“That's one thing,” he says. “Here's the other.” He pushes his arm into the heap up to the shoulder. “It's warm in there. Should it be warm?”"
  ],
  topics: [
    { name: "Damp grain", q: "Why does a heap of damp grain heat itself up?",
      primer: "Grain is alive. It breathes slowly, giving off heat and water, and so does any mold on it. If it's damp both speed up, the heat and moisture can't get out of the heap, and that speeds them up again. Below about 14% water, everything nearly stops.",
      search: "why stored grain heats up moisture mold", read: ["Grain storage", "Granary"] },
    { name: "Telling dry from damp", q: "How can you check grain without instruments?",
      primer: "Bite it. Dry grain is hard and cracks cleanly. Damp grain dents or squashes. You can also shake some in a dry jar with a little dry salt: if the salt clumps and sticks to the glass, the grain is too wet to store.",
      search: "how to test grain moisture at home salt jar bite test", read: ["Grain drying", "Grain_drying"] },
    { name: "Mushrooms made of stone", q: "Why do old barns stand on stone mushrooms?",
      primer: "They're called staddle stones. A rat can climb the leg, but can't get around the overhanging cap. Raising the floor also lets air move underneath and keeps the grain away from damp ground.",
      search: "staddle stones granary how they keep rats out", read: ["Staddle stones", "Staddle_stones"] }
  ],
  test: { kind: "pick", q: "Four sacks came in today. Which is ready to store?",
    options: [
      { t: "The one whose grains crack cleanly between your teeth", ok: true },
      { t: "The one that dents but doesn't break", note: "That's still damp inside. It needs more days in the sun." },
      { t: "The one that feels pleasantly warm in the middle", note: "Warm in the middle means something is living in there and doing well." },
      { t: "The one that smells sweet and earthy", note: "That smell is mold getting started." }
    ],
    method: "A clean crack means it's dry enough, about 14% water or less. The rest goes back out in thin layers to be raked in the sun.", gain: { food: 1 } },
  decide: { q: "And the scratching?", options: [
    { id: "staddle", label: "Build a granary on stone mushrooms", detail: "Proper, and permanent. Tomas needs every pair of hands for two weeks.", effects: { food: 2, people: -1 },
      outcome: "It stands on nine stone mushrooms, looking like something from a story. On the first night Tomas watches a rat climb a leg, look up at the overhang, and leave." },
    { id: "jars", label: "Seal it in clay jars", detail: "No air gets in, so weevils can't live, and rats can't gnaw through. It takes fuel to fire that many jars.", effects: { food: 2, power: -1 },
      outcome: "Three hundred jars, sealed with wax. The insects inside use up the air and stop. Opening one each week becomes a small ceremony." },
    { id: "cats", label: "Leave it in the barn, and bring in cats", detail: "Free, and starts tonight. They won't do anything about the damp.", effects: { food: 1, people: 1 },
      outcome: "Seven cats and a rota for turning the heap. The scratching stops. The rota mostly happens. The school has named all the cats." }
  ] },
  lesson: "Stored food has two enemies: things that eat it, and water. Get it dry first, because dryness deals with most of the first kind too."
},
{
  id: "cabbage", season: "autumn", title: "Twelve hundred cabbages", who: "ines", subject: "Food science", slot: "larder",
  teaser: "There are twelve hundred cabbages, and Ines is worried about scurvy.",
  scene: [
    "The cabbages have come in. All of them. They're in the hall, the school and Ines's waiting room.",
    "“Good,” she says, climbing over some. “By February there won't be a fresh green thing in this valley, and I don't intend to see a single case of scurvy. These need to last.”"
  ],
  echo: [{ if: "garden=frames", text: "They're enormous. Six weeks' head start behind glass turned out to matter." }, { if: "garden=homes", text: "Every household has brought its own, and there's a quiet competition about size." }],
  topics: [
    { name: "Scurvy", q: "What went wrong with sailors after a few months at sea?",
      primer: "Without vitamin C the body can't repair itself: gums bleed, old wounds open, people weaken and die. It was once the biggest killer of sailors on long voyages. Captain Cook carried barrels of sauerkraut, and lost remarkably few men to it.",
      search: "scurvy vitamin C sailors history Captain Cook sauerkraut", read: ["Scurvy", "Scurvy"] },
    { name: "Helpful bacteria", q: "How can bacteria stop food going bad?",
      primer: "Some bacteria already on a cabbage leaf turn its sugar into lactic acid. As things get sour, the kinds that rot food and make you ill can't live there. Salt gives the right ones a head start, and keeping air out finishes the job.",
      search: "how sauerkraut fermentation works lactic acid bacteria", read: ["Sauerkraut", "Sauerkraut"] },
    { name: "How much salt", q: "Why weigh the salt?",
      primer: "About 2% of the cabbage's weight is usual: 20 grams for each kilogram. Much less and the wrong things may grow. Much more and nothing will, including what you want. The salt also draws water out of the leaves, and that makes the brine that covers them.",
      search: "how to make sauerkraut 2 percent salt by weight", read: ["Fermentation in food processing", "Fermentation_in_food_processing"] }
  ],
  test: { kind: "order", q: "Put Ines's sauerkraut in order, first step at the top.",
    items: ["Shred the cabbage", "Weigh it and add 2% salt", "Squeeze until it gives up its water", "Press it down until the brine covers it", "Wait a few weeks for it to sour", "Move it somewhere cold"],
    method: "Shred, salt, squeeze, cover, wait, chill. The salt draws out the water that covers the cabbage and keeps the air away.", gain: { food: 1 } },
  decide: { q: "How should the rest be kept?", options: [
    { id: "crocks", label: "Ferment all of it", detail: "Keeps its vitamin C right through winter. The hall will smell.", effects: { food: 1, people: 1 },
      outcome: "Thirty crocks along the wall, muttering to themselves. The smell is remarkable. In February, nobody's gums bleed." },
    { id: "clamp", label: "Bury them in straw and earth", detail: "Costs nothing, and they stay cabbages. You'll lose some to frost and slugs.", effects: { food: 2, people: -1 },
      outcome: "A long, low mound, like something asleep. Every week in winter somebody digs into the end of it with frozen hands, and usually finds a cabbage." },
    { id: "dried", label: "Slice and dry them by the stove", detail: "Light, small and easy to store. Heat destroys a lot of the vitamin C, and uses fuel.", effects: { food: 2, power: -1 },
      outcome: "Strings of it hang over every stove in the valley like bunting. It makes a decent soup. Ines hands out rosehip syrup as well, to be safe." }
  ] },
  lesson: "Fermenting is farming bacteria: salt and no air favor the ones that make acid, and the acid keeps out the ones that would spoil the food."
},
{
  id: "timber", season: "autumn", title: "The height of a tree", who: "tomas", subject: "Geometry", slot: "timber",
  teaser: "Tomas needs a very long beam and doesn't want to cut down the wrong tree.",
  scene: [
    "The main beam in the hall roof has a crack you can put your hand in. It has to be replaced before the snow sits on it. Tomas needs a tree at least twenty meters tall, and he's standing under a big one, looking up.",
    "“I can climb it and drop a string,” he says. “Or you can tell me something clever. I'd rather you told me something clever.”"
  ],
  topics: [
    { name: "Matching triangles", q: "How can a stick tell you the height of a tree?",
      primer: "At any one moment the sun hits everything at the same angle. So a stick and its shadow make the same shape of triangle as the tree and its shadow, only smaller. If the tree's shadow is thirty times the stick's, the tree is thirty times the stick.",
      search: "measure tree height using shadow similar triangles", read: ["Similarity (geometry)", "Similarity_(geometry)"] },
    { name: "Crowded trees", q: "How can cutting trees down help a forest?",
      primer: "Trees packed close together all grow tall, thin and weak, racing for the same light. Take out some and the rest put on girth and stand up better to wind and snow. Foresters call it thinning.",
      search: "forest thinning explained why foresters cut trees", read: ["Thinning", "Thinning"] },
    { name: "Trees that grow back", q: "What happens when you cut a hazel to a stump?",
      primer: "Many broadleaved trees, like hazel, ash, chestnut and oak, send up a ring of new shoots from the stump. Cut a patch every several years and you get poles forever from the same living roots. It's called coppicing. Most conifers simply die.",
      search: "coppicing explained hazel woodland", read: ["Coppicing", "Coppicing"] }
  ],
  test: { kind: "number", q: "How tall is the tree?", givens: ["A 1-meter stick casts a shadow 1.5 meters long.", "At the same moment, the tree's shadow is 33 meters long."], answer: 22, unit: "meters", tol: 0.02,
    method: "The shadow is 1.5 times the height for the stick, so it is for the tree. 33 ÷ 1.5 = 22 meters. Tall enough.", gain: { people: 1 },
    vary: pick => { const [s, l, a] = pick([[1.2, 30, 25], [2, 48, 24], [1.6, 36.8, 23], [0.8, 20.8, 26]]); return { givens: [`A 1-meter stick casts a shadow ${s} meters long.`, `At the same moment, the tree's shadow is ${l} meters long.`], answer: a,
      method: `The shadow is ${s} times the height for the stick, so it is for the tree. ${l} ÷ ${s} = ${a} meters. Tall enough.` }; } },
  decide: { q: "The hall needs its beam, and everyone needs firewood. How should you cut?", options: [
    { id: "old", label: "Take the big old tree for everything", detail: "One tree, one day. It's been there for three hundred years.", effects: { power: 2, people: -1 },
      outcome: "It takes a morning to cut and most of a minute to fall. The hall has its beam and the valley has a month of firewood. Per counts the rings until it gets dark." },
    { id: "thin", label: "One beam, and thin the crowded ones", detail: "More walking and more work. The forest will be better for it.", effects: { power: 1, people: 1 },
      outcome: "Tomas marks a hundred thin trees with chalk and takes them out one by one. Light gets to the forest floor for the first time in years." },
    { id: "coppice", label: "One beam, and coppice the hazel", detail: "Cut the hazel by the stream to stumps. It'll be back.", effects: { power: 1, water: 1 },
      outcome: "It looks like a disaster: a slope of stumps. Per tells everyone to wait. By next summer each one will have a head of new shoots as tall as Kit." }
  ] },
  lesson: "When two triangles have the same angles, their sides are in the same proportion. That's enough to measure a tree, a tower or a mountain without leaving the ground."
},
{
  id: "strip", season: "autumn", title: "One true sign", who: "june", subject: "Logic", slot: "strip",
  teaser: "Two families, one strip of land, and three notes from a man who liked puzzles.",
  scene: [
    "The Renshaws and the Abbots both say the strip between their fields is theirs, and they've been saying it since before June was born. The old schoolmaster buried a boundary stone there to settle it, then died without telling anyone where.",
    "He did leave three notes, pinned to three things, and a line in the school register: “Exactly one of my notes is true.” June says that sounds like him."
  ],
  topics: [
    { name: "Suppose it's true", q: "How do you find an answer when you can't trust the clues?",
      primer: "Take each possibility in turn and pretend it's so. Then check everything else against it. If it leads to a contradiction, cross it off. When only one possibility survives, that's your answer, even if you never saw it directly.",
      search: "logic puzzles proof by contradiction explained", read: ["Proof by contradiction", "Proof_by_contradiction"] },
    { name: "True and false together", q: "What makes a statement false?",
      primer: "“It's not under the ash” is false only if it is under the ash. Turning a statement around like that is called negation, and doing it carefully is most of what logic puzzles ask. Two statements that are exact opposites can never both be true, or both be false.",
      search: "negation in logic explained simple", read: ["Negation", "Negation"] },
    { name: "Knights and knaves", q: "What can you learn from someone who might be lying?",
      primer: "In these puzzles, some people always tell the truth and others always lie, and one good question can sort them out. Raymond Smullyan wrote whole books of them. The trick is to ask what each kind of person would say, not whether you believe them.",
      search: "knights and knaves puzzle explained", read: ["Knights and Knaves", "Knights_and_Knaves"] }
  ],
  test: { kind: "pick", q: "Exactly one of these notes is true. Where's the stone?", givens: ["On the gate: “The stone is under this gate.”", "On the ash tree: “The stone is not under this tree.”", "On the trough: “The stone is not under the gate.”"],
    options: [
      { t: "Under the ash tree", ok: true },
      { t: "Under the gate", note: "Then the gate's note is true, and so is the ash tree's. That's two." },
      { t: "Under the trough", note: "Then the ash tree's note is true, and so is the trough's. That's two." },
      { t: "There isn't enough to tell", note: "Try each place in turn and count how many notes would be true." }
    ],
    method: "If it's under the ash, the gate's note is false, the ash's is false, and only the trough's is true. That's exactly one. Kit digs, and there it is, with a second note saying “Well done.”", gain: { people: 1 } },
  decide: { q: "The stone puts the line down the middle, which pleases nobody. What do you do with the strip?", options: [
    { id: "orchard", label: "Plant it as an orchard for both", detail: "Neither family gets it. Both get apples, and have to pick them together.", effects: { food: 1, people: 1 },
      outcome: "The first planting day is very quiet. By the fourth row an Abbot is telling a Renshaw she's holding the spade wrong, and it's nearly friendly." },
    { id: "wall", label: "Build a wall on the line", detail: "Clear, fair and finished. Nobody has to like anybody.", effects: { people: 2, power: -1 },
      outcome: "It's a good wall. Each family builds half, and each half is slightly better than the other, depending on whom you ask." },
    { id: "council", label: "It belongs to the valley now", detail: "If they can't share it, neither has it. The school gets a garden.", effects: { food: 2, people: -1 },
      outcome: "Both families are furious, for once at the same person. The school grows potatoes in it. Around October a Renshaw child brings a spade." }
  ] },
  lesson: "You can find the truth without knowing whom to believe: suppose each answer in turn, and keep the one that doesn't contradict itself."
},
{
  id: "slope", season: "autumn", title: "Cracks in the hill", who: "per", subject: "Soil", slot: "slope",
  teaser: "It's been raining for nine days, and Per doesn't like the look of the hill.",
  scene: [
    "It's the ninth day of rain. Per takes you up behind the top houses and shows you a crack in the turf. It's as long as a cart, and he can fit his fist in it. “Wasn't here on Sunday,” he says.",
    "Three houses stand below. Inside the nearest one, somebody is laughing."
  ],
  echo: [{ if: "timber=coppice", text: "The hazel stumps on the slope are still alive, and so are their roots." }, { if: "water=tank", text: "The big tank is up here as well, and it's full. Tomas has already opened its drain." }],
  topics: [
    { name: "Why wet hills move", q: "What does rain change inside a slope?",
      primer: "Grains of soil hold a hill up by rubbing against each other. Rain fills the gaps between them, and the water pushes the grains slightly apart, so they grip less. The slope also gets heavier. It can stand for a hundred years and then go in one wet week.",
      search: "why landslides happen after heavy rain pore water pressure", read: ["Landslide", "Landslide"] },
    { name: "Warning signs", q: "What does a hill do before it slides?",
      primer: "New cracks across the slope. Trees, posts or walls starting to lean. Doors that suddenly stick. Water coming out where it never did, or a stream turning muddy. Any of these after long rain means people should leave first and discuss it later.",
      search: "landslide warning signs what to look for", read: ["Landslide mitigation", "Landslide_mitigation"] },
    { name: "Holding it together", q: "What keeps a steep hill where it is?",
      primer: "Drains take the water out and give the grains their grip back. Roots tie the top layer to what's underneath. Terraces turn one long slope into short, flat steps. Draining works in days, and roots take years.",
      search: "how to stabilize a slope drainage terraces roots", read: ["Terrace (earthworks)", "Terrace_(earthworks)"] }
  ],
  test: { kind: "pick", q: "You can get everyone out of the three houses tonight, or wait and see. Which sign settles it?",
    options: [
      { t: "A new crack across the slope, and posts below it leaning", ok: true },
      { t: "Puddles on the path", note: "That's just rain. It's what the ground itself is doing that matters." },
      { t: "The grass has been worn away by sheep", note: "Not good for the hill, but it doesn't mean the hill is moving tonight." },
      { t: "It has rained for more than a week", note: "That's a reason to go and look. The crack is a reason to go." }
    ],
    method: "The crack is the top edge of a piece that has already started to move. You carry the children out in blankets. At four in the morning part of the hill comes down, and stops against an empty house.", gain: { people: 1 } },
  decide: { q: "Everyone's safe. The hill is still there. What now?", options: [
    { id: "drains", label: "Dig drains across the slope", detail: "Stone-filled trenches that lead the water away. Done before the next storm.", effects: { water: 1, people: 1, food: -1 },
      outcome: "You wouldn't notice them if you didn't know. In heavy rain you can stand on the hill and hear water running underneath you, going somewhere else." },
    { id: "terraces", label: "Cut terraces and plant them", detail: "Slow to take hold. In time it feeds people as well.", effects: { food: 2, people: -1 },
      outcome: "The hill becomes a flight of giant steps with young trees along each edge. It'll be a few years before the roots are deep, and everybody looks up when it rains.",
      alts: [{ if: "timber=coppice", text: "The living hazel roots hold it together in the meantime.", effects: { people: 1 } }] },
    { id: "moved", label: "Move the three houses", detail: "Take them down stone by stone and put them up by the square. Leave the hill alone.", effects: { people: 2, power: -1 },
      outcome: "It takes a month, and the families live in the hall. The new houses have the old doors. The hill slides once more in November, onto nobody." }
  ] },
  lesson: "Water in the soil takes away the grip between grains. So the signs to look for are movement, and the fastest repair is a drain."
},
{
  id: "beacon", season: "autumn", title: "Lights on the far side", who: "kit", subject: "Codes", slot: "beacon",
  teaser: "Someone beyond the pass is signaling.",
  scene: [
    "Kit is out of breath. “There's a light. On the other side of the pass. It's going on and off on purpose.”",
    "It's the road crew, forty kilometers away. They can see you too, if you light something. Osk can put five lamps in a row up on the ridge. That's all the cable he has. You'll need a code, and you should think about what to say."
  ],
  topics: [
    { name: "On or off", q: "How much can you say with lamps that are only on or off?",
      primer: "One lamp has 2 states. Add another and there are 2 × 2 = 4 patterns, and with a third there are 8. Every extra lamp doubles the number. Computers store everything, including this page, as rows of tiny switches that are on or off.",
      search: "binary numbers explained on off switches", read: ["Binary number", "Binary_number"] },
    { name: "Before the telegraph", q: "How did a message cross France in minutes in 1800?",
      primer: "By tower. In the 1790s Claude Chappe built lines of hilltop towers with moving wooden arms, each copying the one before. A short message could cross a country faster than any horse, as long as there wasn't fog.",
      search: "Chappe optical telegraph how it worked", read: ["Optical telegraph", "Optical_telegraph"] },
    { name: "Short codes for common letters", q: "Why is E a single dot in Morse code?",
      primer: "E is the most common letter in English, so Morse gave it the shortest signal and saved the long ones for letters like Q. Fitting short codes to common things is still how computers squeeze files down.",
      search: "why morse code is designed that way letter frequency", read: ["Morse code", "Morse_code"] }
  ],
  test: { kind: "number", q: "With five lamps in a row, how many different patterns can you show?", givens: ["Each lamp is either on or off.", "Count “all off” as a pattern too."], answer: 32, unit: "patterns", tol: 0,
    method: "2 × 2 × 2 × 2 × 2 = 32. That's enough for 26 letters with six left over, so Kit makes one of them mean “say that again.”", gain: { people: 1 },
    vary: pick => { const [n, a, w] = pick([[4, 16, "four"], [6, 64, "six"], [7, 128, "seven"]]); return { q: `Osk has cable for ${w} lamps this time. In a row, how many different patterns can they show?`, answer: a,
      method: `${Array(n).fill(2).join(" × ")} = ${a}.` + (a < 26 ? " Not enough for 26 letters, so Kit sends each letter as two patterns." : " Plenty for 26 letters.") }; } },
  decide: { q: "The crew can send one mule up the old footpath before the snow. What do you ask for?", options: [
    { id: "medicine", label: "Medicine", detail: "Ines has a list. She has always had a list.", effects: { people: 2 },
      outcome: "The mule arrives in sleet, looking disgusted. Ines unpacks it on her kitchen table, one small box at a time, and doesn't say anything for a while." },
    { id: "tools", label: "Wire, bearings and tools", detail: "Osk and Tomas could keep everything running until spring.", effects: { power: 2 },
      outcome: "Osk carries the crate to the mill himself and won't let anyone help. For a week the lights there are on all night." },
    { id: "letters", label: "Letters", detail: "Everyone writes one. The mule brings back the answers.", effects: { people: 3, food: -1 },
      outcome: "A hundred and forty letters go down and a hundred and nineteen come back. They get read aloud in the hall, then again. Somebody has a niece." }
  ] },
  lesson: "Each on-or-off switch doubles what you can say. Five give 32 patterns and eight give 256, which is how a row of lamps, or a chip, can carry anything at all."
},

// ---------------------------------------------------------------- winter
{
  id: "warm", season: "winter", title: "Where the heat goes", who: "osk", subject: "Heat", slot: "warm",
  teaser: "The woodpiles are shrinking too fast.",
  scene: [
    "First real snow. Osk has been going from house to house with a thermometer and a candle, watching which way the flame leans.",
    "“You're all heating the sky,” he announces in the hall. “I've counted the woodpiles. At this rate they last until the end of January. I'd like to discuss February.”"
  ],
  topics: [
    { name: "How heat leaves a house", q: "What decides how fast a house loses heat?",
      primer: "Three things: how big its surfaces are, how much warmer it is inside than out, and how easily heat gets through the walls and roof (the U-value; lower is better). Multiply them and you get the loss in watts. Halve any one and you halve the loss.",
      search: "U value heat loss through walls explained", read: ["Thermal transmittance", "Thermal_transmittance"] },
    { name: "Insulation", q: "Why does a wool sweater keep you warm?",
      primer: "The wool isn't warm. It holds thousands of small pockets of air still, and still air is very bad at passing heat along. Straw, feathers, sawdust and snow all do the same. Squash them flat or soak them and it stops working.",
      search: "how insulation works trapped air wool", read: ["Thermal insulation", "Thermal_insulation"] },
    { name: "Why you can't seal it shut", q: "What's the danger of a perfectly airtight room with a stove?",
      primer: "A fire short of air makes carbon monoxide, which has no color or smell and can kill people in their sleep. Close the drafts around windows, but never block a stove's flue or its air supply. Every home with a flame needs a carbon monoxide alarm.",
      search: "carbon monoxide safety wood stove ventilation", read: ["Carbon monoxide poisoning", "Carbon_monoxide_poisoning"] }
  ],
  test: { kind: "number", q: "How many watts is this house losing?", givens: ["Walls and roof: 120 square meters", "U-value: 2 watts per square meter for each degree", "20 degrees warmer inside than out"], answer: 4800, unit: "watts", tol: 0.02,
    method: "2 × 120 × 20 = 4,800 watts, like running five electric heaters at the sky. Halve the U-value and it's 2,400.", gain: { power: 1 },
    vary: pick => { const [u, m, d] = pick([[2, 100, 25], [1.5, 120, 20], [2.5, 110, 20], [1.5, 140, 30]]); const a = u * m * d; return { givens: [`Walls and roof: ${m} square meters`, `U-value: ${u} watts per square meter for each degree`, `${d} degrees warmer inside than out`], answer: a,
      method: `${u} × ${m} × ${d} = ${a.toLocaleString("en-US")} watts. Halve the U-value and you halve the loss.` }; } },
  decide: { q: "How do you get through February?", options: [
    { id: "wool", label: "Put wool in every loft", detail: "Every fleece in the valley goes under a roof. No new blankets this year.", effects: { power: 3, people: -1 },
      outcome: "A week of sneezing. After that the snow stops melting off the roofs, which is how you know it's working. The woodpiles start going down half as fast." },
    { id: "wood", label: "Cut more wood", detail: "It's cold, dangerous work, and there's a lot of it. Everyone's warm.", effects: { power: 2, food: -1 },
      outcome: "Teams go out every morning with sleds and come back after dark, starving. The houses are warm. So is the sky.",
      alts: [{ if: "forest=break", text: "Half of what you need is already cut and stacked beside the firebreak.", effects: { food: 1 } }, { if: "timber=thin", text: "The thinned trees have been drying since autumn and burn well.", effects: { power: 1 } }] },
    { id: "shared", label: "Two families to a house until March", detail: "Half as many houses to heat, and a great deal of company.", effects: { power: 2, people: -1, food: 1 },
      outcome: "Twenty-seven chimneys go cold and the rest stay lit. There are arguments about snoring. There are also, it turns out, two engagements." }
  ] },
  lesson: "Heat loss is area × temperature difference × how leaky the surface is. Slowing the leak is usually cheaper than feeding the fire. Just never block the flue."
},
{
  id: "fever", season: "winter", title: "Empty desks", who: "ines", subject: "Epidemics", slot: "school",
  teaser: "One child is ill at school. Ines wants to talk about next week.",
  scene: [
    "On Monday one desk was empty. It's a fever, the ordinary winter kind, unpleasant for the young and dangerous for the old. Ines has come to find you before breakfast.",
    "“Everyone thinks it's one child,” she says. “I don't think about Monday. I think about five Mondays from now.”"
  ],
  echo: [{ if: "beacon=medicine", text: "The boxes the mule brought are lined up on her shelf. “It helps,” she says. “It doesn't help enough for everybody at once.”" }],
  topics: [
    { name: "Doubling", q: "How does one case become hundreds?",
      primer: "If each ill person passes it to two others, then 1 becomes 2, then 4, then 8. For a while the numbers look small enough to ignore. Ten doublings is over a thousand. The time to act is while it still looks like nothing.",
      search: "exponential growth epidemics explained", read: ["Exponential growth", "Exponential_growth"] },
    { name: "The R number", q: "What makes an outbreak grow or fade?",
      primer: "R is how many people each case infects, on average. Above 1, it grows. Below 1, it dies out by itself. You don't have to stop every infection. You only have to bring R below 1: fewer meetings, cleaner hands, more people already immune.",
      search: "R number reproduction number explained", read: ["Basic reproduction number", "Basic_reproduction_number"] },
    { name: "Air", q: "Why open a window in winter?",
      primer: "Many winter illnesses travel in tiny droplets that hang in the air of a closed room. Fresh air thins them out, so each breath carries fewer. Opening windows for a few minutes each hour changes most of the air without cooling the walls much.",
      search: "ventilation reduces airborne disease spread classroom", read: ["Ventilation (architecture)", "Ventilation_(architecture)"] }
  ],
  test: { kind: "number", q: "If nothing changes, how many people catch it in week five?", givens: ["Week zero: 1 child is ill.", "Each week, everyone who caught it the week before passes it to 2 more."], answer: 32, unit: "new cases", tol: 0,
    method: "1, 2, 4, 8, 16, 32. Add them all up and 63 people have had it, in a valley of 212, with one doctor.", gain: { people: 1 },
    vary: pick => { const [r, w, word, a] = pick([[3, 4, "four", 81], [2, 6, "six", 64], [3, 3, "three", 27]]); return { q: `If nothing changes, how many people catch it in week ${word}?`, givens: ["Week zero: 1 child is ill.", `Each week, everyone who caught it the week before passes it to ${r} more.`], answer: a,
      method: `${Array.from({ length: w + 1 }, (_, i) => r ** i).join(", ")}. And that's only the new cases in the last week.` }; } },
  decide: { q: "It's still only one empty desk. What do you do?", options: [
    { id: "closed", label: "Close the school for two weeks", detail: "Fewest meetings, lowest R. The children are everywhere else instead.", effects: { people: 1, food: -1, power: 1 },
      outcome: "Four cases, then two, then none. June leaves lessons on doorsteps. By the second week parents are asking her, quite seriously, how she does it." },
    { id: "windows", label: "Ill ones stay home, windows open", detail: "School goes on, in coats. It relies on everybody being honest.", effects: { people: 2, power: -1 },
      outcome: "Everyone writes with gloves on. Eleven people catch it, spread over six weeks, so Ines can see every one of them." },
    { id: "carry", label: "Carry on as normal", detail: "It's a winter fever. There's one every year.", effects: { food: 1, people: -2 },
      outcome: "By the fifth Monday there are beds in the hall. Everybody who can stand is looking after somebody who can't. Per is ill for three weeks, and it's quiet at the river.",
      alts: [{ if: "beacon=medicine", text: "The mule's medicine gets the worst cases through.", effects: { people: 1 } }] }
  ] },
  lesson: "What matters is less how many are ill than how many each one infects. Get that number below one and the outbreak ends by itself. It's cheapest to do early."
},
{
  id: "ice", season: "winter", title: "Across the lake", who: "kit", subject: "Water", slot: "ice",
  teaser: "The far farm needs help, and the shortest way is over the ice.",
  scene: [
    "Someone at the far farm has lit two lanterns, which means they need the doctor. By the shore path it's three hours. Straight over the lake it's forty minutes.",
    "The lake froze last week. Kit already has his boots on. “It looks fine,” he says. Per says that everybody who has ever gone through said that."
  ],
  topics: [
    { name: "Ice floats", q: "Why does a lake freeze from the top?",
      primer: "Nearly everything shrinks as it cools, and water does too, until about 4 °C. Below that it starts to expand again. So the coldest water rises, freezes at the surface, and floats there as a lid that keeps the rest from freezing.",
      search: "why does ice float water density 4 degrees lake freeze", read: ["Properties of water", "Properties_of_water"] },
    { name: "How thick is thick enough", q: "What will ice hold?",
      primer: "A common guide is at least 10 centimeters (4 inches) of clear, solid ice for one person on foot. White or snowy ice is about half as strong. Thickness varies: ice is thinner near inflows, reeds, rocks and anywhere the water moves. No ice is ever certainly safe.",
      search: "ice thickness safety how thick to walk on lake", read: ["Ice", "Ice"] },
    { name: "If someone goes through", q: "What should you do in the first minute?",
      primer: "The shock of the cold makes you gasp for about a minute. Don't fight it. Get your breath, turn back the way you came, kick your legs flat, slide out and roll away. If it's someone else, don't walk to them: lie flat and reach with a rope, a branch or a ladder.",
      search: "how to survive falling through ice cold water shock", read: ["Cold shock response", "Cold_shock_response"] }
  ],
  test: { kind: "pick", q: "Kit chops a hole to check. The water at the bottom of the lake is at 4 °C and not frozen. Why isn't the coldest water at the bottom?",
    options: [
      { t: "Water is heaviest at about 4 °C, so anything colder rises", ok: true },
      { t: "The ground heats the lake from below", note: "Only slightly. That isn't what keeps the bottom liquid." },
      { t: "Fish keep it moving", note: "They'd be flattered." },
      { t: "Cold can't travel down through water", note: "It can. The coldest water just doesn't sink." }
    ],
    method: "Below 4 °C, water expands and floats. That's why ice forms a lid, and why there are still fish in the spring.", gain: { water: 1 } },
  decide: { q: "The lanterns are still lit. How does Ines get there?", options: [
    { id: "flags", label: "Test it, mark a path, then cross", detail: "Drill a hole every few steps, flag the good ice, and carry a rope and a ladder.", effects: { people: 2, food: -1 },
      outcome: "Fourteen centimeters, clear all the way, except by the stream, where the flags go wide around it. Ines crosses in an hour. It's a girl, and both of them are fine. The flags stay up all winter." },
    { id: "shore", label: "Take the shore path", detail: "Three hours each way in the snow. Nobody goes near the ice.", effects: { people: 2, power: -1 },
      outcome: "Osk goes ahead with the big lantern and Ines swears for three hours without repeating herself. The baby has the manners to wait. After that there's always a lamp left on along the path." },
    { id: "sled", label: "Send her across flat on a sled, on a rope", detail: "Spreads the weight out. Quicker than testing, and riskier.", effects: { people: 1 },
      outcome: "She lies down on the hay sled with her bag on her chest and is pulled across the lake like a parcel. The ice creaks once. She says she'll never discuss it, and discusses it for years." }
  ] },
  lesson: "Water is oddest near freezing: it's densest at 4 °C, so ice floats and lakes freeze from the top. Without that, ponds would freeze solid from the bottom up."
},
{
  id: "snow", season: "winter", title: "The white slope", who: "per", subject: "Snow", slot: "snow",
  teaser: "A meter of new snow, and a path that runs right under it.",
  scene: [
    "It has snowed for three days and blown for two. Now the sky is a hard, bright blue. The path to the spring runs along the foot of the steep slope, and the water needs checking.",
    "Per stops you with one arm. “Listen,” he says, and steps on the snow. The whole field makes a noise like a sigh: whumpf."
  ],
  topics: [
    { name: "Slabs", q: "What actually slides in an avalanche?",
      primer: "Wind and new snow build a stiff slab on top of a weak, sugary layer. A person's weight can crack that layer, the crack races along it, and the entire slab lets go at once. The “whumpf” is a weak layer collapsing under you. It's a clear warning.",
      search: "how slab avalanches work weak layer explained", read: ["Avalanche", "Avalanche"] },
    { name: "How steep", q: "Which slopes avalanche?",
      primer: "Below about 30°, snow mostly stays put. Above about 45°, it tends to slip off in small amounts before it can build up. Most slab avalanches start in between, and the worst angle is close to 38°. A gentle path underneath a slope like that is still in the way.",
      search: "avalanche terrain slope angle 30 to 45 degrees explained", read: ["Avalanche control", "Avalanche_control"] },
    { name: "Measuring an angle", q: "How do you measure a slope from a distance?",
      primer: "Tie a weight to a string and hang it from the middle of a protractor. Sight along the flat edge at the slope, and the string shows the angle. It's called a clinometer, and it takes about a minute to make.",
      search: "how to make a clinometer protractor string", read: ["Inclinometer", "Inclinometer"] }
  ],
  test: { kind: "dial", q: "Kit has made a clinometer. Set it to the angle where slab avalanches start most often.", min: 0, max: 90, start: 10, answer: 38, tol: 6, unit: "°", drawing: "slope",
    method: "Most start between 30° and 45°, and most often near 38°. The slope above the path measures 37°.", gain: { people: 1 } },
  decide: { q: "People need water, and the path goes under that slope. What do you do?", options: [
    { id: "fences", label: "Build snow fences at the top", detail: "Rows of barriers to hold the snow where it falls. Nobody can start until the slope has settled.", effects: { people: 1, water: 1, power: -1 },
      outcome: "It's a week before Per lets anybody up there. By the next storm there are four rows of timber across the slope, each with a tidy drift behind it, going nowhere." },
    { id: "closed", label: "Close the path until it slides", detail: "Rope it off, wait, and melt snow to drink. It costs fuel.", effects: { people: 2, power: -1 },
      outcome: "Two days later, at breakfast, there's a sound like a door closing in the sky. The path is under four meters of snow. The rope at the end of it is still up." },
    { id: "shed", label: "Build a roof over the path", detail: "A strong, sloped roof, so the snow goes over the top. A big job for Tomas.", effects: { water: 2, people: -1 },
      outcome: "It's built like a ship turned upside down. When the slope goes, it pours over like water over a rock, and Kit, underneath, comes out the far end extremely pleased." }
  ] },
  lesson: "Avalanches need a slab, a weak layer, and a slope between about 30° and 45°. A “whumpf” means the first two are there. Measure the third before you go near it."
},
{
  id: "lights", season: "winter", title: "The longest night", who: "osk", subject: "Electricity", slot: "lights",
  teaser: "The wheel has frozen, and there's only what's in the batteries.",
  scene: [
    "The shortest day of the year, and at four in the afternoon the lights go brown, then out. Osk comes in with ice in his beard. “She's frozen solid. I'll have her going by the day after tomorrow.”",
    "Until then there's a row of old batteries, and 54 houses, a clinic and a school in the dark."
  ],
  echo: [
    { if: "mill=turbine", text: "Ice in the intake has cracked a blade, and it isn't a part he can make.", effects: { power: -1 } },
    { if: "beacon=tools", text: "With the bearings and wire from the mule, he thinks he can do it by tomorrow.", effects: { power: 1 } },
    { if: "mill=overshot", text: "The big wheel is a single white tooth of ice. It'll take steam and patience, but nothing's broken." }
  ],
  topics: [
    { name: "Watts and watt-hours", q: "What's the difference between power and energy?",
      primer: "Watts say how fast you're using energy. Watt-hours say how much you've used. A 10-watt lamp on for 5 hours uses 50 watt-hours. A battery holds a number of watt-hours, so divide that by the watts you're drawing and you get how many hours are left.",
      search: "watts vs watt hours explained simply", read: ["Watt-hour", "Kilowatt-hour"] },
    { name: "Batteries in the cold", q: "Why do batteries fade in winter?",
      primer: "A battery is a chemical reaction, and cold slows reactions down. A lead-acid battery well below freezing may deliver little more than half of what it does in a warm room. Bring it indoors and most of that comes back.",
      search: "why batteries lose capacity in cold weather", read: ["Electric battery", "Electric_battery"] },
    { name: "First things first", q: "When there isn't enough, who goes first?",
      primer: "Hospitals sort their circuits into ones that can't go off, ones that can wait, and ones that don't matter tonight. Deciding that calmly beforehand is much easier than deciding in the dark. It's called triage when it's people, and load shedding when it's power.",
      search: "load shedding priority hospital emergency power explained", read: ["Load shedding", "Rolling_blackout"] }
  ],
  test: { kind: "number", q: "How many hours will the batteries run the lamps?", givens: ["The batteries hold 3,600 watt-hours.", "You're running 12 lamps of 10 watts each."], answer: 30, unit: "hours", tol: 0.02,
    method: "12 × 10 = 120 watts. 3,600 ÷ 120 = 30 hours. Osk needs about 40, so some lamps will have to go off.", gain: { power: 1 },
    vary: pick => { const [b, n, a] = pick([[3600, 15, 24], [4200, 12, 35], [2700, 10, 27], [3200, 16, 20]]); return { givens: [`The batteries hold ${b.toLocaleString("en-US")} watt-hours.`, `You're running ${n} lamps of 10 watts each.`], answer: a,
      method: `${n} × 10 = ${n * 10} watts. ${b.toLocaleString("en-US")} ÷ ${n * 10} = ${a} hours. Osk needs about 40, so some lamps will have to go off.` }; } },
  decide: { q: "Where does the light go tonight?", options: [
    { id: "clinic", label: "All of it to the clinic", detail: "Ines has two patients. Everyone else has candles.", effects: { people: 1, power: 1 },
      outcome: "One window in the whole valley is lit. People keep finding that they've walked past it on the way to somewhere else." },
    { id: "hall", label: "One big room for everybody", detail: "Light and heat the hall, and bring the patients too.", effects: { people: 2, food: -1 },
      outcome: "Two hundred and thirteen people, every blanket in the valley, one stove. Per tells the one about '63. Everyone sleeps on the floor in a heap, and afterward says how awful it was, smiling." },
    { id: "share", label: "One lamp each, for two hours", detail: "Every house gets the same. Nobody gets quite enough.", effects: { people: 1, food: 1, power: -1 },
      outcome: "At five o'clock every window comes on at once, and at seven they all go off. It's perfectly fair. Ines finishes a set of stitches by candle and has some remarks about fair." }
  ] },
  lesson: "Battery life is watt-hours divided by watts. When there isn't enough, use less or choose what matters most, and it helps to have made the list before the lights go out."
},
{
  id: "book", season: "winter", title: "What we know now", who: "june", subject: "Memory", slot: "book",
  teaser: "The valley learned a lot this year, and June doesn't want to lose it.",
  scene: [
    "Deep winter. There's time. June has been writing things down: how to test a seed, what a sick well looks like, the angle of the sundial. The notebook is full.",
    "“It's all in here,” she says. “Which is the trouble. It should be in them.” In the corner Kit is reading the page on knots for the ninth time and still can't tie one."
  ],
  topics: [
    { name: "Remembering by remembering", q: "Why is testing yourself better than rereading?",
      primer: "Rereading makes something feel familiar, and it's easy to mistake that for knowing it. Closing the book and trying to recall it is harder and works better: each time you pull a memory out, it gets easier to find again. Psychologists call it the testing effect.",
      search: "testing effect retrieval practice better than rereading", read: ["Testing effect", "Testing_effect"] },
    { name: "Leaving gaps", q: "Why does cramming fade so quickly?",
      primer: "Four sessions spread over two weeks beat four in one evening, for the same total time. Forgetting a little between sessions makes the next recall harder, and that effort is what makes it last. This is called spacing.",
      search: "spaced repetition explained forgetting curve", read: ["Spaced repetition", "Spaced_repetition"] },
    { name: "Printing", q: "What changed when books could be copied by machine?",
      primer: "Before Gutenberg's press, around 1440, a book was copied by hand over months, and every copy had new mistakes. Afterward hundreds of identical copies could exist, so people in different cities could check, correct and build on the same page.",
      search: "how the printing press changed the world Gutenberg", read: ["Printing press", "Printing_press"] }
  ],
  test: { kind: "pick", q: "June wants Kit to still know this knot in a month. What should he do?",
    options: [
      { t: "Try it from memory a few times, on different days", ok: true },
      { t: "Read the page another nine times tonight", note: "It'll feel very familiar tomorrow. That isn't the same as being able to tie it." },
      { t: "Copy the page out neatly", note: "His hands will learn to write about knots." },
      { t: "Practice for three hours without stopping", note: "Better than reading, but most of it fades. The same time spread out lasts longer." }
    ],
    method: "Recall, with gaps. Kit gets it wrong on Monday, nearly right on Wednesday, and ties up Osk's boat with it on Saturday.", gain: { people: 1 } },
  decide: { q: "How should the valley keep what it knows?", options: [
    { id: "press", label: "Print it", detail: "Osk can build a small press. A copy for every house, and some for beyond the pass.", effects: { people: 2, power: -1 },
      outcome: "It's called Things We Found Out, and it's sixty pages long. The first copy has a thumbprint on the cover. They leave the thumbprint in for the rest." },
    { id: "apprentices", label: "Give everyone an apprentice", detail: "No book. Two people know each thing, and one of them is young.", effects: { people: 1, food: 1 },
      outcome: "Kit goes to Ines, somewhat to her surprise. Per gets three children, who follow him along the river in a line, and learn the names of its colors." },
    { id: "archive", label: "Keep one careful record in the hall", detail: "Complete and correct, and there for whoever asks. If they ask.", effects: { people: 1, water: 1 },
      outcome: "It has its own table and its own lamp. It also has the maps, the well count and the plan for the drains. Most weeks somebody comes in to settle an argument." }
  ] },
  lesson: "To keep something, close the book and try to recall it, then do it again a few days later. That goes for this valley's year too: how much of spring can you still explain?"
},
{
  id: "pass", season: "winter", title: "Shovels on the pass", who: "kit", subject: "Maps", slot: "road",
  teaser: "There's a new sound from the pass, and it isn't the wind.",
  scene: [
    "Kit hears it first: a scraping, very far off. Then everybody is out in the snow with their heads on one side. It's shovels. The road crew is nearly at the top.",
    "They've sent down a map, with a note. The road can come into the valley however you like, but they need to know today. The whole valley is standing there, looking at you."
  ],
  topics: [
    { name: "Scale", q: "What does 1:25,000 on a map mean?",
      primer: "One of anything on the map is 25,000 of the same thing on the ground. One centimeter on paper is 25,000 centimeters in the world, which is 250 meters. Measure along the road with a piece of string, then multiply.",
      search: "how to read map scale 1:25000", read: ["Scale (map)", "Scale_(map)"] },
    { name: "Contour lines", q: "How does a flat map show a steep hill?",
      primer: "Each contour line joins points at the same height. Lines close together mean a steep slope, and far apart means gentle. Roads that wind back and forth across contours are making the climb longer so that it's less steep.",
      search: "how to read contour lines on a map", read: ["Contour line", "Contour_line"] },
    { name: "What roads bring", q: "What happens to a small place when a road arrives?",
      primer: "Doctors, trade, news and visitors get closer. So do the bigger town's shops, its jobs and its prices, and some of the young people leave by the same road. Most places that got a road wouldn't give it back. Many wish they'd been asked how.",
      search: "how roads change remote villages positive and negative effects", read: ["Rural area", "Rural_area"] }
  ],
  test: { kind: "number", q: "How many kilometers of road are left to clear?", givens: ["On the map, the uncleared road is 6.4 cm long.", "The scale is 1:25,000."], answer: 1.6, unit: "km", tol: 0.02,
    method: "6.4 cm × 25,000 = 160,000 cm = 1,600 meters = 1.6 km. They'll be here tomorrow.", gain: { food: 1 },
    vary: pick => { const [c, a] = pick([[4.8, 1.2], [7.2, 1.8], [5.6, 1.4], [8.8, 2.2]]); return { givens: [`On the map, the uncleared road is ${c} cm long.`, "The scale is 1:25,000."], answer: a,
      method: `${c} cm × 25,000 = ${(c * 25000).toLocaleString("en-US")} cm = ${a} km. They'll be here tomorrow.` }; } },
  decide: { q: "How should the road come in?", options: [
    { id: "wide", label: "A proper road, open to everyone", detail: "Trucks, visitors, a clinic van. The valley won't be the same place.", effects: { food: 2, power: 1, people: -1 },
      outcome: "The first truck over the pass is full of flour, fuel and somebody's niece. By evening there's a queue of people who want to see how you did it." },
    { id: "gate", label: "A road, with a gate the valley keeps", detail: "Open by day, with rules you set. Someone will have to mind it.", effects: { food: 1, people: 1 },
      outcome: "Per takes the first shift at the gate, with a chair, a flask and a list of questions. The first truck waits forty minutes and leaves with a cheese." },
    { id: "path", label: "Keep it a footpath", detail: "Mules and people on foot. You've managed so far.", effects: { people: 1, water: 1 },
      outcome: "The crew thinks you're mad. Then they walk down the new path into the valley at dusk, and see the lights and the river, and one of them says, “Oh.”" }
  ] },
  lesson: "A map is the ground divided by one number. Multiply back and you know how far. Whether to build the road isn't on the map."
});
