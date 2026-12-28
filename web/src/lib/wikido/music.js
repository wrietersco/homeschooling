// Wikido's background music: 35 instrumental moods made with Google Lyria 4
// (functions/scripts/generate-wikido-music.mjs) and the rules that pick one for
// the page a child is on. Matching is local and instant, so it also works for
// worlds generated later in the Studio.
import { ancestorChain } from "./tree.js";

// Grouped as the Mood menu shows them. Ids are saved in listeners' browsers and
// name the files, so never rename one.
export const wikidoMusicGroups = [
  ["Space", [
    ["space", "Among the stars"],
    ["nebula", "Birth of stars"],
    ["planets", "Dance of the planets"],
    ["sun", "The golden Sun"],
    ["collision", "When worlds collide"],
    ["night", "Night sky and auroras"],
  ]],
  ["Earth and weather", [
    ["ocean", "Waves and water"],
    ["deepsea", "Glowing deep sea"],
    ["rain", "Rain and clouds"],
    ["forest", "Green and growing"],
    ["rainforest", "Rainforest"],
    ["savanna", "African savanna"],
    ["desert", "Desert journey"],
    ["mountains", "High mountains"],
    ["ice", "Snow and ice"],
    ["power", "Storm and fire"],
  ]],
  ["Living things", [
    ["animals", "Animal parade"],
    ["insects", "Tiny world"],
    ["birds", "Birds in flight"],
    ["body", "Inside the body"],
    ["seed", "Seed to flower"],
  ]],
  ["Places", [
    ["city", "Busy town"],
    ["village", "Village morning"],
    ["turkish", "Turkish garden"],
    ["square", "European square"],
    ["britain", "British Isles"],
    ["eastasia", "East Asia"],
  ]],
  ["People and ideas", [
    ["wonder", "Wonder"],
    ["history", "Long ago"],
    ["builders", "Master builders"],
    ["serene", "Quiet courtyard"],
    ["courage", "Courage and service"],
    ["festival", "Festival day"],
    ["discovery", "Discovery lab"],
    ["machines", "Clever machines"],
  ]],
].map(([label, list]) => ({
  label,
  tracks: list.map(([id, title]) => ({ id, title, src: `/wikido/music/${id}.mp3` })),
}));
export const wikidoMusicTracks = wikidoMusicGroups.flatMap((g) => g.tracks);

export const DEFAULT_MOOD = "wonder";
export const musicTrack = (id) => wikidoMusicTracks.find((t) => t.id === id) || null;

// Whole words (with simple plurals); earlier moods win a tie.
const words = (list) => new RegExp(`\\b(?:${list})(?:s|es)?\\b`, "gi");
const RULES = [
  ["serene", words("mosque|masjid|prayer|pray|quran|qur'an|ramadan|eid|hajj|makkah|mecca|madinah|medina|faith|sacred|worship|minaret")],
  ["space", words("space|solar system|star|stellar|nebula|galax(?:y|ie)|planet|moon|inside the sun|astronom(?:y|er)|astronaut|rocket|comet|asteroid|telescope|universe|looking up|solar wind|aurora")],
  ["ice", words("ice|icy|iceberg|glacier|snow|antarctica|antarctic|arctic|polar|frozen|penguin|katabatic")],
  ["ocean", words("ocean|sea|seafloor|coral|reef|underwater|whale|dolphin|shark|river|delta|lake|water|waterfall|rain|vapor|droplet|cloud|eel")],
  ["power", words("volcano|volcanic|earthquake|storm|hurricane|tornado|lightning|tectonic|plate|magma|lava|flood|wind|weather|climate|atmosphere|core")],
  ["desert", words("desert|bedouin|nomad|camel|dune|oasis|arabia|sahara|africa|black tent")],
  ["mountains", words("mountain|mountaineer|peak|summit|karakoram|himalaya|himalayan|alpine|alps|everest|k2|sherpa|porter|climb|climbing|markhor|balti|valley|spine|base camp|steep")],
  ["history", words("history|ancient|empire|roman|rome|castle|fortress|fort|medieval|stone age|civili[sz]ation|ziggurat|uruk|heritage|past|museum|masterpiece|vault|ruin|king|queen|royal|marble|carvings")],
  ["courage", words("army|soldier|military|uniform|training|discipline|artillery|tank|weapon|bomb|explosive|courage|hero|leader|government|parliament|democracy|nation|diplomatic|friendship|freedom|independence|vote|jinnah|allama iqbal|trust|pakistan")],
  ["discovery", words("brain|neuron|nerve|sense|cell|microbe|fungus|chloroplast|body|bone|human|heart|science|scientist|laboratory|lab|experiment|invisible|insect|survival|why we talk|sun kitchen|solar powered|photosynthesis")],
  ["machines", words("tool|machine|robot|computer|technology|tech|engine|plumbing|carving|craftsman|factory|invention|vehicle|transport|getting around|carousel|bridge|builder|building technique|spear|sharpener")],
  ["animals", words("animal|wildlife|cat|dog|lion|tiger|cheetah|panther|rabbit|bird|frog|tadpole|butterfly|caterpillar|chameleon|bat|pet|minibeast|zoo|creature")],
  ["forest", words("forest|jungle|tree|plant|flower|sunflower|seed|garden|meadow|leaf|leaves|germination|chrysalis|life cycle|green|park|landscape|nature|living thing|life changes")],
  ["city", words("city|cities|town|bazaar|market|street|road|food|biryani|taste|culture|tradition|festival|school|village|home|house|gate|lahore|london|paris|edinburgh|europe today")],
];

