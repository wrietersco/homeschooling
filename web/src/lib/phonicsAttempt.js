// The attempt engine: what did the child get right, and what kind of slip is
// left? With a target it classifies the build; without one it suggests the real
// words the child may be reaching for (only ever offered on request). Pure.
import { HEART_WORDS, WORDS } from "./phonicsData";
import { isVowelSound, readingsOfSpelling, soundsOfWord } from "./phonicsSounds";

export const KINDS = [
  "correct", "b-d", "sound-alike", "order", "missing-vowel", "wrong-vowel",
  "extra-letter", "missing-letter", "wrong-sound", "unrelated",
];

const VOWEL_LETTERS = /[aeiou]/g;
const BLENDS = { kw: "qu", ks: "x" };
const sorted = (s) => [...s].sort().join("");

function isSubsequence(small, big) {
  let at = 0;
  for (const ch of big) if (ch === small[at]) at += 1;
  return at === small.length;
}

// Same letters except that some b's and d's are the other way round.
function isBdSwap(built, target) {
  if (built === target || built.length !== target.length) return false;
  return [...built].every((ch, i) => ch === target[i] || ("bd".includes(ch) && "bd".includes(target[i])));
}

// Line the child's sounds up with the target's (edit distance). Each target
// sound ends up matched, replaced by one of the child's, or missing.
function align(reading, target) {
  const flat = (list) => list.flatMap((g, box) => g.sounds.map((codes) => ({ codes, letters: g.letters, box })));
  const a = flat(reading);
  const b = flat(target);
  const matches = (x, y) => x.codes.some((c) => y.codes.includes(c));
  const subCost = (x, y) => {
    if (matches(x, y)) return 0;
    return isVowelSound(x.codes[0]) === isVowelSound(y.codes[0]) ? 1 : 1.9;
  };
  const cost = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i === 0 ? j : j === 0 ? i : 0)));
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      cost[i][j] = Math.min(cost[i - 1][j - 1] + subCost(a[i - 1], b[j - 1]), cost[i - 1][j] + 1, cost[i][j - 1] + 1);
    }
  }
  const slots = b.map((sound) => ({ sound, got: null, right: false }));
  const extra = [];
  let i = a.length;
  let j = b.length;
  while (i > 0 || j > 0) {
    if (i && j && cost[i][j] === cost[i - 1][j - 1] + subCost(a[i - 1], b[j - 1])) {
      Object.assign(slots[j - 1], { got: a[i - 1], right: matches(a[i - 1], b[j - 1]) });
      i -= 1;
      j -= 1;
    } else if (i && cost[i][j] === cost[i - 1][j] + 1) {
      extra.unshift(a[i - 1].letters);
      i -= 1;
    } else j -= 1;
  }
  return { total: cost[a.length][b.length], slots, extra };
}

// One box per target sound-spelling:
//   letters  the target's letters   got       the child's letters there ("" = none)
//   sound    the target's sound     gotSound  the child's sound there
//   status   "right" | "wrong" | "missing"
function boxesFrom(target, { slots }) {
  return target.map((grapheme, box) => {
    const mine = slots.filter((s) => s.sound.box === box);
    const heard = mine.filter((s) => s.got).map((s) => s.got);
    const got = [...new Set(heard.map((s) => s.letters))].join("");
    const status = mine.every((s) => s.right) ? "right" : got ? "wrong" : "missing";
    // q+u and x are two sounds in one box, with a recording of their own.
    const first = grapheme.sounds.map((codes) => codes[0]).join("");
    const sound = BLENDS[first] ?? grapheme.sounds[0][0];
    const gotSound = heard[0]?.codes[0] ?? "";
    return { letters: grapheme.letters, sound, got, gotSound, status, vowel: isVowelSound(sound) };
  });
}

