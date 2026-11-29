// Words the voice buddy is likely to mistake for one another. When it hears one
// of these, the child picks the picture instead of the game guessing. Pure.
import { soundsOfWord, isVowelSound } from "./phonicsSounds";
import { isTargetWord } from "./phonicsTargets";
import { HEART_WORDS, WORDS } from "./phonicsData";

export const MAX_CHOICES = 3;

// Mishearings seen or expected from Gemini Live (unlisted words are ignored).
export const KNOWN_GROUPS = [
  ["said", "sad", "shed"],
  ["been", "bin", "ben"],
  ["cot", "caught"],
  ["cat", "that"],
  ["pin", "pen"],
  ["bed", "bad"],
];

// Only vowels that sound close; a wider net would stop the child at most words.
const CLOSE_VOWELS = [["e", "a"], ["e", "i"], ["i", "E"], ["o", "or"]];
const close = (x, y) => CLOSE_VOWELS.some(([a, b]) => (x === a && y === b) || (x === b && y === a));
// Longer words carry enough sound to be told apart.
const MAX_SOUNDS = 3;

const flat = (word) => soundsOfWord(word).flatMap((s) => s.sounds.map((codes) => codes[0]));

// Same consonants in the same places, exactly one vowel sound changed to a
// close one (pig / peg).
export function differByOneCloseVowel(a, b) {
  const x = flat(a);
  const y = flat(b);
  if (x.length !== y.length || x.length > MAX_SOUNDS) return false;
  const differing = x.map((_, i) => i).filter((i) => x[i] !== y[i]);
  const [i] = differing;
  return differing.length === 1 && isVowelSound(x[i]) && isVowelSound(y[i]) && close(x[i], y[i]);
}

let listed = null;
export function minimalPairs(word) {
  listed ??= [...new Set([...WORDS, ...HEART_WORDS.keys()])].sort();
  return listed.filter((other) => other !== word && differByOneCloseVowel(word, other));
}

// The words to offer for what was heard: it first, then its look-alikes (known
// mishearings before sound pairs), at most MAX_CHOICES. [] when it stands alone.
//   also   other words that were heard (the transcript's), kept in the running
export function confusableChoices(word, { also = [] } = {}) {
  const known = KNOWN_GROUPS.filter((group) => group.includes(word)).flat();
  const others = [...new Set([...also, ...known, ...minimalPairs(word)])].filter((w) => w !== word && isTargetWord(w));
  return others.length ? [word, ...others].slice(0, MAX_CHOICES) : [];
}