// Narrower moods, read from what a page is called. The first that matches wins,
// so a subject beats a place and both beat the general words above. Keep these
// strict: they are never tried on story text, where "the Sun" or "rain" is
// mentioned everywhere.
const SUBJECTS = [
  ["night", words("aurora|northern lights|night sky|stargazing|looking up")],
  ["collision", words(
    "asteroid(?!s? belt)|meteor|space rock|sky explosion|flash in the sky|how a crater forms|kinds of craters|" +
    "ocean impact|decides an impact|impacts on other worlds|gifts from impacts|" +
    "(?:planets|stars|galaxies|giants) (?:crash|collide)|cosmic collision|galaxies meet|" +
    "planet falls into a star|star comes to a planet|day that changed earth|long (?:dim|dark) winter")],
  ["sun", words("inside the sun|suns? (?:core|surface|layer)|sun.s (?:core|surface|layer|energetic)|sunspot|solar flare|solar wind")],
  ["nebula", words("nebulae?|stellar nursery|star life cycle|birth of (?:a )?star|what is a star")],
  ["planets", words(
    "(?<!beyond (?:our |the )?)solar system|(?:rocky|giant) planet|mercury|venus|mars|jupiter|saturn|uranus|neptune|" +
    "great red spot|ice giant|ring (?:gap|piece|chunk)")],
  ["insects", words("insect|minibeast|butterfly|butterflies|caterpillar|chrysalis|bee|beehive|ant|ladybird|beetle|dragonfly")],
  ["birds", words("bird|eagle|falcon|parrot|owl|swan")],
  ["body", words(
    "human body|your body|human being|brain|neuron|nerve|our senses|inside a bone|your bones|skeleton|lung|" +
    "(?:your|human) heart|blood cell|stomach|digestion|muscle|lobe")],
  ["seed", words("seed|germination|sunflower|sprouting|blossom|flower")],
  ["deepsea", words("deep (?:sea|ocean|blue ocean)|of the deep|hydrothermal|seafloor|abyss|ocean zones|europa|anglerfish")],
  ["rainforest", words("rain ?forest|jungle|amazon|toucan|orangutan|chameleon")],
  ["rain", words("rain|raindrop|vapor|vapour|droplet|cloud|water cycle")],
  ["savanna", words("savanna|savannah|serengeti|africa|african|(?<!(?:sea|mountain) )lion|giraffe|elephant|zebra|cheetah")],
  ["festival", words("festival|carnival|mela|basant|carousel|park rides|birthday|new year")],
];

