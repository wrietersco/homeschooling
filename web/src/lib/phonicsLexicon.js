// Real English words beyond the curated phonics lists. A row that spells one is
// read aloud as a word; anything else stays on honest playback (sounds only).
//   • the stem list (phonicsLexicon.words.js) is loaded lazily — until it lands,
//     or if it can't load, only the curated lists count;
//   • regular inflections of a stem are accepted by rule: -s/-es/-ies, -ed/-ied,
//     -ing, -er/-est, -ly (e-drop and consonant doubling included).
let stems = null;
let loading = null;

export function loadLexicon() {
  if (stems) return Promise.resolve(stems);
  loading ??= import("./phonicsLexicon.words.js")
    .then((m) => (stems = new Set(m.default.split(" "))))
    .catch(() => {
      loading = null; // allow a retry on the next call
      return null;
    });
  return loading;
}

export function setLexiconForTest(words) {
  stems = words ? new Set(words) : null;
  loading = null;
}

// Not for a children's game: sexual, slurs, swearing, drugs/alcohol, weapons and
// violence. Matched on the word and its regular inflections.
const BLOCK_STEMS = `sex sexy sexual porn porno nude nudity anal anus penis vagina breast breasts rape rapist gay homo lesbian fetish erotic erotica orgy orgasm
horny slut whore bitch bastard damn crap piss shit fuck dick cock cunt twat tit boob butt fart poop turd nigger faggot fag dyke kike spic wop gook coon dago
beer wine drunk vodka whisky whiskey liquor booze cigar cigarette tobacco drug cocaine heroin marijuana weed dope opium
gun rifle pistol bomb terror terrorist murder suicide kill killer gambling casino
cum semen sperm abortion nazi hitler bdsm bondage kinky pimp hooker stripper naked lust condom lingerie thong tampon herpes aids syphilis
screw jerk arse bugger bollocks wank blowjob handjob devil demon hell gonna wanna gotta`.split(/\s+/);
const SUFFIX = ["", "s", "es", "ed", "d", "ing", "er", "ers", "ly", "y"];
const blocked = new Set(BLOCK_STEMS.flatMap((s) => SUFFIX.map((x) => s + x)));
for (const s of BLOCK_STEMS) if (s.endsWith("e")) blocked.add(s.slice(0, -1) + "ing");


export const isBlockedWord = (w) => blocked.has(w);

const VOWEL = /[aeiou]/;
const isVowel = (c) => VOWEL.test(c);
// consonant-vowel-consonant ending (not w/x/y): the final consonant doubles
const doubles = (s) =>
  s.length >= 3 && s.length <= 4 && !isVowel(s.at(-1)) && !"wxy".includes(s.at(-1)) &&
  isVowel(s.at(-2)) && !isVowel(s.at(-3)) && (s.length === 3 || !isVowel(s.at(-4)));

// Candidate stems for a surface form, by stripping each regular ending.
function candidateStems(w) {
  const out = [];
  const add = (s) => s.length >= 3 && out.push(s);
  if (w.endsWith("ies")) add(w.slice(0, -3) + "y");
  if (w.endsWith("es")) add(w.slice(0, -2));
  if (w.endsWith("s") && !w.endsWith("ss")) add(w.slice(0, -1));
  if (w.endsWith("ied")) add(w.slice(0, -3) + "y");
  if (w.endsWith("ed")) {
    add(w.slice(0, -2));
    add(w.slice(0, -1)); // make+d
    if (w.length > 4 && w.at(-3) === w.at(-4)) add(w.slice(0, -3)); // stopped
  }
  if (w.endsWith("ing")) {
    add(w.slice(0, -3));
    add(w.slice(0, -3) + "e"); // making
    if (w.length > 5 && w.at(-4) === w.at(-5)) add(w.slice(0, -4)); // running
  }
  if (w.endsWith("er")) {
    add(w.slice(0, -2));
    add(w.slice(0, -1));
    if (w.length > 4 && w.at(-3) === w.at(-4)) add(w.slice(0, -3));
  }
  if (w.endsWith("est")) {
    add(w.slice(0, -3));
    add(w.slice(0, -2));
    if (w.length > 5 && w.at(-4) === w.at(-5)) add(w.slice(0, -4));
  }
  if (w.endsWith("ly")) add(w.slice(0, -2));
  for (const end of ["ier", "iest", "ily"]) if (w.endsWith(end)) add(w.slice(0, -end.length) + "y");
  return out;
}

// `known` (optional) is another set of base words — the curated phonics lists —
// so "canes" is accepted from the curated "cane" even if the lexicon lacks it.
export function isLexiconWord(w, known = null) {
  if (!stems || !w || w.length < 3 || blocked.has(w)) return false;
  return stems.has(w) || derivesFromStem(w, known ? { has: (s) => stems.has(s) || known.has(s) } : stems);
}

// A regular inflection of a stem in `set` (also used to build the list).
export function derivesFromStem(w, set = stems) {
  if (!set) return false;
  for (const s of candidateStems(w)) {
    if (set.has(s) && inflects(s, w)) return true;
  }
  return false;
}

// The forms the rules generate from a stem — membership is exact, so odd
// strings ("ated" from "at") are never accepted by accident.
function inflects(s, w) {
  const last = s.at(-1);
  const consonantY = last === "y" && !isVowel(s.at(-2) ?? "a");
  const ends = (re) => re.test(s);
  const forms = [];
  // -s
  if (consonantY) forms.push(s.slice(0, -1) + "ies");
  else if (ends(/(s|x|z|ch|sh)$/)) forms.push(s + "es");
  else forms.push(s + "s");
  if (last === "o") forms.push(s + "es");
  // -ed
  if (last === "e") forms.push(s + "d");
  else if (consonantY) forms.push(s.slice(0, -1) + "ied");
  else forms.push(doubles(s) ? s + last + "ed" : s + "ed");
  // -ing
  if (last === "e" && !ends(/(ee|ye|oe)$/)) forms.push(s.slice(0, -1) + "ing");
  else if (ends(/ie$/)) forms.push(s.slice(0, -2) + "ying");
  else forms.push(doubles(s) ? s + last + "ing" : s + "ing");
  // -er / -est / -ly
  if (last === "e") forms.push(s + "r", s + "st", s + "ly");
  else if (consonantY) forms.push(s.slice(0, -1) + "ier", s.slice(0, -1) + "iest", s.slice(0, -1) + "ily");
  else forms.push(doubles(s) ? s + last + "er" : s + "er", doubles(s) ? s + last + "est" : s + "est", s + "ly");
  return forms.includes(w);
}
