// A word as its SOUNDS: which letters make each sound, and what that sound is.
// Drives the sound boxes of the help ladder and the "does it sound the same?"
// judgements of the attempt engine (phonicsAttempt.js). Pure data in, data out.
//
// Sound codes: consonants are their letters (k covers c/k/ck); short vowels are
// a e i o u; long vowels are A E I O U; other vowel sounds keep their spelling
// (ar or er ow oi air ear).
import { HEART_WORDS, soundIdForLetter } from "./phonicsData";
import { pronounceIds } from "./phonicsRules";

const CLIP_SOUNDS = {
  c: ["k"], k: ["k"], ck: ["k"], qu: ["k", "w"], x: ["k", "s"],
  ai: ["A"], ee: ["E"], igh: ["I"], oa: ["O"], oo: ["U"],
};
const VOWEL_SOUNDS = new Set(["a", "e", "i", "o", "u", "A", "E", "I", "O", "U", "ar", "or", "er", "ow", "oi", "air", "ear"]);
const LONG = { a: "A", e: "E", i: "I", o: "O", u: "U" };

export const isVowelSound = (code) => VOWEL_SOUNDS.has(code);

// Heart words don't follow the rules, so their sounds are listed by hand as
// "letters:sound" ("|" separates accepted ways of hearing it, "+" two sounds in
// a row). Unlisted heart words fall back to the rules.
const HEART_SOUNDS = {
  the: "th:th e:u|e|E", to: "t:t o:U", do: "d:d o:U", of: "o:u|o f:v", you: "y:y ou:U",
  your: "y:y our:or", are: "are:ar", was: "w:w a:u|o s:z|s", said: "s:s ai:e d:d",
  says: "s:s ay:e s:z|s", they: "th:th ey:A", what: "wh:w a:u|o t:t", where: "wh:w ere:air",
  there: "th:th ere:air", their: "th:th eir:air", were: "w:w ere:er", who: "wh:h o:U",
  come: "c:k o:u me:m", some: "s:s o:u me:m", done: "d:d o:u ne:n", love: "l:l o:u ve:v",
  have: "h:h a:a ve:v", give: "g:g i:i ve:v", live: "l:l i:i ve:v", one: "o:w+u ne:n",
  once: "o:w+u n:n ce:s", two: "t:t wo:U", does: "d:d oe:u s:z|s", gone: "g:g o:o ne:n",
  go: "g:g o:O", no: "n:n o:O", so: "s:s o:O", hi: "h:h i:I", is: "i:i s:z|s",
  his: "h:h i:i s:z|s", has: "h:h a:a s:z|s", could: "c:k oul:u|U d:d", would: "w:w oul:u|U d:d",
  should: "sh:sh oul:u|U d:d", friend: "f:f r:r ie:e n:n d:d",
  because: "b:b e:e|i|E c:k au:u|o se:z|s", people: "p:p eo:E p:p le:l",
  many: "m:m a:e n:n y:E", any: "a:e n:n y:E", other: "o:u th:th er:er",
  mother: "m:m o:u th:th er:er", water: "w:w a:o|or t:t er:er", want: "w:w a:o n:n t:t",
  again: "a:a|u g:g ai:e|A n:n", put: "p:p u:u|U t:t", push: "p:p u:u|U sh:sh",
  pull: "p:p u:u|U ll:l", full: "f:f u:u|U ll:l", know: "kn:n ow:O", write: "wr:r i:I te:t",
  walk: "w:w al:or k:k", talk: "t:t al:or k:k", all: "a:or|o ll:l", ball: "b:b a:or|o ll:l",
  call: "c:k a:or|o ll:l", little: "l:l i:i tt:t le:l", old: "o:O l:l d:d",
  find: "f:f i:I n:n d:d", kind: "k:k i:I n:n d:d", most: "m:m o:O s:s t:t",
};

const lettersToIds = (letters) => [...letters].map((ch) => soundIdForLetter(ch) ?? ch);

// Sounds by the phonics rules: [{ letters, sounds: [[code, …alternatives]] }].
// Silent letters and doubled consonants join the sound before them.
function ruleSounds(letters) {
  const out = [];
  for (const unit of pronounceIds(lettersToIds(letters))) {
    const text = unit.tileIdxs.map((i) => letters[i]).join("");
    const prev = out[out.length - 1];
    const sounds = (CLIP_SOUNDS[unit.clip] ?? [unit.clip]).map((s) => [s]);
    const doubled = prev && !isVowelSound(sounds[0][0]) &&
      prev.sounds.map(String).join() === sounds.map(String).join();
    if (prev && (unit.silent || doubled)) prev.letters += text;
    else out.push({ letters: text, sounds });
  }
  return out;
}

const cache = new Map();

// The sounds of a real word (a target or candidate).
export function soundsOfWord(word) {
  let found = cache.get(word);
  if (!found) {
    const listed = HEART_WORDS.has(word) && HEART_SOUNDS[word];
    found = listed
      ? listed.split(" ").map((part) => {
          const [letters, sounds] = part.split(":");
          return { letters, sounds: sounds.includes("+") ? sounds.split("+").map((s) => [s]) : [sounds.split("|")] };
        })
      : ruleSounds(word);
    cache.set(word, found);
  }
  return found;
}

// The ways an invented spelling can fairly be read: as the rules say it, with a
// final lone vowel saying its name ("sno"), and with an inner y as a vowel
// ("nyt"). Each reading is a list of sounds like soundsOfWord's.
export function readingsOfSpelling(spelling) {
  const base = ruleSounds(spelling);
  const readings = [base];
  const last = base[base.length - 1];
  if (last && base.length > 1 && LONG[last.letters]) {
    readings.push([...base.slice(0, -1), { letters: last.letters, sounds: [[LONG[last.letters]]] }]);
  }
  if (base.some((s, i) => s.letters === "y" && i > 0 && i < base.length - 1)) {
    for (const code of ["I", "i"]) {
      readings.push(base.map((s, i) => (s.letters === "y" && i > 0 ? { letters: "y", sounds: [[code]] } : s)));
    }
  }
  return readings;
}
