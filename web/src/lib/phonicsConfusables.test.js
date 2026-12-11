// Which words get the "tap your picture" check, and how rarely.
import { describe, expect, it } from "vitest";
import { MAX_CHOICES, confusableChoices, differByOneCloseVowel, minimalPairs } from "./phonicsConfusables";
import { HEART_WORDS, WORDS } from "./phonicsData";
import { STARTER_SETS, pictureFor } from "./phonicsTargets";

const all = [...new Set([...WORDS, ...HEART_WORDS.keys()])];

describe("minimal pairs", () => {
  it.each([["pin", "pen"], ["bed", "bad"], ["pig", "peg"], ["said", "sad"], ["been", "bin"]])(
    "%s and %s differ by one close vowel", (a, b) => {
      expect(differByOneCloseVowel(a, b)).toBe(true);
      expect(minimalPairs(a)).toContain(b);
    },
  );

  it.each([
    ["cat", "cot"], // vowels far apart
    ["cat", "cap"], // a consonant differs
    ["cat", "cat"],
    ["sad", "sand"], // a different number of sounds
    ["blend", "bland"], // long enough to tell apart
  ])("%s and %s do not", (a, b) => {
    expect(differByOneCloseVowel(a, b)).toBe(false);
  });
});

describe("confusableChoices", () => {
  it.each([
    ["said", ["sad", "shed"]], ["sad", ["said", "shed"]], ["shed", ["said", "sad"]],
    ["been", ["bin"]], ["cot", ["caught"]], ["cat", ["that"]], ["that", ["cat"]],
    ["pin", ["pen"]], ["bed", ["bad"]],
  ])("offers the known look-alikes of %s", (word, others) => {
    const choices = confusableChoices(word);
    expect(choices[0]).toBe(word);
    expect(choices).toEqual(expect.arrayContaining(others));
  });

  it("never offers an unlisted word (Ben)", () => {
    expect(confusableChoices("been")).not.toContain("ben");
  });

  it("keeps a word heard by the transcript in the running", () => {
    expect(confusableChoices("sad", { also: ["said"] })[1]).toBe("said");
    expect(confusableChoices("dog", { also: ["log"] })).toEqual(["dog", "log"]);
  });

  it("offers two or three words, or none", () => {
    for (const word of all) {
      const choices = confusableChoices(word);
      if (!choices.length) continue;
      expect(choices.length).toBeGreaterThanOrEqual(2);
      expect(choices.length).toBeLessThanOrEqual(MAX_CHOICES);
      expect(new Set(choices).size).toBe(choices.length);
    }
  }, 30_000); // loops over every word — near the 5 s default on a busy machine

  it("leaves most words alone", () => {
    const stopped = all.filter((w) => confusableChoices(w).length);
    expect(stopped.length / all.length).toBeLessThan(0.15);
    const starters = STARTER_SETS.flatMap((s) => s.words);
    expect(starters.filter((w) => confusableChoices(w).length).length / starters.length).toBeLessThan(0.35);
  }, 30_000);

  it.each(["dog", "sun", "fish", "friend", "frog", "cake"])("starts %s straight away", (word) => {
    expect(confusableChoices(word)).toEqual([]);
  });

  it("has a picture for every word of the known groups", () => {
    for (const w of ["said", "sad", "shed", "bin", "cot", "caught", "cat", "that", "pin", "pen", "bed", "bad"]) {
      expect(pictureFor(w), w).toBeTruthy();
    }
  });
});
