// The attempt engine on every persona case of docs/phonics-persona-sim-2026-11.md.
import { describe, expect, it } from "vitest";
import { assessAttempt, difficultyOf, suggestWords } from "./phonicsAttempt";
import { soundsOfWord } from "./phonicsSounds";
import { HEART_WORDS, WORDS } from "./phonicsData";
import { PERSONAS } from "./phonicsPersonas.fixture";

// [target, built, expected kind] for every wrong build the personas make.
const WRONG = [
  ["said", "sed", "sound-alike"], ["was", "wuz", "sound-alike"], ["friend", "frend", "sound-alike"],
  ["some", "sum", "sound-alike"], ["because", "becoz", "sound-alike"], ["night", "nite", "sound-alike"],
  ["phone", "fone", "sound-alike"],
  ["bed", "bad", "wrong-vowel"], ["pin", "pen", "wrong-vowel"], ["cup", "cap", "wrong-vowel"],
  ["ship", "shep", "wrong-vowel"], ["rain", "ran", "wrong-vowel"], ["boat", "bot", "wrong-vowel"],
  ["feet", "fet", "wrong-vowel"],
  ["cat", "ct", "missing-vowel"], ["dog", "dg", "missing-vowel"], ["frog", "frg", "missing-vowel"],
  ["stop", "stp", "missing-vowel"], ["jump", "jmp", "missing-vowel"], ["hand", "hnd", "missing-vowel"],
  ["milk", "mlk", "missing-vowel"],
  ["dog", "bog", "b-d"], ["bad", "dab", "b-d"], ["dad", "bab", "b-d"], ["bed", "deb", "b-d"],
  ["was", "saw", "order"], ["on", "no", "order"], ["left", "lfet", "order"], ["girl", "gril", "order"],
  ["cake", "kake", "sound-alike"], ["bike", "bik", "wrong-vowel"], ["school", "skool", "sound-alike"],
  ["snow", "sno", "sound-alike"], ["queen", "qeen", "missing-letter"],
];

describe("assessAttempt: persona cases", () => {
  it("covers every wrong build in the persona list", () => {
    const wrong = Object.values(PERSONAS).flat().filter(([t, b]) => t !== b);
    expect(WRONG.map(([t, b]) => `${t}:${b}`).sort()).toEqual(wrong.map(([t, b]) => `${t}:${b}`).sort());
  });

  it.each(WRONG)("%s built as %s is %s", (target, built, kind) => {
    expect(assessAttempt(built, target).kind).toBe(kind);
  });

  it.each(Object.values(PERSONAS).flat().filter(([t, b]) => t === b))("%s spelled right is correct", (target) => {
    const a = assessAttempt(target, target);
    expect(a.kind).toBe("correct");
    expect(a.rightSounds).toBe(a.boxes.length);
  });
});

describe("assessAttempt: which sounds were right", () => {
  const status = (built, target) => assessAttempt(built, target).boxes.map((b) => `${b.got || "_"}:${b.status}`);

  it("keeps the consonants of a skeleton spelling and leaves the vowel empty", () => {
    expect(status("ct", "cat")).toEqual(["c:right", "_:missing", "t:right"]);
    expect(status("hnd", "hand")).toEqual(["h:right", "_:missing", "n:right", "d:right"]);
  });

  it("marks only the wrong vowel", () => {
    expect(status("bad", "bed")).toEqual(["b:right", "a:wrong", "d:right"]);
    expect(status("ran", "rain")).toEqual(["r:right", "a:wrong", "n:right"]);
  });

  it("credits an invented spelling with all its sounds, in the child's letters", () => {
    expect(status("sed", "said")).toEqual(["s:right", "e:right", "d:right"]);
    expect(status("fone", "phone")).toEqual(["f:right", "o:right", "ne:right"]);
    expect(assessAttempt("sed", "said")).toMatchObject({ heart: true, rightSounds: 3 });
    expect(assessAttempt("fone", "phone").heart).toBe(false);
  });

  it("reports extra letters, a missing consonant and an unrelated build", () => {
    expect(assessAttempt("cats", "cat")).toMatchObject({ kind: "extra-letter", extra: ["s"] });
    expect(assessAttempt("ca", "cat").kind).toBe("missing-letter");
    expect(assessAttempt("gog", "dog").kind).toBe("wrong-sound");
    expect(assessAttempt("zzv", "cat")).toMatchObject({ kind: "unrelated", rightSounds: 0 });
  });
});

describe("two-sound letters", () => {
  it("point at their own recording", () => {
    expect(assessAttempt("qeen", "queen").boxes[0].sound).toBe("qu");
    expect(assessAttempt("fo", "fox").boxes[2].sound).toBe("x");
  });
});

describe("soundsOfWord", () => {
  const letters = (w) => soundsOfWord(w).map((s) => s.letters);

  it("gives one entry per sound-spelling", () => {
    expect(letters("cat")).toEqual(["c", "a", "t"]);
    expect(letters("ship")).toEqual(["sh", "i", "p"]);
    expect(letters("cake")).toEqual(["c", "a", "ke"]);
    expect(letters("bell")).toEqual(["b", "e", "ll"]);
    expect(letters("said")).toEqual(["s", "ai", "d"]);
    expect(letters("night")).toEqual(["n", "igh", "t"]);
  });

  it("spells every listed word with exactly its letters", () => {
    for (const w of [...WORDS, ...HEART_WORDS.keys()]) expect(letters(w).join(""), w).toBe(w);
  });
});

describe("suggestWords (no target)", () => {
  const words = (built, options) => suggestWords(built, options).map((c) => c.word);

  it("never second-guesses a real word", () => {
    for (const w of ["bad", "saw", "no", "said", "sum"]) expect(suggestWords(w)).toEqual([]);
  });

  it.each([
    ["ct", "cat"], ["dg", "dog"], ["frg", "frog"], ["sed", "said"], ["fone", "phone"], ["skool", "school"],
    ["lfet", "left"], ["bog", "dog"], ["nite", "night"], ["shep", "ship"], ["sno", "snow"],
    ["bot", "boat"], ["fet", "feet"], ["qeen", "queen"],
  ])("offers what %s may mean: %s", (built, expected) => {
    expect(words(built)).toContain(expected);
  });

  it("offers at most three, all real words", () => {
    for (const built of ["ct", "bd", "mn", "pt"]) {
      const found = words(built);
      expect(found.length).toBeLessThanOrEqual(3);
      for (const w of found) expect(WORDS.has(w) || HEART_WORDS.has(w), w).toBe(true);
    }
  });

  it("ranks recently met words first", () => {
    const plain = words("ct", { max: 1 })[0];
    const other = words("ct", { max: 3 }).find((w) => w !== plain);
    expect(words("ct", { max: 1, recent: [other] })).toEqual([other]);
  });

  it("offers nothing for gibberish", () => {
    expect(words("xqzv")).toEqual([]);
  });

  it("grades difficulty from short words to heart words", () => {
    expect(["cat", "ship", "cake", "said"].map(difficultyOf)).toEqual([1, 2, 3, 4]);
  });
});