// Where a page is. These also colour a place's culture, people and food pictures.
const PLACES = [
  ["turkish", words("turkiye|türkiye|turkish|istanbul|cappadocia|iznik|rize|hierapolis|pamukkale|derinkuyu")],
  ["britain", words("united kingdom|britain|british|england|scotland|scottish|wales|london|edinburgh|tower bridge")],
  ["village", words("(?<!balti mountain )village|punjab|punjabi|countryside|walled city|city gates lahore")],
  ["square", words(
    "europe today|european (?:city|culture|food|union)|taste of europe|tapestry of traditions|" +
    "welcome to europe|paris|town square|piazza")],
  ["eastasia", words("asia(?!.*\\bfood\\b)|china|chinese|japan|japanese|korea|korean|tokyo|beijing")],
];
const BUILDERS = words("builder|architect|architecture|wonderful buildings|great buildings|ziggurat|pyramid|fortress|city walls");

const firstMatch = (rules, text) => rules.find(([, pattern]) => String(text || "").search(pattern) >= 0)?.[0] || "";

// What a page's name says: sacred places stay quiet whatever else they are.
function titleMood(text) {
  const general = bestMood(text);
  if (general === "serene") return general;
  return firstMatch(SUBJECTS, text) || firstMatch(PLACES, text) ||
    (String(text || "").search(BUILDERS) >= 0 ? "builders" : general);
}
const PLACE_LENSES = new Set(["culture", "people", "food", "school", "sports"]);

// Perspective pictures say what they are about in their lens id.
const LENS_MOODS = {
  food: "city", culture: "city", people: "city", school: "city", festivals: "festival", sports: "city",
  history: "history", architecture: "builders",
  wildlife: "animals", environment: "forest", landscapes: "forest", geography: "mountains",
  climate: "power", science: "discovery", transport: "machines",
  government: "courage", faith: "serene", religion: "serene", space: "space",
};

// The mood with the most different matching words in `text`, or "".
function bestMood(text) {
  let best = "";
  let score = 0;
  for (const [mood, pattern] of RULES) {
    const found = new Set((String(text || "").match(pattern) || []).map((w) => w.toLowerCase()));
    if (found.size > score) { best = mood; score = found.size; }
  }
  return best;
}

const titleOf = (scene) => `${scene?.title || ""} ${String(scene?.id || "").replace(/-/g, " ")}`;

export function moodForScene(pack, sceneId) {
  const scene = pack?.scenes?.[sceneId];
  if (!scene) return DEFAULT_MOOD;
  const isRoot = sceneId === pack.rootSceneId;
  if (isRoot && pack.view === "globe") return DEFAULT_MOOD;
  if (scene.perspectiveOf && LENS_MOODS[scene.lens]) {
    if (PLACE_LENSES.has(scene.lens)) return firstMatch(PLACES, titleOf(scene)) || LENS_MOODS[scene.lens];
    if (["landscapes", "environment"].includes(scene.lens) && /\brain ?forest/i.test(scene.narration || "")) return "rainforest";
    return LENS_MOODS[scene.lens];
  }

  const world = `${pack.title || ""} ${String(pack.id || "").replace(/-/g, " ")}`;
  // 1. what the page is called
  const own = titleMood(titleOf(scene));
  if (own) return own;
  // 2. a world's front page is about the world itself
  if (isRoot && titleMood(world)) return titleMood(world);
  // 3. what the page talks about, if it clearly leans one way
  const story = `${scene.narration || ""} ${(scene.hotspots || []).map((h) => h.label).join(" ")}`;
  const told = bestMood(story);
  if (told) return told;
  // 4. where the page sits: nearest ancestor, then the world
  for (const id of ancestorChain(pack.scenes, sceneId).reverse()) {
    if (id === pack.rootSceneId && pack.view === "globe") continue;
    const inherited = titleMood(titleOf(pack.scenes[id]));
    if (inherited) return inherited;
  }
  return titleMood(world) || DEFAULT_MOOD;
}

// A world's own tracks play in a shuffled round with no immediate repeat.
export function shuffledTracks(tracks, previousId = "", random = Math.random) {
  const result = [...tracks];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  if (result.length > 1 && result[0].id === previousId) {
    [result[0], result[1]] = [result[1], result[0]];
  }
  return result;
}
