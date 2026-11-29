// The next practice list, made from a speller profile (phonicsProfile.js): words
// for the top one or two slips, heart words still tricky, and a spaced review of
// words missed a few days ago. Same profile and time → same list. Pure.
import { WORDS } from "./phonicsData";
import { isTargetWord, pictureFor } from "./phonicsTargets";

export const PRACTICE_SIZE = 10;
const DAY_MS = 86_400_000;

const CVC = /^[^aeiou][aeiou][^aeiouwy]$/;

// Pictured words first, then alphabetical: deterministic and child-friendly.
const byPicture = (a, b) => Number(!pictureFor(a)) - Number(!pictureFor(b)) || a.localeCompare(b);
let sortedWords = null;
const words = () => (sortedWords ??= [...WORDS].sort(byPicture));

// Word pairs where only `to` ↔ `from` differs (bed/bad, pen/pan; ran/rain),
// the child's own words first.
function contrastPairs(from, to, own, limit) {
  const pairs = [];
  const used = new Set();
  const consider = (word) => {
    const at = word.indexOf(from);
    if (at < 0 || !WORDS.has(word)) return;
    const other = word.slice(0, at) + to + word.slice(at + from.length);
    if (!WORDS.has(other) || other === word || used.has(word) || used.has(other)) return;
    // Short three-letter shapes keep the contrast the only difficulty.
    if (!CVC.test(other) && !CVC.test(word)) return;
    used.add(word).add(other);
    pairs.push([word, other]);
  };
  own.forEach(consider);
  const pictured = (w) => Number(Boolean(pictureFor(w)));
  const rest = words()
    .filter((w) => w.includes(from))
    .map((w) => ({ w, score: pictured(w) + pictured(w.replace(from, to)) }))
    .sort((a, b) => b.score - a.score || a.w.localeCompare(b.w));
  rest.forEach(({ w }) => consider(w));
  return pairs.slice(0, limit).flat();
}

const STARTERS = {
  "drops-vowels": ["cat", "dog", "bed", "pig", "sun", "hat", "pen", "pin", "cup", "fox"],
  "b-d": ["bed", "dad", "bad", "dog", "bib", "bud", "dig", "big"],
  order: ["left", "girl", "stop", "frog", "nest", "hand", "jump", "bird"],
  "by-sound": ["night", "phone", "school", "snow", "light", "cake", "boat", "rain"],
  "magic-e": ["kit", "kite", "hop", "hope", "cub", "cube", "not", "note"],
  "drops-sounds": ["stop", "frog", "hand", "milk", "jump", "nest", "tent", "lamp"],
  "extra-letters": ["cat", "ship", "dog", "fish", "bed", "moon"],
};

function wordsFor(pattern, limit) {
  const own = pattern.examples.map((x) => x.target);
  if (pattern.swaps.length) {
    // One swap → a full ladder; several (long-for-short) → a rung from each.
    const pairs = pattern.swaps.flatMap(({ from, to }) =>
      contrastPairs(from, to, own, Math.max(1, Math.floor(limit / 2 / pattern.swaps.length))));
    return [...new Set([...pairs, ...own])].slice(0, limit);
  }
  if (pattern.key === "magic-e") {
    // hop/hope: the same letters with and without the e.
    const pairs = [...own, ...STARTERS["magic-e"]]
      .filter((w) => w.endsWith("e") && WORDS.has(w.slice(0, -1)))
      .flatMap((w) => [w.slice(0, -1), w]);
    return [...new Set([...pairs, ...own, ...STARTERS["magic-e"]])].slice(0, limit);
  }
  return [...new Set([...own, ...(STARTERS[pattern.key] ?? [])])].slice(0, limit);
}

// Words not yet spelled right unaided whose last try was 2–7 days ago.
function dueForReview(tries, now) {
  const last = new Map();
  for (const t of tries) last.set(t.target, t);
  return [...last.values()]
    .filter((t) => !t.independent && now - t.at >= 2 * DAY_MS && now - t.at <= 7 * DAY_MS)
    .sort((a, b) => a.at - b.at || a.target.localeCompare(b.target))
    .map((t) => t.target);
}

// { items: [{ word, picture, why }], focus: [pattern label] } — empty until the
// profile has enough evidence or something is concretely due.
export function practiceSet(profile, { now = Date.now() } = {}) {
  const items = new Map();
  const add = (list, why, limit = PRACTICE_SIZE) => {
    let taken = 0;
    for (const word of list) {
      if (items.size >= PRACTICE_SIZE || taken >= limit) return;
      if (items.has(word) || !isTargetWord(word)) continue;
      items.set(word, { word, picture: pictureFor(word), why });
      taken += 1;
    }
  };
  const focus = profile.patterns.slice(0, 2);
  focus.forEach((p, i) => add(wordsFor(p, 6), p.label, i === 0 ? 6 : 4));
  add(profile.heart.tricky, "Heart word still tricky", 3);
  add(dueForReview(profile.tries, now), "Review from a few days ago", 3);
  return { items: [...items.values()], focus: focus.map((p) => p.label) };
}
