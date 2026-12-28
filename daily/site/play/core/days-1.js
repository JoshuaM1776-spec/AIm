// Aim Daily: the days, spring and summer. (Autumn and winter: days-2.js.)
//
// A day: { id, season, title, who, subject, slot (what it changes in the valley), teaser,
//   scene[] , echo[{ if, text }] (remembers earlier decisions),
//   topics[3]: { name, q, primer, search (YouTube), read: [title, Wikipedia path] },
//   test: { kind: "pick" | "number" | "order" | "dial", q, givens?, answer..., method, gain, vary? },
//   decide: { q, options[3]: { id, label, detail, effects, outcome, alts?[{ if, text, effects }] } },
//   lesson }
// `vary(pick)` gives new numbers when a year is played again. Conditions: see holds() in engine.js.
(self.AimDays ||= []).push(
{
  id: "bridge", season: "spring", title: "The bridge is gone", who: "tomas", subject: "Structures", slot: "bridge",
  teaser: "Tomas needs to know what kind of bridge to build.",
  scene: [
    "The snow went all at once last night, and the river took the bridge with it. Tomas Reck is standing where it used to be, holding a plank.",
    "“The fields are on that side,” he says. “We're on this one. I can build you something, but you'll have to tell me what.”"
  ],
  topics: [
    { name: "Triangles", q: "Why does a triangle hold its shape when a square doesn't?",
      primer: "Push the corner of a square frame and it leans into a diamond: its corners can turn without any side changing length. A triangle can't do that. To change its shape you'd have to stretch or squash a side, and wood resists that far better than a corner resists turning.",
      search: "why triangles are strong structures truss bridge", read: ["Truss", "Truss"] },
    { name: "Arches", q: "How does an arch of loose stones stay up?",
      primer: "Every stone in an arch is squeezed by its neighbors, so the load travels around the curve and into the ground at each end. Stone is very strong when squeezed and weak when pulled, which is why the arch suits it. Until the last stone goes in, the whole thing needs a wooden form to hold it.",
      search: "how stone arch bridge works compression", read: ["Arch", "Arch"] },
    { name: "Pushing and pulling", q: "Which materials are good at being pulled, and which at being squeezed?",
      primer: "Rope is excellent in tension (pulling) and useless in compression (squeezing). Stone is the opposite. Timber manages both, as long as it's kept dry. Most bridges are a way of turning the weight of a cart into a push or a pull that the material can take.",
      search: "tension and compression in bridges explained", read: ["Tension (physics)", "Tension_(physics)"] }
  ],
  test: { kind: "pick", q: "Kit nails four planks into a square to show you a bridge panel, then leans on one corner. It folds into a diamond. What stops it folding?",
    options: [
      { t: "One plank from corner to corner", ok: true },
      { t: "Longer nails in every corner", note: "The corner still turns around the nail, however long it is." },
      { t: "Planks twice as thick", note: "The planks weren't the problem. They never bent; the corners turned." },
      { t: "A second square nailed on top", note: "Two squares fold as easily as one." }
    ],
    method: "The diagonal splits the square into two triangles. Now the corner can't move unless a plank gets longer or shorter.", gain: { people: 1 } },
  decide: { q: "What should Tomas build?", options: [
    { id: "truss", label: "A timber truss", detail: "Three weeks' work. Carries a loaded cart. The wood will need looking after.", effects: { food: 1 },
      outcome: "Tomas has it standing in nineteen days, all triangles. The first cart over is Bridie's, and she makes it stop in the middle so she can jump up and down." },
    { id: "arch", label: "A stone arch", detail: "Two months of everyone's spare hands. Once it's up, it could outlast the valley.", effects: { people: 2, food: -1 },
      outcome: "The planting suffers while people haul stone. Then the last one drops in, Tomas knocks out the wooden form, and nothing falls. He stands under it for some time." },
    { id: "rope", label: "A rope footbridge", detail: "Up by tomorrow night. People can cross on foot, but not carts.", effects: { people: 1 },
      outcome: "By the next evening you can walk across, if you don't look down. Everything for the fields now goes over on somebody's back." }
  ] },
  lesson: "Structures work by turning a load into pushes and pulls that the material is good at. Triangles make a wooden frame rigid, a curve keeps stone squeezed, and rope can only ever pull."
},
{
  id: "spring", season: "spring", title: "A bucket and a watch", who: "ines", subject: "Measurement", slot: "water",
  teaser: "Dr. Halloran wants to know if the spring can supply everyone.",
  scene: [
    "Ines Halloran has been the valley's doctor for thirty years, and she's tired of people hauling water from the river. There's a clean spring on the slope above the houses.",
    "“Before we pipe it anywhere,” she says, “is it enough? There are 212 of us.” She hands you a bucket. Kit has a watch."
  ],
  topics: [
    { name: "Flow rate", q: "How do you turn “a bucket in so many seconds” into liters a day?",
      primer: "Divide the bucket's size by the time it takes to fill, and you have liters per second. A day has 60 × 60 × 24 = 86,400 seconds. A trickle that looks like nothing adds up to a surprising amount by midnight.",
      search: "how to measure flow rate with a bucket and stopwatch", read: ["Volumetric flow rate", "Volumetric_flow_rate"] },
    { name: "Storage", q: "How can a spring give enough in a day and still run short at breakfast?",
      primer: "A spring runs all night while nobody's using it. At seven in the morning everybody wants water at once, faster than it flows. A tank fills in the quiet hours and covers the rush, so what matters is both how fast water arrives and how much you can keep.",
      search: "why water towers exist peak demand storage explained", read: ["Water tower", "Water_tower"] },
    { name: "Gravity", q: "Why put a tank uphill?",
      primer: "Water in a tank pushes down on the water below it. The higher the tank stands above your tap, the harder the push: about one bar of pressure for every ten meters. A tank above the houses needs no pump at all.",
      search: "gravity fed water system pressure height explained", read: ["Hydrostatics", "Hydrostatics"] }
  ],
  test: { kind: "number", q: "How many liters does the spring give in a full day?", givens: ["The spring fills a 10-liter bucket in 25 seconds."], answer: 34560, unit: "liters", tol: 0.02,
    method: "10 ÷ 25 = 0.4 liters a second. 0.4 × 86,400 seconds = 34,560 liters a day. At 50 liters each, 212 people need about 10,600, so there's plenty.", gain: { water: 1 },
    vary: pick => { const t = pick([16, 20, 30, 32, 40]); return { givens: [`The spring fills a 10-liter bucket in ${t} seconds.`], answer: 864000 / t,
      method: `10 ÷ ${t} = ${+(10 / t).toFixed(4)} liters a second. Times 86,400 seconds, that's ${(864000 / t).toLocaleString("en-US")} liters a day. At 50 liters each, 212 people need about 10,600.` }; } },
  decide: { q: "How should the spring reach the houses?", options: [
    { id: "tank", label: "A covered tank above the village", detail: "Slow to build. Dark inside, so nothing grows in it, and high enough to need no pump.", effects: { water: 3, people: -1 },
      outcome: "It takes a month of digging, and there's some muttering. Then the taps run at breakfast, and at noon, and at midnight if you want, and the muttering stops." },
    { id: "pond", label: "An open pond beside the spring", detail: "Quick to dig and holds the most. Open to sunlight, animals and leaves.", effects: { water: 2 },
      outcome: "It fills in two days, and by the end of the week it has ducks. It's plenty of water, but Ines boils hers." },
    { id: "taps", label: "Straight to three taps, no storage", detail: "Done this week. Everyone gets whatever the spring gives at that moment.", effects: { water: 1, people: 1 },
      outcome: "Fresh water by Friday. At seven each morning there's a line at every tap, and at two in the morning the overflow runs away down the hill." }
  ] },
  lesson: "A supply is two questions: how fast it comes, and how much you can keep. Multiplying a small flow by 86,400 seconds shows what it's really worth."
},
{
  id: "well", season: "spring", title: "Five houses", who: "ines", subject: "Epidemiology", slot: "well",
  teaser: "People on one street are falling ill, and Ines suspects the well.",
  scene: [
    "Five households are ill, all with the same cramps. Ines has marked each one on a map with a pin, and the pins sit around the old well at the bottom of the lane.",
    "“It looks like the well,” she says. “But it always looks like something. I'd like to be sure before I take away anybody's water.”"
  ],
  echo: [{ if: "water=pond", text: "Someone points out that the new pond isn't exactly clean either. Ines has already checked: nobody who drinks only from the pond is ill, so far." }],
  topics: [
    { name: "John Snow's map", q: "How did one doctor track cholera to a single pump?",
      primer: "In London in 1854, John Snow marked cholera deaths on a street map and found them crowded around the Broad Street pump. What made the case was the exceptions: people far away who had fetched that water and died, and a nearby brewery whose workers drank beer and didn't.",
      search: "John Snow 1854 Broad Street pump cholera map", read: ["1854 Broad Street cholera outbreak", "1854_Broad_Street_cholera_outbreak"] },
    { name: "A fair comparison", q: "Why isn't it enough to count sick people who drank from the well?",
      primer: "If almost everybody uses the well, almost everybody who's ill will have used it, whatever the cause. You need the other group too: how many well-drinkers are ill compared with how many people who never drink from it. It's the difference between the two rates that tells you something.",
      search: "epidemiology attack rate comparing exposed and unexposed explained", read: ["Relative risk", "Relative_risk"] },
    { name: "Making water safe", q: "What does boiling do, and for how long?",
      primer: "Heat kills the bacteria, viruses and parasites that make people ill. A full rolling boil for one minute is enough, or three minutes above about 2,000 meters, where water boils cooler. Boiling costs fuel, and it doesn't remove chemicals.",
      search: "how to make water safe to drink boiling chlorine explained", read: ["Boil-water advisory", "Boil-water_advisory"] }
  ],
  test: { kind: "pick", q: "What would best show that the well is the cause?",
    options: [
      { t: "The share of people ill among those who drink from it, compared with those who don't", ok: true },
      { t: "All five sick houses drink from it", note: "So might most of the healthy ones. You need them in the picture too." },
      { t: "The water tastes strange", note: "Bad germs often have no taste, and harmless minerals often do." },
      { t: "It's the oldest well in the valley", note: "Old isn't the same as dirty." }
    ],
    method: "Ines finds 14 of the 31 people who drink from the well are ill, and none of the other 181. That's the comparison that settles it.", gain: { people: 1 } },
  decide: { q: "What happens to the well?", options: [
    { id: "closed", label: "Close it and boil everything", detail: "Works today. Burns a lot of firewood until another source reaches the lane.", effects: { people: 2, power: -1 },
      outcome: "Tomas takes the handle off, as they did in London. The lane smells of woodsmoke for weeks. Nobody new falls ill." },
    { id: "newwell", label: "Dig a new one, uphill of the latrines", detail: "The lasting fix. It takes weeks, and people will be careless in the meantime.", effects: { water: 2, people: -1 },
      outcome: "Two more families fall ill while the digging goes on. But the new well runs clean, and it always will: nothing dirty is above it." },
    { id: "chlorine", label: "Treat it with Ines's chlorine", detail: "Safe within a day. She has enough for this year and no way to get more.", effects: { water: 1, people: 1 },
      outcome: "The well is safe by morning and tastes faintly of a swimming pool. Ines writes the number of doses she has left on the inside of a cupboard door." }
  ] },
  lesson: "A cluster on a map is a clue. A comparison is evidence: the same question asked of the people who were exposed and the people who weren't."
},
{
  id: "fields", season: "spring", title: "What the wheat took", who: "bridie", subject: "Soil", slot: "fields",
  teaser: "Bridie's wheat came up thin last year, and she has to plant again.",
  scene: [
    "Bridie Calloway farms the low fields. She crumbles some soil in her hand and lets it fall. “Wheat, four years running. Last year's came to my knee. My grandmother's came to her shoulder.”",
    "She has seed for wheat, barley, turnips and clover, and four fields to put it in."
  ],
  echo: [{ if: "bridge=rope", text: "She's come over the rope bridge with a sack of seed on each shoulder and isn't in the mood for a long talk." }],
  topics: [
    { name: "Nitrogen", q: "What does wheat take out of the ground?",
      primer: "Plants need nitrogen to build leaves and grain. The air is mostly nitrogen, but in a form plants can't use, so wheat takes it from the soil. Harvest the wheat, carry it off, and the nitrogen leaves with it. Do that every year and each crop is thinner than the last.",
      search: "why plants need nitrogen soil fertility explained", read: ["Nitrogen cycle", "Nitrogen_cycle"] },
    { name: "Legumes", q: "Which plants put nitrogen back?",
      primer: "Beans, peas, clover and their relatives (legumes) have small lumps on their roots, full of bacteria that turn nitrogen from the air into a form plants can use. Dig the clover in and the soil keeps some of it.",
      search: "legumes root nodules nitrogen fixation explained", read: ["Root nodule", "Root_nodule"] },
    { name: "Rotation", q: "Why move the crops around?",
      primer: "Different crops take different things and host different pests. Move them each year and pests lose their host while the soil recovers. The four-field rotation of wheat, turnips, barley and clover helped feed a growing Britain in the 1700s without leaving any field empty.",
      search: "four field crop rotation explained", read: ["Crop rotation", "Crop_rotation"] }
  ],
  test: { kind: "pick", q: "Bridie asks which crop will leave the wheat field richer than it found it.",
    options: [
      { t: "Clover", ok: true },
      { t: "Barley", note: "Barley is a grass, like wheat, and takes much the same things." },
      { t: "Turnips", note: "Good for clearing weeds and feeding sheep, but they still take nitrogen out." },
      { t: "More wheat, sown thinner", note: "Fewer plants take less, but nothing is going back in." }
    ],
    method: "Clover is a legume. Bacteria in its roots take nitrogen from the air, and the soil keeps what's dug back in.", gain: { food: 1 } },
  decide: { q: "How should Bridie plant?", options: [
    { id: "rotation", label: "Four crops, moved every year", detail: "Less bread this year. Better soil every year after.", effects: { food: 1, people: 1 },
      outcome: "Four fields, four colors. Bridie draws next year's plan on the barn door, and the year after's underneath it." },
    { id: "wheat", label: "Wheat in all four", detail: "The most bread if it comes up. The soil has one more year taken out of it.", effects: { food: 2 },
      outcome: "She sows it all in a day and a half. “It'll come up,” she says. “I wouldn't like to say how far.”" },
    { id: "fallow", label: "Wheat in two, rest the others", detail: "A small harvest, and the sheep can graze the resting fields and manure them.", effects: { food: 1, water: 1, people: -1 },
      outcome: "Two fields go green and two go to weeds and sheep, and the rested soil soaks up rain like a sponge. People stop at the fence to ask whether that's a good idea. Bridie's answer gets shorter each time." }
  ] },
  lesson: "A harvest carries nutrients away. Legumes bring nitrogen back from the air, which is why old rotations nearly always have clover or beans in them."
},
{
  id: "seed", season: "spring", title: "The old seed jar", who: "kit", subject: "Sampling", slot: "garden",
  teaser: "Kit found a jar of old seed. Is any of it still alive?",
  scene: [
    "Kit Dunne is fourteen and carries messages, and today the message is a jar. “Cabbage seed. It was behind the flour. It says it's from six years ago.”",
    "The valley needs 1,200 cabbages. There's no buying more seed this year, so it matters how many of these are still alive."
  ],
  topics: [
    { name: "A germination test", q: "How can you tell if old seed will grow without planting it?",
      primer: "Lay some seeds on a damp cloth somewhere warm, and count how many sprout in a week or so. If 8 out of 10 sprout, expect about 8 in 10 of the rest to do the same. That share is the germination rate.",
      search: "seed germination test paper towel old seeds", read: ["Germination", "Germination"] },
    { name: "How many to test", q: "Why test a hundred seeds and not five?",
      primer: "With five seeds, a bit of luck changes everything: four might sprout from a poor jar. With a hundred, luck evens out and the share you see sits close to the truth. The sample also has to be mixed, because seeds at the bottom of the jar may have got damp.",
      search: "why sample size matters statistics simple explanation", read: ["Sampling (statistics)", "Sampling_(statistics)"] },
    { name: "Glass", q: "Why do seedlings do better behind glass?",
      primer: "Sunlight passes through glass and warms the soil. The glass then stops that warm air blowing away. A cold frame, a box with an old window for a lid, can give seedlings several weeks' start on spring.",
      search: "cold frame gardening how it works seedlings", read: ["Cold frame", "Cold_frame"] }
  ],
  test: { kind: "number", q: "The valley needs 1,200 cabbage plants. How many seeds should Kit sow?", givens: ["Kit tested 100 seeds from all through the jar.", "80 of them sprouted."], answer: 1500, unit: "seeds", tol: 0.02,
    method: "80% sprout, so you need 1,200 ÷ 0.80 = 1,500 seeds.", gain: { food: 1 },
    vary: pick => { const [s, a] = pick([[75, 1600], [60, 2000], [50, 2400], [96, 1250]]); return { givens: ["Kit tested 100 seeds from all through the jar.", `${s} of them sprouted.`], answer: a,
      method: `${s}% sprout, so you need 1,200 ÷ ${s / 100} = ${a.toLocaleString("en-US")} seeds.` }; } },
  decide: { q: "Where do the seeds go?", options: [
    { id: "frames", label: "Under glass, in cold frames", detail: "Every spare window in the valley becomes a lid. An earlier, safer start.", effects: { food: 3, people: -1 },
      outcome: "Eleven houses have boards where a window used to be. Behind the school, in rows of wooden boxes, 1,200 small cabbages are six weeks ahead of the weather." },
    { id: "beds", label: "Straight into open beds", detail: "Simple and quick. A late frost could take some of them.", effects: { food: 2 },
      outcome: "Half the school helps sow. One night in April the ground goes white, and a corner of the bed doesn't come back. Most of it does." },
    { id: "homes", label: "Some to every household", detail: "Fifty-four small gardens. If one fails, the others don't.", effects: { food: 1, people: 1 },
      outcome: "Every doorstep has a tray on it. Four get eaten by goats and one gets watered with soup. The rest do fine, and people compare." }
  ] },
  lesson: "A fair sample lets a hundred seeds speak for the whole jar. Then you work backward: divide what you need by the share you expect to succeed."
},
{
  id: "clock", season: "spring", title: "What time is it?", who: "june", subject: "Astronomy", slot: "clock",
  teaser: "The school clock has stopped, and June wants the sun to do the job.",
  scene: [
    "The school clock stopped in the night and there are no parts for it. June Abara, who teaches everyone from six to sixteen, isn't sorry. “We've been telling them about the sun and the stars for years. Now we get to use it.”",
    "She has a flat stone, a metal edge to cast the shadow, and one question: how far should the edge lean?"
  ],
  topics: [
    { name: "The Pole Star", q: "What does the Pole Star tell you about where you are?",
      primer: "Polaris sits almost exactly above the North Pole, so it barely moves all night. At the pole it's straight overhead, 90° up. At the equator it's on the horizon, at 0°. Anywhere in between, its height above the horizon is your latitude, to within a degree.",
      search: "how to find latitude using Polaris north star", read: ["Polaris", "Polaris"] },
    { name: "Sundials", q: "Why does a sundial's edge lean instead of standing straight up?",
      primer: "The sun seems to circle the Earth's axis. If the edge that casts the shadow (the gnomon) lies parallel to that axis, its shadow points the same way at the same hour all year round. That means tilting it up from the ground, toward the pole, by an angle equal to your latitude.",
      search: "how sundials work gnomon angle latitude", read: ["Sundial", "Sundial"] },
    { name: "Pendulums", q: "How does a swinging weight keep time?",
      primer: "For small swings, a pendulum's timing depends on its length and hardly at all on how heavy it is or how far it swings. One that's about a meter long takes one second each way. It works in the dark and under cloud, as long as somebody winds it.",
      search: "how pendulum clocks keep time length of pendulum", read: ["Pendulum", "Pendulum"] }
  ],
  test: { kind: "dial", q: "Last night June measured the Pole Star at 47° above the horizon. Set the angle of the sundial's edge.", min: 0, max: 90, start: 90, answer: 47, tol: 2, unit: "°",
    method: "The Pole Star's height is your latitude: 47°. The edge should lean at the same angle, so it lies parallel to the Earth's axis.", gain: { people: 1 },
    vary: pick => { const a = pick([38, 42, 51, 55, 60]); return { q: `Last night June measured the Pole Star at ${a}° above the horizon. Set the angle of the sundial's edge.`, answer: a,
      method: `The Pole Star's height is your latitude: ${a}°. The edge should lean at the same angle, so it lies parallel to the Earth's axis.` }; } },
  decide: { q: "How should the valley keep time?", options: [
    { id: "sundial", label: "A sundial by the school", detail: "Needs nothing, ever. Useless in cloud and after dark.", effects: { people: 2 },
      outcome: "The children scratch the hour lines themselves, one every hour, all through a bright Saturday. On gray days school starts when June opens the door." },
    { id: "bell", label: "A pendulum clock and a bell", detail: "Everyone hears it, whatever the weather. Somebody has to wind it every day.", effects: { people: 1, food: 1 },
      outcome: "Osk builds it from mill parts, and Kit rings the hours. In the low fields people start stopping for lunch at the same time, and it turns out more gets done." },
    { id: "noon", label: "A noon line across the square", detail: "One line, one moment a day. Done this afternoon.", effects: { people: 1, power: 1 },
      outcome: "When the shadow of the post touches the line, it's noon. People set whatever they have by it and get on with the day." }
  ] },
  lesson: "The Pole Star's height above the horizon is your latitude. Tilt a sundial by the same angle and its shadow keeps the same hours all year."
},
{
  id: "flood", season: "spring", title: "The river comes up", who: "per", subject: "Rivers", slot: "river",
  teaser: "Per has seen this river flood before, and he says it will again.",
  scene: [
    "Per Lindqvist is 81 and has been watching the river since before breakfast. “It's the color,” he says. “Brown means it's cutting. When it was this brown in '63 it was in the hall by supper.”",
    "Three warm days, heavy rain, and all the snow above you melting at once. You need to know how much water is coming, and where you'd like it to go."
  ],
  topics: [
    { name: "How much water", q: "How do you measure a river without a machine?",
      primer: "Multiply how fast it's going by how big its cross-section is (width times average depth). For speed, drop in a stick and time it between two marks. Width × depth × speed gives cubic meters per second, called the discharge.",
      search: "how to measure river discharge float method", read: ["Discharge (hydrology)", "Discharge_(hydrology)"] },
    { name: "Floodplains", q: "What is the flat land beside a river for?",
      primer: "Rivers made that flat land by flooding it. When a river spreads across a meadow it slows down and gets shallower, and the water is held there instead of arriving downstream all at once. It leaves behind fine mud that crops like.",
      search: "floodplains room for the river explained", read: ["Floodplain", "Floodplain"] },
    { name: "Walls and channels", q: "What happens downstream when you wall a river in?",
      primer: "A bank (a levee) keeps water out of one place by making it higher and faster somewhere else. Digging the channel deeper moves water away sooner too, but faster water carries more mud and bites harder at its banks and at anything standing in it.",
      search: "how levees work and fail rivers", read: ["Levee", "Levee"] }
  ],
  test: { kind: "number", q: "How many cubic meters of water pass each second?", givens: ["A stick floats 30 meters in 20 seconds.", "The river here is 8 meters wide and about 1 meter deep."], answer: 12, unit: "m³ a second", tol: 0.03,
    method: "Speed: 30 ÷ 20 = 1.5 meters a second. Cross-section: 8 × 1 = 8 square meters. 1.5 × 8 = 12 cubic meters a second. (Rivers run a little slower near the bed, so the true figure is somewhat lower.)", gain: { water: 1 },
    vary: pick => { const [t, w, d, a] = pick([[15, 8, 1, 16], [20, 10, 1.2, 18], [12, 6, 2, 30], [25, 9, 1.5, 16.2]]); return { givens: [`A stick floats 30 meters in ${t} seconds.`, `The river here is ${w} meters wide and about ${d} meters deep.`], answer: a,
      method: `Speed: 30 ÷ ${t} = ${30 / t} meters a second. Cross-section: ${w} × ${d} = ${+(w * d).toFixed(2)} square meters. Multiply them: ${a} cubic meters a second.` }; } },
  decide: { q: "Where should the water go?", options: [
    { id: "levee", label: "Bank up the village side", detail: "Sandbags and earth, all night, everyone. The houses stay dry, and the river runs higher past the bridge.", effects: { people: 1, water: 1 },
      outcome: "By dawn there's a bank of earth as high as your chest, and the river is most of the way up it. The houses are dry. Two hundred people are asleep in their boots.",
      alts: [{ if: "bridge=rope", text: "The squeezed river comes up under the rope bridge and takes it. Tomas strings another within the week, higher.", effects: { food: -1 } },
        { if: "bridge=truss", text: "A tree trunk hits the timber bridge at midnight and cracks a brace. The other triangles hold.", effects: {} },
        { if: "bridge=arch", text: "The stone arch stands in it up to its shoulders, squeezed tighter by the load.", effects: { people: 1 } }] },
    { id: "meadow", label: "Let it into the low meadow", detail: "Cut a gap in the far bank and give the river somewhere to spread. You lose some early grazing.", effects: { food: 1, water: 1, people: -1 },
      outcome: "Per cuts the bank himself. The meadow turns into a lake, the river drops by a hand, and the herders aren't speaking to you. In June the grass there is the best anyone can remember." },
    { id: "channel", label: "Dig the channel deeper", detail: "Moves the water away faster. Faster water also bites harder.", effects: { water: 2, people: -1 },
      outcome: "It works, loudly. The river goes through like a train and takes three meters of bank with it below the mill. Osk walks the new edge with his hands in his pockets.",
      alts: [{ if: "bridge=rope", text: "One of the rope bridge's posts goes with the bank. It's a week before anyone can cross.", effects: { food: -1 } }] }
  ] },
  lesson: "Discharge is speed times cross-section. A flood has to go somewhere: hold it back in one place and it goes higher and faster in another, unless you give it room."
},

// ---------------------------------------------------------------- summer
{
  id: "mill", season: "summer", title: "Osk's wheel", who: "osk", subject: "Energy", slot: "mill",
  teaser: "Osk thinks the river could light the whole village.",
  scene: [
    "Osk Tallis keeps the mill, and since the road went he's had no fuel for the generator. He's been looking at the stream beside it instead. “All day long it falls three meters and does nothing,” he says. “It's a bit rude, really.”",
    "He has a dynamo and plenty of opinions. He needs to know how much power is there before he builds a wheel for it."
  ],
  topics: [
    { name: "Power in falling water", q: "How much power is in a stream?",
      primer: "It depends on two things: how much water falls each second, and how far. A liter of water weighs one kilogram. Multiply kilograms per second by the height in meters and by 9.81 (gravity), and you get watts.",
      search: "how to calculate hydro power flow and head", read: ["Hydropower", "Hydropower"] },
    { name: "Water wheels", q: "Why does it matter where the water hits the wheel?",
      primer: "An undershot wheel is pushed from below by the current and wastes most of the energy. An overshot wheel takes water in buckets at the top and lets its weight do the work all the way down. It gets a far bigger share, but it needs a real drop.",
      search: "overshot vs undershot water wheel efficiency", read: ["Water wheel", "Water_wheel"] },
    { name: "Turbines", q: "What does a turbine do better, and worse?",
      primer: "A turbine spins fast in a pipe, which suits a dynamo, and gets a lot out of a small space. It also hates leaves, grit and ice, and when a part breaks you need that exact part.",
      search: "small hydro turbine how it works micro hydro", read: ["Water turbine", "Water_turbine"] }
  ],
  test: { kind: "number", q: "How many watts does the falling water carry, before any losses?", givens: ["200 liters fall every second (200 kilograms).", "They fall 3 meters.", "Gravity: 9.81"], answer: 5886, unit: "watts", tol: 0.03,
    method: "200 × 9.81 × 3 = 5,886 watts, nearly 6 kilowatts. Any real wheel will catch only part of it.", gain: { power: 1 },
    vary: pick => { const [q, h] = pick([[150, 4], [250, 2], [180, 5], [120, 3]]); const a = Math.round(q * h * 9.81); return { givens: [`${q} liters fall every second (${q} kilograms).`, `They fall ${h} meters.`, "Gravity: 9.81"], answer: a,
      method: `${q} × 9.81 × ${h} = about ${a.toLocaleString("en-US")} watts. Any real wheel will catch only part of it.` }; } },
  decide: { q: "What should Osk build?", options: [
    { id: "overshot", label: "An overshot wheel", detail: "Big, slow and heavy, with a wooden channel to carry water to the top. Catches most of the power.", effects: { power: 3, people: -1 },
      outcome: "It takes eight people to lift it into place. When the first bucket fills, the wheel thinks about it, and then it goes. That night there are lights in windows that haven't had them since autumn." },
    { id: "undershot", label: "An undershot wheel", detail: "Simple enough to finish by Sunday. Catches perhaps a quarter of the power.", effects: { power: 1, people: 1 },
      outcome: "It's turning by the weekend. There's enough for the clinic, the school and a lamp in the hall, where people start bringing their mending." },
    { id: "turbine", label: "A turbine made from scrap", detail: "The most power for its size. If it breaks, nobody here can make the parts.", effects: { power: 3, water: -1 },
      outcome: "Osk builds it from a pump, a bicycle and something he won't identify. It whines like a hornet and works very well. He checks the screen for leaves four times a day." }
  ] },
  lesson: "Power from falling water is weight per second times height. How much you keep depends on the machine, and the best machine is partly the one you can still mend in January."
},
{
  id: "bees", season: "summer", title: "Forty trees, no apples", who: "bridie", subject: "Pollination", slot: "bees",
  teaser: "The orchard is in full bloom, and Bridie doesn't expect any apples.",
  scene: [
    "The old orchard has forty trees, all planted by one man, all the same apple, because he liked that one. They're white with blossom, and there are bees in them.",
    "“Looks lovely,” says Bridie. “It did last year too. I got a bucket and a half.”"
  ],
  topics: [
    { name: "How an apple starts", q: "What has to happen to a flower before there's an apple?",
      primer: "Pollen from one flower has to reach another and fertilize it. Only then does the base of the flower swell into fruit. An apple with a lopsided shape often got too little pollen, so some of its seeds never formed.",
      search: "how apple blossom becomes an apple pollination", read: ["Pollination", "Pollination"] },
    { name: "Choosy trees", q: "Why won't an apple tree accept its own pollen?",
      primer: "Most apple varieties reject pollen from their own kind, which keeps the species mixed. Every tree of one variety is a graft, a piece of the same original tree, so to an apple tree an orchard of one variety is a single plant. It needs a different variety in flower nearby.",
      search: "apple trees self incompatible cross pollination variety", read: ["Self-incompatibility", "Self-incompatibility"] },
    { name: "Who carries it", q: "Is it only honeybees?",
      primer: "Honeybees are one kind among roughly 20,000 bee species. Many wild ones, like mason bees and bumblebees, are better at apple blossom and fly in cooler weather. They need flowers from spring to autumn and somewhere undisturbed to nest.",
      search: "wild bees vs honeybees apple pollination mason bees", read: ["Bee", "Bee"] }
  ],
  test: { kind: "pick", q: "Forty healthy trees of the same variety, all in flower, with bees working them. Why so few apples?",
    options: [
      { t: "They need pollen from a different variety", ok: true },
      { t: "There aren't enough bees", note: "There are plenty. They're carrying the wrong pollen very efficiently." },
      { t: "The trees are too old to fruit", note: "Healthy apple trees can crop for many decades." },
      { t: "Too many flowers on each tree", note: "Lots of blossom is a good sign. It's what happens next that fails." }
    ],
    method: "All forty are grafts of one tree, and that variety won't accept its own pollen. Bridie grafts a branch of another variety onto every fifth tree.", gain: { food: 1 } },
  decide: { q: "The new grafts will need carrying from tree to tree. By whom?", options: [
    { id: "hives", label: "Honeybees, in hives", detail: "Honey and wax as well. Somebody has to learn to keep them alive over winter.", effects: { food: 2, water: -1 },
      outcome: "Six hives, painted by the school, so one of them has a face. Per turns out to have kept bees for forty years and never thought to mention it." },
    { id: "flowers", label: "Wild bees, and flowers to keep them", detail: "Leave the edges unmown and sow wildflowers. Slow the first year, then it looks after itself.", effects: { food: 1, people: 1 },
      outcome: "The edges of everything go blue, yellow and red. By August you can hear the orchard from the bridge." },
    { id: "brushes", label: "People, with brushes", detail: "It works, and is really done in some orchards. It takes everyone, for a week, up ladders.", effects: { food: 2, people: -1 },
      outcome: "Every flower, by hand, with a brush of feathers. The crop is very good. Nobody wants to do it again." }
  ] },
  lesson: "Fruit is the result of a delivery. Most apples need pollen from a different variety, and something has to carry it."
},
{
  id: "fire", season: "summer", title: "Smoke on the ridge", who: "tomas", subject: "Fire", slot: "forest",
  teaser: "It hasn't rained in a month, and there's lightning about.",
  scene: [
    "No rain for five weeks. The needles under the pines crackle when you walk on them. Last night lightning hit the ridge, and this morning Tomas put out a smoldering stump with his hat.",
    "“Next time it might not wait for me,” he says. “If that forest goes, the wind brings it to us.”"
  ],
  topics: [
    { name: "The fire triangle", q: "What three things does every fire need?",
      primer: "Heat, fuel and oxygen. Take any one away and the fire goes out. In a forest you can't do much about the air or the lightning, so nearly everything firefighters do ahead of time is about fuel: removing it, breaking it up, or making it wet.",
      search: "fire triangle explained heat fuel oxygen wildfire", read: ["Fire triangle", "Fire_triangle"] },
    { name: "Slope and wind", q: "Why is a hill dangerous when it's burning?",
      primer: "Flames and hot air lean uphill, drying and heating the fuel above before the fire arrives. As a rule of thumb, a fire doubles its speed for every 10° the slope steepens. Wind does the same thing on the flat.",
      search: "why wildfire moves faster uphill", read: ["Wildfire", "Wildfire"] },
    { name: "Embers", q: "How do houses catch fire when the forest is a long way off?",
      primer: "Often it isn't the wall of flame. Wind carries burning embers ahead of the fire, sometimes for kilometers, and they land in gutters, on dry thatch and in woodpiles. Clearing the few meters around a house makes a real difference.",
      search: "how embers ignite homes wildfire", read: ["Firebreak", "Firebreak"] }
  ],
  test: { kind: "pick", q: "A fire starts halfway up the slope on a still evening. Which way will it run fastest?",
    options: [
      { t: "Uphill", ok: true },
      { t: "Downhill, like water", note: "Heat rises. The fuel below stays cooler." },
      { t: "Sideways along the slope", note: "It will spread that way, but more slowly." },
      { t: "The same in all directions", note: "Only on flat ground with no wind." }
    ],
    method: "Flames lean into the slope and heat what's above them. That's why you never try to outrun a fire uphill.", gain: { people: 1 } },
  decide: { q: "How do you get ready?", options: [
    { id: "break", label: "Cut a firebreak across the slope", detail: "A bare strip twenty meters wide, down to the soil. Hard work, and it shows.", effects: { people: 1, power: 1, food: -1 },
      outcome: "You can see the strip from anywhere in the valley, like a parting in hair. In August a fire comes down to it, looks across, and burns out. The cut trees fill every woodshed." },
    { id: "burn", label: "Burn the undergrowth on purpose", detail: "Small fires on a damp, still morning, with everyone watching. Takes nerve.", effects: { food: 1, people: 1, water: -1 },
      outcome: "Per knows how: small strips, against the wind, buckets every ten steps. The ridge is black for a month. Then it's greener than anything around it, and the deer move in." },
    { id: "barrels", label: "Clear around the houses, fill barrels", detail: "Leave the forest and protect the village from embers.", effects: { water: 1, people: 1 },
      outcome: "Woodpiles move, gutters are cleared, and there's a barrel at every corner. When the ridge smokes in August, embers come down like snow, and people walk about stamping on them." }
  ] },
  lesson: "Fire needs heat, fuel and air, and it climbs. Since you can't control the lightning, you work on the fuel, starting with whatever is closest to the house."
},
{
  id: "milk", season: "summer", title: "Sour by noon", who: "bridie", subject: "Heat", slot: "cool",
  teaser: "The milk is spoiling by noon, and there's no ice until winter.",
  scene: [
    "It's thirty-three degrees in the shade, and Bridie has poured another churn of milk into the pig trough. “Sour by noon. The pigs are having a wonderful summer.”",
    "June says she once read about a refrigerator made of two clay pots. Bridie says she'll believe it when it has butter in it."
  ],
  topics: [
    { name: "Cooling by drying", q: "Why does wet skin feel cold in a breeze?",
      primer: "Turning liquid water into vapor takes a lot of heat, and it takes it from whatever the water is sitting on. That's what sweat is for. The drier and breezier the air, the faster water evaporates and the more it cools.",
      search: "evaporative cooling explained why sweating cools you", read: ["Evaporative cooler", "Evaporative_cooler"] },
    { name: "Two clay pots", q: "How do two pots and some sand make a cooler?",
      primer: "Put a small pot inside a big one, fill the gap with wet sand, and cover it with a damp cloth. Water seeps through the outer pot and evaporates, pulling heat out of the inside. In dry, moving air it can be many degrees cooler in there. In still, damp air it hardly works.",
      search: "zeer pot clay pot refrigerator how to make", read: ["Pot-in-pot refrigerator", "Pot-in-pot_refrigerator"] },
    { name: "Under the ground", q: "Why is a cellar cool in summer and never freezes in winter?",
      primer: "Soil passes heat along slowly. A few meters down, summer barely arrives before winter cancels it, so the ground stays close to the average temperature of the whole year.",
      search: "root cellar how it works ground temperature depth", read: ["Root cellar", "Root_cellar"] }
  ],
  test: { kind: "pick", q: "June has made the clay-pot cooler. Where will it stay coldest?",
    options: [
      { t: "In a shady doorway with a breeze", ok: true },
      { t: "In a closed, damp cupboard", note: "The air in there soon holds all the water it can, and drying stops." },
      { t: "On a sunny windowsill", note: "Water does dry faster in the sun, but the sun puts back more heat than it takes away." },
      { t: "Wrapped in a thick blanket", note: "A blanket keeps the heat out, but keeps the moisture in, so nothing evaporates." }
    ],
    method: "It cools by evaporating, so it needs dry, moving air and no sun.", gain: { food: 1 } },
  decide: { q: "How will the valley keep its food?", options: [
    { id: "cellar", label: "Dig a cellar into the hill", detail: "Big enough for everyone's milk, roots and apples. A lot of digging in this heat.", effects: { food: 2, people: -1 },
      outcome: "Behind a low door in the hillside it's eleven degrees, all day, every day. People find reasons to go and check on their turnips." },
    { id: "pots", label: "Clay pots for every kitchen", detail: "Cheap and quick. Only as good as the breeze, and they drink water.", effects: { food: 1, people: 1, water: -1 },
      outcome: "The potter's kiln runs for a week. Soon every shady doorstep has one, with a damp cloth on its head. Bridie's has butter in it." },
    { id: "cheese", label: "Turn the milk into cheese", detail: "Take out the water, add salt, and it keeps for months. Uses fuel now, feeds you later.", effects: { food: 2, power: -1 },
      outcome: "The first wheels are terrible. The fourth batch isn't. By August there's a shelf of forty, and a rota for turning them." }
  ] },
  lesson: "Food spoils because small things grow in it. Cold slows them down, and so does taking away the water. Evaporation and deep soil are two ways to get cold for nothing."
},
{
  id: "heat", season: "summer", title: "The hottest day", who: "ines", subject: "First aid", slot: "shade",
  teaser: "The hay has to come in during the hottest week of the year.",
  scene: [
    "The hay is ready and so is a thunderstorm, two days off. Everyone's in the field. At eleven o'clock Ines comes across the stubble faster than you've ever seen her move.",
    "“That's three people sitting down who didn't mean to,” she says. “I need to know which one to run to. And then I need you to change how this is being done.”"
  ],
  topics: [
    { name: "How a body cools itself", q: "What stops you overheating, and when does it fail?",
      primer: "Your body makes heat whenever it works, and sheds most of it by sweating. That fails when you run short of water, when the air is too humid for sweat to dry, or when you simply make heat faster than you can lose it.",
      search: "how the body regulates temperature in heat sweating", read: ["Thermoregulation", "Thermoregulation"] },
    { name: "Exhaustion or stroke", q: "How do you tell heat exhaustion from heat stroke?",
      primer: "Heat exhaustion is heavy sweating, thirst, headache, cramps and weakness. Heat stroke is when the body has lost control of its temperature, usually at 40 °C or more, and the brain is affected: confusion, slurred speech, collapse. That one is an emergency.",
      search: "heat exhaustion vs heat stroke signs first aid", read: ["Heat stroke", "Heat_stroke"] },
    { name: "Cooling someone fast", q: "What do you do first?",
      primer: "For heat stroke, call for emergency help and start cooling at once: shade, clothes loosened, cold water over as much of them as possible, or into a cold bath if there is one, and fan them. Don't give a drink to someone who's confused. Minutes matter.",
      search: "heat stroke first aid cool first transport second", read: ["Heat illness", "Heat_illness"] }
  ],
  test: { kind: "pick", q: "Three people are sitting in the stubble. Which one does Ines run to?",
    options: [
      { t: "The one who doesn't seem to know where he is", ok: true },
      { t: "The one who's soaked in sweat and very thirsty", note: "He needs shade and water soon, but his body is still coping." },
      { t: "The one holding a cramped leg", note: "Painful, but it's an early warning and not the emergency." },
      { t: "Whoever sat down first", note: "How long ago matters less than how they are now." }
    ],
    method: "Confusion means the heat has reached the brain: heat stroke. They get him into the cold stream up to his neck, and by evening he's complaining about it. In real life, call your emergency number first.", gain: { people: 1 } },
  decide: { q: "The storm is still two days off. How does the work go on?", options: [
    { id: "rest", label: "Nobody works from noon to four", detail: "Start before dawn, stop in the heat, start again at dusk. Some hay may not make it.", effects: { people: 2, food: -1 },
      outcome: "At noon the field empties and the whole valley lies down under trees. The last cart comes in by lantern, with the first drops. A corner of the hay is lost. Nobody else is." },
    { id: "shade", label: "Shade at the field, water every twenty minutes", detail: "Awnings, buckets and someone whose only job is to make people drink.", effects: { people: 1, food: 1, water: -1 },
      outcome: "Kit is given a bucket, a whistle and complete authority. People drink when he says so. The hay is in with an hour to spare." },
    { id: "push", label: "Push on and get it in", detail: "One bad day to save the winter feed.", effects: { food: 2, people: -2 },
      outcome: "Every last stalk is in the barn. Four people are in the clinic. They'll all be fine, Ines says, and then she says some other things." }
  ] },
  lesson: "Sweating is the body's cooling, and confusion is the sign that it has failed. Treat that as an emergency: get help, and get them cold."
},
{
  id: "meadow", season: "summer", title: "Everyone's grass", who: "per", subject: "Economics", slot: "meadow",
  teaser: "The herders are quarreling over the meadow that everybody shares.",
  scene: [
    "The high meadow belongs to nobody, so it belongs to everyone, and this summer everyone has brought a few more sheep. The grass is going yellow in the middle.",
    "“I'd be a fool to take mine off,” says one of the herders, “when he'd only put on two more.” The other herder agrees that he would. Per looks at you to see what you'll do."
  ],
  topics: [
    { name: "The commons problem", q: "Why do sensible people wear out what they share?",
      primer: "Each extra sheep is worth its whole price to its owner, while the damage to the grass is split among everybody. So adding one more makes sense for each herder, right up until the meadow fails for all of them. It's called the tragedy of the commons.",
      search: "tragedy of the commons explained", read: ["Tragedy of the commons", "Tragedy_of_the_commons"] },
    { name: "People who solved it", q: "Is it always a tragedy?",
      primer: "No. Elinor Ostrom won a Nobel prize for studying places that share well for centuries. They tend to have rules made by the users themselves, neighbors who can see each other keeping them, and small penalties first. In the Swiss village of Törbel, you could send only as many cows up as you could feed all winter.",
      search: "Elinor Ostrom managing the commons rules explained", read: ["Elinor Ostrom", "Elinor_Ostrom"] },
    { name: "Carrying capacity", q: "How many sheep can a meadow feed?",
      primer: "Grass grows back at a certain rate, and only if enough leaf is left to grow from. Work out how much grows in a day, set aside what must be left, and divide the rest by what one animal eats. More animals than that, and each day starts with less grass than the last.",
      search: "carrying capacity grazing explained", read: ["Carrying capacity", "Carrying_capacity"] }
  ],
  test: { kind: "number", q: "How many sheep can the meadow feed without shrinking?", givens: ["The meadow grows 450 kg of grass a day.", "A third of that has to be left to grow back.", "A sheep eats 1.5 kg a day."], answer: 200, unit: "sheep", tol: 0.02,
    method: "Leave a third: 450 − 150 = 300 kg to eat. 300 ÷ 1.5 = 200 sheep. There are 260 up there now.", gain: { food: 1 },
    vary: pick => { const [g, a] = pick([[360, 160], [540, 240], [405, 180], [495, 220]]); return { givens: [`The meadow grows ${g} kg of grass a day.`, "A third of that has to be left to grow back.", "A sheep eats 1.5 kg a day."], answer: a,
      method: `Leave a third: ${g} − ${g / 3} = ${g * 2 / 3} kg to eat. ${g * 2 / 3} ÷ 1.5 = ${a} sheep. There are more than that up there now.` }; } },
  decide: { q: "What do you do about the meadow?", options: [
    { id: "rules", label: "Have the herders write the rules", detail: "Shut them in the hall until they agree on numbers. Slow, and it only works if they mean it.", effects: { food: 1, people: 1 },
      outcome: "It takes two evenings and a cheese. The rule they come out with is stricter than yours would have been. They count each other's sheep every Sunday, with great enjoyment." },
    { id: "fences", label: "Divide it with fences", detail: "Everyone looks after their own piece. Some pieces have the stream on them, and some don't.", effects: { food: 2, people: -1 },
      outcome: "The grass recovers fast, because now each worn patch is somebody's own fault. The family without the stream carries water up every morning, past the family with it." },
    { id: "open", label: "Leave it until autumn", detail: "It may sort itself out, and there'll be wool and meat whatever happens.", effects: { food: 1, power: 1, people: -1 },
      outcome: "It does sort itself out, in a way. There's plenty of wool to keep people warm. By September there's also a brown patch you can see from the school, and sixty thin sheep come down early because there's nothing up there to stay for." }
  ] },
  lesson: "When the gain is yours and the cost is shared, everyone takes a little too much. Fences and orders can fix that, and so can people making and keeping their own rules."
},
{
  id: "music", season: "summer", title: "Midsummer night", who: "june", subject: "Sound", slot: "music",
  teaser: "There'll be music at midsummer, if June can get the fiddle finished.",
  scene: [
    "Midsummer. For one evening nobody is allowed to fix anything. June is making a second fiddle so that Kit can play along with Per, and she's stuck on the strings.",
    "“This one's a good A,” she says, plucking it. “I want him to be able to play the note a fifth above it, on the same string. Where does his finger go?”"
  ],
  topics: [
    { name: "String and pitch", q: "What makes one string sound higher than another?",
      primer: "A string sounds higher when it's shorter, tighter or lighter. Press it against the neck and only the rest of it vibrates, so you've made it shorter. Halve the length and the note jumps up exactly one octave.",
      search: "how string length affects pitch guitar physics", read: ["String vibration", "String_vibration"] },
    { name: "Simple ratios", q: "Why do some notes sound good together?",
      primer: "The notes people find sweetest together come from simple fractions of a string. One half gives the octave. Two thirds gives the fifth, the first jump in “Twinkle, Twinkle.” Three quarters gives the fourth. The Greeks knew this from experiments with strings.",
      search: "Pythagoras music ratios octave fifth string", read: ["Perfect fifth", "Perfect_fifth"] },
    { name: "Where sound goes", q: "Why can you hear every word in an old Greek theater?",
      primer: "Sound spreads out and gets quieter with distance. Hard surfaces behind and around it bounce some back. Rising rows of stone seats give everybody a clear line to the stage and scatter the low rumble of the crowd, so voices stand out.",
      search: "acoustics of ancient Greek theatre Epidaurus explained", read: ["Architectural acoustics", "Architectural_acoustics"] }
  ],
  test: { kind: "number", q: "The string is 33 cm long. How much of it should be left sounding to play a fifth higher?", givens: ["Half the string gives an octave higher.", "Two thirds gives a fifth higher."], answer: 22, unit: "cm", tol: 0.03,
    method: "Two thirds of 33 cm is 22 cm. Kit's finger goes 11 cm from the end of the neck.", gain: { people: 1 },
    vary: pick => { const [l, a] = pick([[36, 24], [30, 20], [39, 26], [63, 42]]); return { q: `The string is ${l} cm long. How much of it should be left sounding to play a fifth higher?`, answer: a, method: `Two thirds of ${l} cm is ${a} cm.` }; } },
  decide: { q: "Where should they play?", options: [
    { id: "bowl", label: "In the hillside, on stone seats", detail: "Cut rows into the slope. A week's work for something you'll have forever.", effects: { people: 2, food: -1 },
      outcome: "Everyone hears everything, including what Bridie says about Osk's dancing. For years afterward it's where the valley goes to decide things." },
    { id: "hall", label: "In the hall, with the lamps lit", detail: "Warm, dry and loud. Uses power.", effects: { people: 2, power: -1 },
      outcome: "It's hot and packed and the windows shake. Somebody opens the doors at midnight, and people dance out into the square and don't notice." },
    { id: "lake", label: "On a raft on the lake", detail: "Cool air over cold water bends sound back down, so it carries.", effects: { people: 1, water: 1 },
      outcome: "Two fiddles on a raft, one lantern, no wind. The far farm, two kilometers off, says afterward that they heard every note, and that Kit was flat." }
  ] },
  lesson: "Pitch comes from length, and the harmonies people love are simple fractions of it: a half for the octave, two thirds for the fifth."
});
