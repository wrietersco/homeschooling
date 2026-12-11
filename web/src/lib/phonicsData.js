// Data for the Phonics Playground (/phonics) — a free-play sound-building game
// any child can use, with no curriculum assignment attached.
//
// A "sound" is one grapheme-phoneme correspondence (GPC): a single letter sound
// (/b/) or a digraph (/sh/). Every sound maps to a short recorded "pure sound"
// clip bundled under /audio/phonics/ (see ATTRIBUTION.md there — clips come
// from the MIT-licensed Buzzphonics project, UK synthetic-phonics style).
//
// Drag & drop joins these sounds into words on the canvas; the whole-word voice
// ("cat!") comes from the shared useSpeech() TTS composable.

import { isLexiconWord } from "./phonicsLexicon.js";

export const CLIP_BASE = "/audio/phonics/";

// Where each recording is audible, [start, end] in seconds (5% of peak). The
// files pad up to 2 s of silence, which the blended pass skips so the sounds
// run together. Re-measure a clip if its file is replaced.
export const CLIP_SOUND_WINDOWS = {
  a: [0.19, 0.44], ai: [0.25, 1.01], air: [0.3, 1.38], ar: [0.12, 1.29], b: [0.13, 0.79],
  c: [0, 0.32], ch: [0, 0.23], d: [0.3, 0.64], e: [0.13, 0.77], ear: [0, 0.5],
  ee: [0.3, 1.13], er: [0, 0.63], f: [0.12, 1.15], g: [0.12, 1.04], h: [0.12, 1.47],
  i: [0.13, 0.8], igh: [0.12, 0.67], j: [0.12, 0.49], l: [0, 0.28], m: [0.12, 1.43],
  n: [0, 1.09], ng: [0.12, 0.61], o: [0.13, 0.77], oa: [0.27, 1.21], oi: [0.12, 0.83],
  oo: [0.27, 1.5], or: [0.27, 0.91], ow: [0.12, 0.9], p: [0.13, 1.36], qu: [0.27, 0.55],
  r: [0.12, 0.77], s: [0.12, 0.91], sh: [0.12, 0.81], t: [0.12, 0.72], th: [0, 0.31],
  u: [0.12, 0.51], v: [0.12, 0.89], w: [0, 0.37], x: [0, 1.31], y: [0.12, 0.68],
  z: [0, 0.36],
};

// Candy palette — background + darker shade of the same hue. The dark shade is
// used for borders / 3D bottom edge / text so contrast stays readable on every
// pastel-candy background.
export const PALETTE = [
  { bg: "#FF8FB1", deep: "#D6457C" }, // pink
  { bg: "#FFB25A", deep: "#C96F1E" }, // orange
  { bg: "#FFE45C", deep: "#A98608" }, // yellow
  { bg: "#7FE3A6", deep: "#1E9E5C" }, // green
  { bg: "#6FD3FF", deep: "#1D7FBE" }, // blue
  { bg: "#C39BFF", deep: "#7B3FD1" }, // purple
  { bg: "#FF9D7A", deep: "#D1502A" }, // coral
  { bg: "#6FE3D2", deep: "#149485" }, // teal
];