function kindOf(built, target, boxes, alignment) {
  if (built === target) return "correct";
  if (isBdSwap(built, target)) return "b-d";
  if (alignment.total === 0) return "sound-alike";
  if (sorted(built) === sorted(target)) return "order";
  const consonants = boxes.filter((b) => !b.vowel);
  const mostConsonants = consonants.filter((b) => b.status === "right").length * 2 >= consonants.length;
  if (mostConsonants && boxes.some((b) => b.vowel && b.status === "missing")) return "missing-vowel";
  const consonantsRight = consonants.every((b) => b.status === "right");
  if (consonantsRight && !alignment.extra.length && boxes.some((b) => b.vowel && b.status === "wrong")) return "wrong-vowel";
  if (isSubsequence(target, built)) return "extra-letter";
  if (isSubsequence(built, target)) return "missing-letter";
  return boxes.filter((b) => b.status === "right").length * 2 >= boxes.length ? "wrong-sound" : "unrelated";
}

// Classify what the child built against a target word.
//   { kind, built, target, boxes, extra, rightSounds, heart }
export function assessAttempt(built, target) {
  const sounds = soundsOfWord(target);
  let best = null;
  for (const reading of readingsOfSpelling(built)) {
    const alignment = align(reading, sounds);
    if (!best || alignment.total < best.total) best = alignment;
  }
  const boxes = boxesFrom(sounds, best);
  const kind = kindOf(built, target, boxes, best);
  if (kind === "correct") boxes.forEach((b) => Object.assign(b, { got: b.letters, gotSound: b.sound, status: "right" }));
  return {
    kind,
    built,
    target,
    boxes,
    extra: kind === "correct" ? [] : best.extra,
    rightSounds: boxes.filter((b) => b.status === "right").length,
    heart: HEART_WORDS.has(target),
  };
}

// ── Candidates (no target) ──────────────────────────────────────────────────
// How hard a word is to spell: 1 short-vowel three-letter words, 2 blends and
// digraphs, 3 magic e / vowel teams / longer words, 4 heart words.
export function difficultyOf(word) {
  if (HEART_WORDS.has(word)) return 4;
  if (/^[^aeiou][aeiou][^aeiouy]$/.test(word)) return 1;
  if (/[aeiou][^aeiou]+e$|[aeiou]{2}/.test(word) || word.length > 5) return 3;
  return 2;
}

const KIND_RANK = { "sound-alike": 0, "b-d": 1, "missing-vowel": 1, order: 2, "wrong-vowel": 2 };

const skeleton = (w) => w.replace(VOWEL_LETTERS, "");

// How likely `word` is what the child meant (smaller = likelier), or null.
function rankFor(built, word, kind) {
  if (kind === "sound-alike" || kind === "b-d") return KIND_RANK[kind];
  if (Math.abs(built.length - word.length) > 2) return null;
  if (kind === "order") return built.length >= 3 ? KIND_RANK.order : null;
  if (skeleton(built) !== skeleton(word)) return null;
  // Vowel fill: only vowel letters are left to add ("ct", "bot" for boat).
  if (built.length < word.length && isSubsequence(built, word)) return KIND_RANK["missing-vowel"];
  return kind === "wrong-vowel" ? KIND_RANK["wrong-vowel"] : null;
}

let allWords = null;

// Up to `max` real words the child may mean, best first. A real word gets none:
// free play never second-guesses a word.
//   recent    words met lately (ranked higher)
//   prefer    extra ranking nudge, e.g. words that have a picture
export function suggestWords(built, { max = 3, recent = [], prefer = () => false } = {}) {
  if (!built || WORDS.has(built) || HEART_WORDS.has(built)) return [];
  allWords ??= [...new Set([...WORDS, ...HEART_WORDS.keys()])];
  const found = [];
  for (const word of allWords) {
    if (word.length < 2 || Math.abs(word.length - built.length) > 3) continue;
    const { kind } = assessAttempt(built, word);
    const rank = rankFor(built, word, kind);
    if (rank === null) continue;
    const score = rank * 10 + difficultyOf(word) * 2 -
      (recent.includes(word) ? 5 : 0) - (prefer(word) ? 3 : 0);
    found.push({ word, kind, score });
  }
  return found
    .sort((a, b) => a.score - b.score || a.word.localeCompare(b.word))
    .slice(0, max)
    .map(({ word, kind }) => ({ word, kind }));
}
