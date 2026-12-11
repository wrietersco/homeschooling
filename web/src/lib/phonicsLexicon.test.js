// Real words outside the curated lists are read as words; non-words stay on
// honest playback.
import { beforeAll, describe, expect, it } from "vitest";
import { isLexiconWord, loadLexicon, setLexiconForTest } from "./phonicsLexicon";
import { wordForIds, soundIdForLetter } from "./phonicsData";
import { playbackSteps } from "./phonicsPlayback";

const row = (text) => [...text].map((ch) => (ch === " " ? "space" : soundIdForLetter(ch)));
const spoken = (steps) => steps.filter((s) => s.kind === "word").map((s) => s.text);

describe("before the lexicon loads", () => {
  it("only the curated lists count, and nothing breaks", () => {
    setLexiconForTest(null);
    expect(isLexiconWord("fate")).toBe(false);
    expect(wordForIds(row("cat"))).toBe("cat");
    expect(wordForIds(row("pins"))).toBe("");
  });
});

describe("with the lexicon", () => {
  beforeAll(async () => {
    setLexiconForTest(null);
    expect(await loadLexicon()).toBeTruthy();
  });

  it.each([
    "fate", "pine", "pins", "cats", "hats", "cake", "bike", "kite", "home", "tape", "ran", "rain",
    "running", "stopped", "making", "babies", "boxes", "happier", "puppy", "jumped", "played", "sleeping",
  ])("%s is a word", (w) => {
    expect(isLexiconWord(w)).toBe(true);
    expect(wordForIds(row(w))).toBe(w);
  });

  it.each(["tac", "pinz", "mated s", "cates", "pinning s", "sed", "wuz", "fone", "qeen", "teachr", "freend", "ct", "xq", "hatss", "jumpd"])(
    "%s is not a word",
    (w) => expect(isLexiconWord(w)).toBe(false),
  );

  it("keeps out words a children's game should not read", () => {
    for (const w of ["sex", "porn", "damn", "shit", "naked", "kill", "beer", "drugs", "killing"]) expect(isLexiconWord(w), w).toBe(false);
  });
});

describe("playback", () => {
  beforeAll(async () => {
    setLexiconForTest(null);
    await loadLexicon();
  });

  it.each(["fate", "pine", "pins"])("%s is sounded out, then said as a word", (w) => {
    const steps = playbackSteps(row(w));
    expect(steps.map((s) => s.kind)).toEqual(["sounds", "word"]);
    expect(spoken(steps)).toEqual([w]);
  });

  it("non-words stay sounds-only: slow, then blended", () => {
    for (const w of ["tac", "pinz"]) {
      const steps = playbackSteps(row(w));
      expect(spoken(steps)).toEqual([]);
      expect(steps.map((s) => s.pace)).toEqual(["slow", "blend"]);
    }
  });

  it("every part of a phrase gets its own word", () => {
    expect(spoken(playbackSteps(row("fate pins tac cat"), { soundOut: false }))).toEqual(["fate", "pins", "cat"]);
    expect(spoken(playbackSteps(row("fate pins")))).toEqual(["fate", "pins"]);
  });
});