// Stable per-id color so a sound always looks the same everywhere it appears
// (panel chip, alphabet block, canvas tile).
export function colorFor(key) {
  let h = 0;
  for (const ch of String(key)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

// The draggable phoneme inventory shown in the bottom panel. `clip` is the file
// stem in /audio/phonics/; `from` lists the alphabet letters that map to this
// sound and drives filtering between the two panels in BOTH directions.
export const SOUNDS = [
  { id: "a", letters: "a", clip: "a", from: ["a"] },
  { id: "b", letters: "b", clip: "b", from: ["b"] },
  { id: "c", letters: "c", clip: "c", from: ["c"] },
  { id: "d", letters: "d", clip: "d", from: ["d"] },
  { id: "e", letters: "e", clip: "e", from: ["e"] },
  { id: "f", letters: "f", clip: "f", from: ["f"] },
  { id: "g", letters: "g", clip: "g", from: ["g"] },
  { id: "h", letters: "h", clip: "h", from: ["h"] },
  { id: "i", letters: "i", clip: "i", from: ["i"] },
  { id: "j", letters: "j", clip: "j", from: ["j"] },
  { id: "k", letters: "k", clip: "c", from: ["k"] }, // k shares the /k/ recording
  { id: "l", letters: "l", clip: "l", from: ["l"] },
  { id: "m", letters: "m", clip: "m", from: ["m"] },
  { id: "n", letters: "n", clip: "n", from: ["n"] },
  { id: "o", letters: "o", clip: "o", from: ["o"] },
  { id: "p", letters: "p", clip: "p", from: ["p"] },
  // The q block drops a lone "q" so the tiles read what the child dragged;
  // phonicsRules joins q+u into the /kw/ sound. "qu" is the ready-made pair.
  { id: "q", letters: "q", clip: "qu", from: ["q"] },
  { id: "qu", letters: "qu", clip: "qu", from: ["q"] }, // q is taught as /kw/
  { id: "r", letters: "r", clip: "r", from: ["r"] },
  { id: "s", letters: "s", clip: "s", from: ["s"] },
  { id: "t", letters: "t", clip: "t", from: ["t"] },
  { id: "u", letters: "u", clip: "u", from: ["u"] },
  { id: "v", letters: "v", clip: "v", from: ["v"] },
  { id: "w", letters: "w", clip: "w", from: ["w"] },
  { id: "x", letters: "x", clip: "x", from: ["x"] },
  { id: "y", letters: "y", clip: "y", from: ["y"] },
  { id: "z", letters: "z", clip: "z", from: ["z"] },
  // Digraphs & trigraphs (UK Phase 2/3/5 set that ships with the clip pack)
  { id: "ck", letters: "ck", clip: "c", from: ["c", "k"] },
  { id: "sh", letters: "sh", clip: "sh", from: ["s", "h"] },
  { id: "ch", letters: "ch", clip: "ch", from: ["c", "h"] },
  { id: "th", letters: "th", clip: "th", from: ["t", "h"] },
  { id: "ng", letters: "ng", clip: "ng", from: ["n", "g"] },
  { id: "ee", letters: "ee", clip: "ee", from: ["e"] },
  { id: "oo", letters: "oo", clip: "oo", from: ["o"] },
  { id: "ai", letters: "ai", clip: "ai", from: ["a"] },
  { id: "oa", letters: "oa", clip: "oa", from: ["o"] },
  { id: "ar", letters: "ar", clip: "ar", from: ["a", "r"] },
  { id: "or", letters: "or", clip: "or", from: ["o", "r"] },
  { id: "ow", letters: "ow", clip: "ow", from: ["o", "w"] },
  { id: "oi", letters: "oi", clip: "oi", from: ["o", "i"] },
  { id: "igh", letters: "igh", clip: "igh", from: ["i"] },
  { id: "air", letters: "air", clip: "air", from: ["a", "i"] },
  { id: "ear", letters: "ear", clip: "ear", from: ["e", "a"] },
  { id: "er", letters: "er", clip: "er", from: ["e", "r"] },
];

export const SOUND_BY_ID = Object.fromEntries(SOUNDS.map((s) => [s.id, s]));

// The phrase space: not a sound — an empty block the child inserts with the
// spacebar to mark a word gap. It lives in SOUND_BY_ID so every tile path
// (drag, snap, extract, trash, coloring) treats it like any other block, but
// deliberately NOT in the SOUNDS list so palette loops (clip preloading, the
// inventory itself) skip it.
export const SPACE_ID = "space";
SOUND_BY_ID[SPACE_ID] = { id: SPACE_ID, letters: " ", clip: "space", from: [] };

export const LETTERS = "abcdefghijklmnopqrstuvwxyz".split("");

// Letter → sound ids shown when a child taps an alphabet block. Curated, not
// derived from `from` (which is visual letter containment for the reverse
// direction): a letter only lists sounds the letter itself genuinely makes —
// its short sound, its long-sound digraph spellings, and same-phoneme
// spellings. So `e` surfaces e/ee/er (egg / me / her) but NOT "ear": ear is
// its own /ɪə/ phoneme that the letter e never makes on its own.
export const LETTER_TO_SOUNDS = {
  a: ["a", "ai"], // cat; rain (long a)
  b: ["b"],
  c: ["c", "ck"], // both /k/
  d: ["d"],
  e: ["e", "ee", "er"], // egg; me; her
  f: ["f"],
  g: ["g"],
  h: ["h"],
  i: ["i", "igh"], // pig; light (long i)
  j: ["j"],
  k: ["k", "ck"],
  l: ["l"],
  m: ["m"],
  n: ["n"],
  o: ["o", "oa", "oo"], // hot; boat; do (long oo)
  p: ["p"],
  q: ["qu"],
  r: ["r"],
  s: ["s"],
  t: ["t"],
  u: ["u"],
  v: ["v"],
  w: ["w"],
  x: ["x"],
  y: ["y"],
  z: ["z"],
};

export const soundIdsForLetter = (letter) => LETTER_TO_SOUNDS[letter] || [];

// The tile an A–Z block drops: always the single letter shown on the block.
export const soundIdForLetter = (letter) => SOUNDS.find((s) => s.letters === letter)?.id;

// A–Z alphabet blocks, each with a stable candy color.
export const ALPHA_BLOCKS = LETTERS.map((l) => ({ letter: l, color: colorFor(l + "block") }));

// Decodable words: real words whose sounds follow the rules in phonicsRules.js.
// Every entry must be spellable by concatenating the `letters` of available
// sounds (see phonicsData.test.js). Irregular words belong in HEART_WORD_LIST.
// Keep this curated: no profanity, and nothing a young speller would plausibly
// produce as a misspelling of a more common word (bot, sed, wen…).
export const WORD_LIST = [
  // CVC — a
  "cat", "bat", "rat", "mat", "hat", "fat", "pat", "sat", "can", "man", "pan", "fan", "van", "ban",
  "ran", "tan", "cap", "map", "nap", "tap", "lap", "gap", "bad", "dad", "had", "mad", "pad", "sad", "bag",
  "rag", "tag", "wag", "jam", "yam", "wax",
  // CVC — e
  "bed", "red", "fed", "led", "wed", "bet", "get", "jet", "let", "met", "net", "pet", "set", "wet",
  "yet", "hen", "den", "men", "pen", "ten", "peg", "leg", "beg", "keg", "web", "hem",
  // CVC — i
  "big", "dig", "pig", "wig", "fig", "bit", "fit", "hit", "kit", "lit", "pit", "sit", "bin", "fin",
  "pin", "tin", "win", "hip", "lip", "rip", "sip", "tip", "zip", "dip", "hid", "kid", "lid", "rid",
  "bib", "rib",
  // CVC — o
  "dog", "log", "fog", "jog", "hop", "top", "mop", "pop", "cop", "pot", "not", "hot", "dot", "got",
  "lot", "rot", "nod", "rod", "cod", "pod", "box", "fox", "ox", "mix", "six", "fix", "mob", "cob",
  "sob", "rob",
  // CVC — u
  "bus", "bug", "cub", "tub", "rub", "hub", "gum", "hum", "sum", "mum", "sun", "bun", "fun", "gun",
  "run", "nun", "cup", "pup", "mud", "bud", "hug", "jug", "mug", "rug", "tug", "dug", "hut", "cut",
  "but", "gut", "nut", "jug",
  // CCVC / CVCC
  "stop", "spot", "spin", "spit", "step", "sled", "snap", "snip", "ship", "shop", "shed", "shut",
  "shin", "fish", "wish", "dish", "cash", "dash", "chat", "chin", "chip", "chop", "much", "such",
  "rich", "lunch", "thin", "moth", "bath", "path", "with", "thick", "drip", "crab", "frog", "drum",
  "plum", "slug", "plan", "clap", "grab", "trip", "grin", "spot", "swim", "stem", "glad", "flat",
  "black", "clock", "crust", "stamp", "swim", "trap", "twin",
  // ng
  "ring", "king", "sing", "wing", "sang", "sung", "lung", "long", "song", "gong", "hang", "bang",
  "rang", "thing", "bring", "sting", "strong",
  // ee / oo
  "see", "bee", "feet", "seed", "need", "feed", "deep", "keep", "week", "sleep", "sheep", "green",
  "tree", "three", "jeep", "sweep", "moon", "soon", "food", "mood", "root", "boot", "hoot", "zoo",
  "cool", "pool", "tool", "wool", "spoon", "broom",
  // ai / oa
  "rain", "main", "pain", "brain", "train", "chain", "tail", "nail", "pail", "sail", "mail", "snail",
  "road", "load", "toad", "goat", "coat", "boat", "soap", "foam", "loaf",
  // ar / or
  "car", "bar", "far", "jar", "tar", "star", "scar", "dark", "park", "yard", "farm", "hard", "card",
  "fork", "corn", "horn", "born", "torn", "port", "sort", "fort", "short", "sport", "storm",
  // ow / oi
  "cow", "how", "now", "bow", "row", "low", "own", "owl", "coin", "boil", "soil", "coil", "oil",
  "join", "point", "town", "down", "brown", "clown", "crown",
  // igh / air / ear / er
  "high", "sigh", "night", "light", "right", "sight", "fight", "might", "bright", "fright", "air",
  "hair", "fair", "pair", "chair", "ear", "hear", "near", "year", "beard", "her", "herd", "river",
  "summer", "tiger", "under", "letter", "dinner",
  // qu / x / y / z fun ones
  "queen", "quit", "quiz", "quick", "quack", "yes", "yak", "yell", "zip", "zap", "zigzag",
  // ── Words added for the smart-blending rules (each must be spellable AND
  //    correctly pronounced by phonicsRules.js — see phonicsRules.test.js) ──
  // Magic e (long vowel + silent e)
  "cake", "bake", "lake", "make", "take", "wake", "snake", "grape", "plate", "gate", "late",
  "date", "name", "game", "same", "cave", "wave", "save", "bike", "like", "hike", "kite",
  "bite", "time", "lime", "dime", "nine", "line", "mine", "fine", "vine", "dive", "five",
  "hive", "drive", "prize", "smile", "home", "hope", "nose", "rose", "rope", "note", "bone",
  "stone", "cone", "zone", "joke", "poke", "pole", "hole", "vote", "cute", "cube", "june",
  "rule", "mule", "flute", "these", "theme",
  // Soft c (c before e/i/y says /s/)
  "face", "lace", "race", "mice", "nice", "rice", "ice", "spice", "twice", "pace", "space",
  "place", "grace", "trace", "price", "prince", "since", "dance", "city", "pity",
  // Soft g (g before e/i/y says /j/)
  "gem", "magic", "page", "cage", "age", "rage", "sage", "wage", "huge", "edge", "hedge",
  "ledge", "ridge", "bridge", "fridge", "dodge",
  // ch says /k/ (Greek-origin family)
  "school", "ache", "anchor", "stomach", "chemistry", "chorus", "christmas", "character",
  "monarch", "orchid",
  // ow says long-o
  "snow", "show", "grow", "blow", "flow", "glow", "slow", "throw", "tow", "bowl", "elbow",
  "below", "follow", "hollow", "yellow", "mellow", "pillow", "window", "shadow", "shallow",
  "meadow", "sparrow", "arrow", "narrow", "rainbow", "willow",
  // Final y (/igh/ or /ee/)
  "my", "by", "try", "fly", "sky", "cry", "dry", "spy", "shy", "silly", "happy", "funny",
  "sunny", "bunny", "puppy",
  // ── Vowel-team joining (each verified in phonicsRules.test.js) ──
  // ay → long a
  "day", "play", "say", "may", "way", "tray", "stay", "clay", "gray", "grey", "away",
  "spray", "today", "birthday",
  // ea → /ee/ (and short-e lexicon)
  "sea", "tea", "pea", "eat", "meat", "seat", "beat", "team", "read", "leaf", "beach",
  "peach", "teach", "clean", "dream", "cream", "steam", "teacher", "head", "bread",
  "ready",
  // ie → long i finally, /ee/ inside
  "pie", "tie", "lie", "die", "tried", "fried", "field",
  // oe / ue
  "toe", "hoe", "goes", "blue", "true", "glue", "clue",
  // ou → /ow/ (and /oo/ lexicon)
  "out", "house", "mouse", "loud", "cloud", "shout", "found", "round", "sound",
  "ground", "soup", "group",
  // ir / ur → er sound
  "bird", "girl", "shirt", "skirt", "dirt", "first", "third", "fur", "burn", "turn",
  "hurt", "curl", "surf",
  // ey → /ee/ (and long-a lexicon)
  "key", "monkey", "donkey", "hey",

  // ── Common early-reader words ──
  // Short vowels
  "am", "an", "as", "at", "if", "in", "it", "on", "up", "us", "he", "she", "we", "me", "be",
  "and", "ant", "did", "him", "off", "mom", "gas", "lad", "dam", "ham", "ram", "cot", "job",
  "egg", "add", "odd", "next", "text", "seven",
  // Final blends
  "end", "hand", "sand", "land", "band", "bend", "send", "lend", "mend", "pond", "tent", "went",
  "sent", "bent", "rent", "dent", "nest", "best", "rest", "test", "vest", "west", "pest", "chest",
  "just", "must", "dust", "rust", "fast", "last", "past", "mast", "cast", "list", "fist", "mist",
  "lost", "cost", "milk", "silk", "help", "belt", "melt", "felt", "gift", "lift", "soft", "raft",
  "left", "jump", "camp", "lamp", "damp", "ramp", "bump", "dump", "lump", "pump", "hump", "limp",
  "tank", "bank", "sank", "pink", "sink", "wink", "link", "think", "drink", "thank", "junk",
  "bunk", "honk", "desk", "ask", "mask", "task", "risk", "kept", "slept", "swept",
  "shelf", "bench", "bunch", "inch", "punch", "pinch",
  // Double letters and ck
  "huff", "puff", "hill", "will", "fill", "bill", "pill", "mill", "doll", "bell", "tell", "well",
  "fell", "sell", "shell", "spell", "smell", "miss", "kiss", "mess", "less", "dress", "press",
  "grass", "glass", "class", "buzz", "fizz", "jazz",
  "duck", "luck", "truck", "back", "pack", "sack", "neck", "deck", "peck", "kick", "pick", "sick",
  "lick", "stick", "brick", "trick", "lock", "rock", "sock", "block", "chick", "check", "shock",
  "lucky", "rocky",
  // Initial blends
  "flag", "flip", "flop", "frost", "plug", "plus", "slip", "slam", "slim", "clip", "club", "crop",
  "drop", "grip", "snug", "skip", "skin",
  // sh / ch / th / wh / ph
  "brush", "crush", "flash", "fresh", "crash", "rush", "then", "than", "them", "that", "this",
  "when", "which", "while", "white", "wheel", "whale", "why", "phone", "photo",
  // ee / ea / ai / oa / oo
  "free", "street", "sweet", "feel", "peel", "heel", "weed", "seen", "teen", "meet", "been",
  "beep", "peep", "weep", "deer", "cheer", "seal", "meal", "real", "each", "easy",
  "wait", "paint", "jail", "rail", "aim", "soak", "oak", "toast", "coast", "roast", "float",
  "throat", "coach", "moo", "too", "room", "hoop", "zoom", "boom", "roof", "noon",
  "book", "look", "cook", "took", "hook", "wood", "good", "foot", "stood", "hood", "shook",
  // ar / or / er
  "art", "arm", "bark", "mark", "shark", "sharp", "smart", "start", "part", "cart", "chart",
  "yarn", "barn", "for", "or", "north", "torch", "porch", "horse", "more", "store", "shore",
  "core", "score", "story", "party", "fern", "term", "stir", "sir", "church",
  // ow / oy / aw / ew
  "wow", "howl", "growl", "gown", "crowd", "flower", "tower", "power", "shower", "our",
  "boy", "toy", "joy", "enjoy",
  "saw", "paw", "jaw", "raw", "straw", "draw", "claw", "yawn", "lawn", "dawn", "crawl",
  "new", "few", "flew", "grew", "blew", "chew", "drew",
  // Long i and final y
  "tight", "flight", "cried", "fry", "jelly", "belly", "penny", "daddy", "mummy", "mommy",
  "teddy", "kitty", "candy", "sandy", "windy", "messy", "rainy", "body", "copy",
  // Magic e
  "ride", "hide", "slide", "side", "wide", "ripe", "pipe", "wipe", "shine", "shape", "chase",
  "base", "case", "made", "shade", "trade", "fade", "lane", "cane", "plane", "crane", "tame",
  "flame", "frame", "came", "gave", "brave", "ate", "skate", "state", "hate", "mate", "rate",
  "safe", "sale", "male", "tale", "pale", "scale", "stove", "drove", "those", "close", "chose",
  "hose", "rode", "code", "woke", "broke", "smoke", "spoke", "rude", "tune", "tube", "use",
];

export const WORDS = new Set(WORD_LIST.map((w) => w.toLowerCase()));

// "Heart words": common words with a part that doesn't follow the rules, learnt
// by heart. They are real words, are played as whole-word audio (their
// letter-by-letter sounds would mislead) and show a little heart over the tricky
// letters. Written with the tricky part in [brackets].
const HEART_WORD_SPELLINGS = [
  // Function words
  "th[e]", "t[o]", "[of]", "i[s]", "hi[s]", "ha[s]", "int[o]", "y[ou]", "y[our]", "[are]",
  "w[as]", "w[ere]", "w[ha]t", "w[here]", "th[ere]", "th[eir]", "th[ey]", "[who]",
  "s[ai]d", "s[ay]s", "d[o]", "d[oe]s", "g[o]", "n[o]", "s[o]", "h[i]",
  // o that says u or oo
  "c[o]me", "s[o]me", "d[o]ne", "g[o]ne", "n[o]ne", "l[o]ve", "ab[o]ve", "m[o]ve", "pr[o]ve",
  "[o]ther", "m[o]ther", "br[o]ther", "an[o]ther", "n[o]thing", "s[o]mething", "m[o]ney",
  "h[o]ney", "m[o]nth", "s[o]n", "w[o]n", "fr[o]nt", "[one]", "[onc]e", "t[wo]", "sh[oe]",
  // Final e that keeps the vowel short
  "hav[e]", "giv[e]", "liv[e]",
  // ould / ough / augh / eigh
  "c[oul]d", "w[oul]d", "sh[oul]d", "thr[ough]", "th[ough]", "th[ough]t", "b[ough]t",
  "br[ough]t", "en[ough]", "r[ough]", "c[augh]t", "l[augh]", "d[augh]ter", "[eigh]t",
  // Unusual vowels
  "fr[ie]nd", "bec[au]se", "p[eo]ple", "b[eau]tiful", "m[a]ny", "[a]ny", "[o]nly", "[e]very",
  "ag[ai]n", "pr[e]tty", "b[u]sy", "b[ui]ld", "g[u]ess", "y[ou]ng", "t[ou]ch", "c[ou]ntry",
  "[eye]", "b[uy]", "[su]re", "[su]gar", "gr[ea]t", "br[ea]k", "b[ear]", "p[ear]", "w[ear]",
  "h[ear]t", "l[ear]n", "[ear]ly", "[ear]th", "f[our]", "d[oor]", "fl[oor]", "p[oor]",
  // w changes the vowel
  "w[a]nt", "w[a]sh", "w[a]tch", "w[a]ter", "w[ar]m", "w[or]d", "w[or]k", "w[or]ld", "w[or]m",
  // a before l, and u that says oo
  "[a]ll", "b[a]ll", "c[a]ll", "f[a]ll", "t[a]ll", "w[a]ll", "sm[a]ll", "t[al]k", "w[al]k",
  "h[al]f", "f[a]ther", "p[u]t", "p[u]sh", "p[u]ll", "f[u]ll", "b[u]sh",
  // Long vowel spelled with one letter
  "[o]ld", "c[o]ld", "g[o]ld", "h[o]ld", "t[o]ld", "m[o]st", "p[o]st", "b[o]th", "[o]ver",
  "[o]pen", "f[i]nd", "k[i]nd", "m[i]nd", "beh[i]nd", "ch[i]ld", "w[i]ld", "b[a]by",
  // Silent letters
  "[k]now", "[k]new", "[k]nee", "[k]nife", "[w]rite", "[w]rong", "ans[w]er", "[h]our",
  "lis[t]en", "of[t]en", "i[s]land", "clim[b]", "com[b]", "lam[b]", "thum[b]",
  // -le endings
  "litt[le]", "app[le]",
];

// "s[ai]d" → { word: "said", tricky: [1, 2] } (tricky = letter indices).
function parseHeartSpelling(spelling) {
  let word = "";
  const tricky = [];
  let inTricky = false;
  for (const ch of spelling) {
    if (ch === "[") inTricky = true;
    else if (ch === "]") inTricky = false;
    else {
      if (inTricky) tricky.push(word.length);
      word += ch;
    }
  }
  return { word, tricky };
}

export const HEART_WORD_LIST = HEART_WORD_SPELLINGS.map(parseHeartSpelling);
export const HEART_WORDS = new Map(HEART_WORD_LIST.map((h) => [h.word, h.tricky]));

// The letters a row of sound ids reads as, exactly as the tiles show them.
export function spellingForIds(ids) {
  return ids.map((id) => SOUND_BY_ID[id]?.letters ?? "?").join("").toLowerCase();
}

// The real word (curated, heart, or any common English word once the lexicon
// has loaded) a row of sound ids spells, or "".
export function wordForIds(ids) {
  const w = spellingForIds(ids);
  return WORDS.has(w) || HEART_WORDS.has(w) || isLexiconWord(w, WORDS) ? w : "";
}
